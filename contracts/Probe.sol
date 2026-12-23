// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";

/// An isolated compatibility check. This contract holds no funds.
contract Probe is ZamaBscConfig {
    mapping(address => euint64) public minimum;

    function compare(externalEuint64 a, externalEuint64 b, bytes calldata proof, bytes calldata secondProof) external {
        require(proof.length != 0 && secondProof.length != 0);
        euint64 x = FHE.fromExternal(a,proof);
        euint64 y = FHE.fromExternal(b,secondProof);
        euint64 result = FHE.select(FHE.le(x,y),x,y);
        FHE.allowThis(result);
        FHE.allow(result,msg.sender);
        minimum[msg.sender] = result;
    }
}
