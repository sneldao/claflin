// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

/// @notice Minimal ERC-20 used only to demonstrate whose hands a mandate-held position is in.
contract MockStock {
    string public name = "Mock Stock Token";
    string public symbol = "MSTK";
    uint8 public decimals = 18;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;

    event Transfer(address indexed from, address indexed to, uint256 value);

    function mint(address to_, uint256 amount_) external {
        totalSupply += amount_;
        balanceOf[to_] += amount_;
        emit Transfer(address(0), to_, amount_);
    }

    function transfer(address to_, uint256 amount_) external returns (bool) {
        require(balanceOf[msg.sender] >= amount_, "balance");
        balanceOf[msg.sender] -= amount_;
        balanceOf[to_] += amount_;
        emit Transfer(msg.sender, to_, amount_);
        return true;
    }
}

/// @notice Stands in for the two event sources the design actually needs:
/// a venue mark (what the AMM last traded at) and a feed mark (the oracle answer).
/// Both are plain EVM logs, which is the only thing Reactive can subscribe to.
contract MockVenue {
    event VenueMark(uint256 indexed nonce, uint256 price);
    event FeedMark(uint256 indexed nonce, uint256 price);

    uint256 public nonce;

    function publishVenue(uint256 price_) external {
        nonce += 1;
        emit VenueMark(nonce, price_);
    }

    function publishFeed(uint256 price_) external {
        nonce += 1;
        emit FeedMark(nonce, price_);
    }
}
