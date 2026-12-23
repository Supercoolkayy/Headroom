// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {LocalCash} from "./LocalCash.sol";
import {FHE,euint64} from "@fhevm/solidity/lib/FHE.sol";

/// Simulate a token that moves a smaller amount and calls back during transfer.
contract AdversarialCash is LocalCash {
    uint64 public limit;
    bool public failed;
    bool public callbackBlocked;

    function mode(uint64 cap,bool reject) external { limit=cap; failed=reject; }
    function _update(address from,address to,euint64 amount) internal override returns(euint64) {
        if(from==address(0)) return super._update(from,to,amount);
        require(!failed,"test failure");
        (bool success,bytes memory result)=msg.sender.call(abi.encodeWithSignature("withdraw()"));
        callbackBlocked=!success && bytes4(result)==bytes4(keccak256("ReentrancyGuardReentrantCall()"));
        euint64 capped=FHE.select(FHE.le(amount,limit),amount,FHE.asEuint64(limit));
        return super._update(from,to,capped);
    }
}
