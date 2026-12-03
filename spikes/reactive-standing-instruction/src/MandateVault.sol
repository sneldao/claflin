// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { IPayable } from "@reactive/src/interfaces/IPayable.sol";
import { AbstractCallback } from "@reactive/src/base/AbstractCallback.sol";
import { MockStock } from "./MockVenue.sol";

/// @notice The custody shape under test: a mandate-scoped account.
///
/// The client deposits the position here once, while awake. The vault's only
/// outbound powers are (a) the signed exit, bounded by instrument/amount/expiry,
/// and (b) client withdrawal at any time. It cannot buy, cannot sell anything
/// else, cannot change beneficiary, and cannot be drained by the reactive layer.
contract MandateVault is AbstractCallback {
    enum Reason { Threshold, Divergence, Stale }

    MockStock public immutable instrument;
    address public immutable beneficiary;
    uint256 public immutable maxExitAmount;
    uint256 public immutable expiry;

    bool public revoked;
    uint256 public exitCount;
    uint256 public lastExitAt;
    uint256 public lastExitPrice;

    event Enforced(address indexed reactive, Reason reason, uint256 price, uint256 amount, uint256 at);
    event Refused(address indexed reactive, Reason reason, string why);
    event Revoked(address indexed client, uint256 returned);

    error NotClient();
    error Expired();
    error AlreadyRevoked();

    constructor(
        IPayable callbackProxy_,
        address reactive_,
        MockStock instrument_,
        address beneficiary_,
        uint256 maxExitAmount_,
        uint256 expiry_
    ) payable AbstractCallback(callbackProxy_, reactive_) {
        instrument = instrument_;
        beneficiary = beneficiary_;
        maxExitAmount = maxExitAmount_;
        expiry = expiry_;
    }

    /// @notice Called only by the callback proxy, only on behalf of the authorized
    /// reactive contract. First parameter is overwritten by the proxy.
    function enforce(address reactive_, uint256 price_, uint256 amount_, Reason reason_)
        external
        onlyServiceProvider
        onlyCallbackSender(reactive_)
    {
        if (revoked || block.timestamp > expiry) {
            emit Refused(reactive_, reason_, revoked ? "revoked" : "expired");
            return;
        }

        uint256 held = instrument.balanceOf(address(this));
        uint256 amount = amount_ > maxExitAmount ? maxExitAmount : amount_;
        if (amount > held) amount = held;

        if (amount == 0) {
            emit Refused(reactive_, reason_, "empty");
            return;
        }

        exitCount += 1;
        lastExitAt = block.timestamp;
        lastExitPrice = price_;

        instrument.transfer(beneficiary, amount);
        emit Enforced(reactive_, reason_, price_, amount, block.timestamp);
    }

    /// @notice Client withdrawal is always available and is the whole answer to
    /// "what did I delegate?": at worst, the exit. Never the position.
    function revoke() external {
        if (revoked) revert AlreadyRevoked();
        revoked = true;
        uint256 held = instrument.balanceOf(address(this));
        if (held > 0) instrument.transfer(beneficiary, held);
        emit Revoked(beneficiary, held);
    }
}
