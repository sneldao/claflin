// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { ISystemContract } from "@reactive/src/interfaces/ISystemContract.sol";
import { IReactive } from "@reactive/src/interfaces/IReactive.sol";
import { AbstractReactive } from "@reactive/src/base/AbstractReactive.sol";

/// @notice Spike 2: the smallest contract that answers the three mechanism
/// questions the 2026-11-30 review left open.
///
///  1. What can be subscribed to? Exactly two shapes: equality-matched EVM logs
///     on an origin chain, and protocol Cron ticks from the legacy system address.
///     There are no ranges, no OR, and no comparisons at the subscription layer.
///  2. Can a venue-vs-feed divergence trigger be expressed? Yes, but only as
///     *state* inside react(): subscribe to both marks, keep the latest of each,
///     compare in Solidity. The subscription layer only routes; it never decides.
///  3. What does a callback cost and how long does it take? Measured, not claimed —
///     see script/run-spike.sh and the findings note.
///
/// It also encodes the one correction this spike produced against the design note:
/// origin block numbers and Reactive block numbers are not comparable, so staleness
/// must be measured against the arrival time of the log on Reactive, not the
/// origin block height.
contract StandingInstruction is AbstractReactive {
    enum Reason { Threshold, Divergence, Stale }

    uint256 private constant BPS = 10_000;
    address private constant LEGACY_SYSTEM = 0x0000000000000000000000000000000000fffFfF;
    uint256 private constant CRON100_TOPIC_0 =
        0xb49937fb8970e19fd46d48f7e3fb00d659deac0347f79cd7cb542f0fc1503c70;

    uint64 private constant CALLBACK_GAS_LIMIT = 400_000;

    address public immutable owner;
    uint256 public immutable originChainId;
    address public immutable venueSource;
    uint256 public immutable venueTopic0;
    uint256 public immutable feedTopic0;
    uint256 public immutable destChainId;

    // The signed mandate, in the narrowest form the design contemplates.
    uint256 public immutable floorPrice;
    uint256 public immutable maxExitAmount;
    uint256 public immutable maxDivergenceBps;
    uint256 public immutable staleAfterSeconds;

    address public recipient;
    bool public armed = true;
    bool public fired;

    uint256 public lastVenuePrice;
    uint256 public lastFeedPrice;
    uint256 public lastVenueArrival; // block.timestamp on Reactive, not origin block
    uint256 public observedStaleness;
    uint256 public lastReason;

    event Subscribed(uint256 indexed originChainId, address indexed source);
    event MarkObserved(uint256 indexed kind, uint256 price, uint256 at);
    event Decision(Reason reason, uint256 venuePrice, uint256 feedPrice, uint256 staleness);
    event CallbackRequested(uint256 indexed destChainId, address indexed recipient, Reason reason);
    event Disarmed(address by);

    error NotOwner();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(
        uint256 originChainId_,
        address venueSource_,
        uint256 venueTopic0_,
        uint256 feedTopic0_,
        uint256 destChainId_,
        uint256 floorPrice_,
        uint256 maxExitAmount_,
        uint256 maxDivergenceBps_,
        uint256 staleAfterSeconds_
    ) {
        owner = msg.sender;
        originChainId = originChainId_;
        venueSource = venueSource_;
        venueTopic0 = venueTopic0_;
        feedTopic0 = feedTopic0_;
        destChainId = destChainId_;
        floorPrice = floorPrice_;
        maxExitAmount = maxExitAmount_;
        maxDivergenceBps = maxDivergenceBps_;
        staleAfterSeconds = staleAfterSeconds_;

        SYSTEM.subscribe(originChainId_, venueSource_, venueTopic0_, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
        SYSTEM.subscribe(originChainId_, venueSource_, feedTopic0_, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);
        // The heartbeat. This is the answer to the non-event problem: the network
        // emits these itself, so "nothing happened" becomes an observable event.
        SYSTEM.subscribe(block.chainid, LEGACY_SYSTEM, CRON100_TOPIC_0, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);

        emit Subscribed(originChainId_, venueSource_);
    }

    function setRecipient(address recipient_) external onlyOwner {
        recipient = recipient_;
    }

    function disarm() external onlyOwner {
        armed = false;
        emit Disarmed(msg.sender);
    }

    /// @notice Settle debt from this contract's own balance.
    function coverDebt() external {
        _coverDebt();
    }

    /// @inheritdoc IReactive
    function react(LogRecord memory log_) external onlySystem {
        if (log_.topic0 == venueTopic0) {
            lastVenuePrice = abi.decode(log_.data, (uint256));
            lastVenueArrival = block.timestamp;
            emit MarkObserved(1, lastVenuePrice, block.timestamp);
            if (lastVenuePrice <= floorPrice) {
                _fire(Reason.Threshold, lastVenuePrice);
            } else if (lastFeedPrice != 0) {
                uint256 divergence = _divergenceBps(lastVenuePrice, lastFeedPrice);
                if (divergence > maxDivergenceBps) _fire(Reason.Divergence, lastVenuePrice);
            }
        } else if (log_.topic0 == feedTopic0) {
            lastFeedPrice = abi.decode(log_.data, (uint256));
            emit MarkObserved(2, lastFeedPrice, block.timestamp);
        } else if (log_.topic0 == CRON100_TOPIC_0) {
            // A heartbeat with no venue events is the weekend-feed case, made audible.
            if (lastVenueArrival != 0) {
                observedStaleness = block.timestamp - lastVenueArrival;
                if (observedStaleness > staleAfterSeconds) _fire(Reason.Stale, lastVenuePrice);
            }
        }
    }

    function _divergenceBps(uint256 a_, uint256 b_) private pure returns (uint256) {
        uint256 hi = a_ > b_ ? a_ : b_;
        uint256 lo = a_ > b_ ? b_ : a_;
        if (hi == 0) return 0;
        return ((hi - lo) * BPS) / hi;
    }

    function _fire(Reason reason_, uint256 price_) private {
        if (!armed || fired || recipient == address(0)) return;

        fired = true;
        lastReason = uint256(reason_);
        emit Decision(reason_, price_, lastFeedPrice, observedStaleness);

        bytes memory payload = abi.encodeWithSignature(
            "enforce(address,uint256,uint256,uint8)", address(0), price_, maxExitAmount, uint8(reason_)
        );

        SYSTEM.requestCallbackV_1_0(
            ISystemContract.CallbackConfiguration_V_1_0({
                chainId: destChainId,
                recipient: recipient,
                gasLimit: CALLBACK_GAS_LIMIT,
                payload: payload
            })
        );

        emit CallbackRequested(destChainId, recipient, reason_);
    }
}
