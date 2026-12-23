// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";

contract LocalCash is ERC7984, ZamaBscConfig {
    constructor() ERC7984("Headroom Local Test Only","LOCAL","") { require(block.chainid==31337); }
    function mint(address user,uint64 amount) external { _mint(user,FHE.asEuint64(amount)); }
}
