// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { Test } from "forge-std/Test.sol";
import { StandingInstruction } from "../src/StandingInstruction.sol";
import { MandateVault } from "../src/MandateVault.sol";
import { MockStock, MockVenue } from "../src/MockVenue.sol";
import { IReactive } from "@reactive/src/interfaces/IReactive.sol";
import { IPayable } from "@reactive/src/interfaces/IPayable.sol";

/// @dev Stands in for the system contract so tests can observe callback requests.
contract SystemRecorder {
    struct Cfg {
        uint256 chainId;
        address recipient;
        uint64 gasLimit;
        bytes payload;
    }

    Cfg public last;
    uint256 public count;
    uint256 public subscriptions;

    function subscribe(uint256, address, uint256, uint256, uint256, uint256) external {
        subscriptions += 1;
    }

    function unsubscribe(uint256, address, uint256, uint256, uint256, uint256) external {}

    function debt(address) external pure returns (uint256) {
        return 0;
    }

    function requestCallbackV_1_0(Cfg calldata c_) external {
        last = c_;
        count += 1;
    }
}

contract SpikeTest is Test {
    address constant SYSTEM = 0x8888888888888888888888888888888888888888;
    address payable constant BASE_SEPOLIA_PROXY = payable(0x476F44b11F5C942c58f4c8E3d0300E5710743585);
    uint256 constant BASE_SEPOLIA = 84532;
    uint256 constant LASNA = 5318007;

    uint256 constant VENUE_TOPIC = uint256(keccak256("VenueMark(uint256,uint256)"));
    uint256 constant FEED_TOPIC = uint256(keccak256("FeedMark(uint256,uint256)"));
    uint256 constant CRON100 = 0xb49937fb8970e19fd46d48f7e3fb00d659deac0347f79cd7cb542f0fc1503c70;

    SystemRecorder recorder;
    StandingInstruction reactive;
    MockVenue venue;
    MockStock stock;
    MandateVault vault;

    address client = address(0xC11E47);
    uint256 constant FLOOR = 90e18;
    uint256 constant MAX_EXIT = 1e18;
    uint256 constant DIVERGENCE_BPS = 500; // 5%
    uint256 constant STALE_AFTER = 300; // seconds

    function setUp() public {
        recorder = new SystemRecorder();
        vm.etch(SYSTEM, address(recorder).code);

        venue = new MockVenue();

        vm.chainId(LASNA);
        reactive = new StandingInstruction(
            BASE_SEPOLIA,
            address(venue),
            VENUE_TOPIC,
            FEED_TOPIC,
            BASE_SEPOLIA,
            FLOOR,
            MAX_EXIT,
            DIVERGENCE_BPS,
            STALE_AFTER
        );

        vm.chainId(BASE_SEPOLIA);
        stock = new MockStock();
        vault = new MandateVault(
            IPayable(BASE_SEPOLIA_PROXY), address(reactive), stock, client, MAX_EXIT, block.timestamp + 30 days
        );
        stock.mint(address(vault), 5e18);

        vm.chainId(LASNA);
        reactive.setRecipient(address(vault));
    }

    function _log(uint256 topic0_, uint256 data_) internal view returns (IReactive.LogRecord memory) {
        return IReactive.LogRecord({
            chainId: BASE_SEPOLIA,
            contractAddress: address(venue),
            topic0: topic0_,
            topic1: 1,
            topic2: 0,
            topic3: 0,
            data: abi.encode(data_),
            blockNumber: 100,
            opCode: 2,
            blockHash: uint256(blockhash(block.number - 1)),
            txHash: uint256(keccak256("tx")),
            logIndex: 0
        });
    }

    function _react(uint256 topic0_, uint256 data_) internal {
        vm.prank(SYSTEM);
        reactive.react(_log(topic0_, data_));
    }

    function test_aboveFloorNoDivergenceDoesNotFire() public {
        _react(FEED_TOPIC, 100e18);
        _react(VENUE_TOPIC, 101e18);
        assertEq(SystemRecorder(SYSTEM).count(), 0, "no callback for a healthy mark");
        assertFalse(reactive.fired());
    }

    function test_thresholdBreachFiresExactlyOnce() public {
        _react(VENUE_TOPIC, 95e18);
        assertEq(SystemRecorder(SYSTEM).count(), 0);

        _react(VENUE_TOPIC, 89e18);
        assertEq(SystemRecorder(SYSTEM).count(), 1, "one callback at the floor");
        assertTrue(reactive.fired());

        _react(VENUE_TOPIC, 80e18);
        assertEq(SystemRecorder(SYSTEM).count(), 1, "mandate fires once, not per tick");
    }

    function test_divergenceTriggerIsComputedNotSubscribed() public {
        _react(FEED_TOPIC, 120e18);
        _react(VENUE_TOPIC, 100e18); // above floor, but 16.6% below the feed
        assertEq(SystemRecorder(SYSTEM).count(), 1);
        assertEq(reactive.lastReason(), uint256(StandingInstruction.Reason.Divergence));
    }

    function test_cronMakesSilenceObservable() public {
        _react(VENUE_TOPIC, 100e18);
        assertEq(SystemRecorder(SYSTEM).count(), 0);

        vm.warp(block.timestamp + STALE_AFTER + 1);
        _react(CRON100, 1);

        assertEq(SystemRecorder(SYSTEM).count(), 1, "heartbeat converts a non-event into a trigger");
        assertEq(reactive.lastReason(), uint256(StandingInstruction.Reason.Stale));
    }

    function test_disarmedMandateDoesNotFire() public {
        reactive.disarm();
        _react(VENUE_TOPIC, 10e18);
        assertEq(SystemRecorder(SYSTEM).count(), 0);
    }

    function test_callbackPayloadIsBoundedAndPrefixedWithPlaceholder() public {
        _react(VENUE_TOPIC, 42e18);

        (uint256 chainId, address recipient, uint64 gasLimit, bytes memory payload) = SystemRecorder(SYSTEM).last();
        assertEq(chainId, BASE_SEPOLIA);
        assertEq(recipient, address(vault));
        assertEq(gasLimit, 400_000);

        // First 160 bits are overwritten by the proxy; we must pass address(0) there.
        (address placeholder, uint256 price, uint256 amount, uint8 reason) =
            abi.decode(_stripSelector(payload), (address, uint256, uint256, uint8));
        assertEq(placeholder, address(0));
        assertEq(price, 42e18);
        assertEq(amount, MAX_EXIT, "exit is capped by the signed mandate");
        assertEq(reason, uint8(StandingInstruction.Reason.Threshold));
    }

    function test_vaultRefusesForgedCaller() public {
        vm.expectRevert();
        vm.prank(address(0xBAD));
        vault.enforce(address(reactive), 1e18, 1e18, MandateVault.Reason.Threshold);
    }

    function test_vaultRefusesUnauthorizedReactiveContract() public {
        vm.expectRevert();
        vm.prank(BASE_SEPOLIA_PROXY);
        vault.enforce(address(0xDEC0DE), 1e18, 1e18, MandateVault.Reason.Threshold);
    }

    function test_vaultExecutesBoundedExit() public {
        vm.prank(BASE_SEPOLIA_PROXY);
        vault.enforce(address(reactive), 42e18, 999e18, MandateVault.Reason.Threshold);

        assertEq(stock.balanceOf(client), MAX_EXIT, "capped at the signed maximum");
        assertEq(stock.balanceOf(address(vault)), 4e18, "the rest stays put");
        assertEq(vault.exitCount(), 1);
    }

    function test_clientCanAlwaysWithdraw() public {
        vault.revoke();
        assertEq(stock.balanceOf(client), 5e18);
        assertTrue(vault.revoked());

        vm.prank(BASE_SEPOLIA_PROXY);
        vault.enforce(address(reactive), 1e18, 1e18, MandateVault.Reason.Threshold);
        assertEq(stock.balanceOf(client), 5e18, "revoked mandate cannot move anything");
        assertEq(vault.exitCount(), 0);
    }

    function _stripSelector(bytes memory payload_) internal pure returns (bytes memory out) {
        out = new bytes(payload_.length - 4);
        for (uint256 i = 0; i < out.length; i++) {
            out[i] = payload_[i + 4];
        }
    }
}
