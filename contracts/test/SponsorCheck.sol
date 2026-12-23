// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

interface Mock {
    function mint(address,uint256) external;
    function approve(address,uint256) external returns(bool);
    function balanceOf(address) external view returns(uint256);
    function wrap(address,uint256) external;
    function setOperator(address,uint48) external;
    function isOperator(address,address) external view returns(bool);
    function confidentialTransferFrom(address,address,euint64) external returns(euint64);
    function confidentialTransfer(address,euint64) external returns(euint64);
}
contract CheckWallet is ZamaBscConfig {
    function roundTrip(Mock asset,uint64 value) external returns(bytes32,bytes32){
        euint64 want=FHE.asEuint64(value);
        FHE.allowTransient(want,address(asset));
        euint64 received=asset.confidentialTransferFrom(msg.sender,address(this),want);
        require(FHE.isAllowed(received,address(this)),"pull ACL");
        FHE.allowTransient(received,address(asset));
        euint64 sent=asset.confidentialTransfer(msg.sender,received);
        require(FHE.isAllowed(sent,address(this)),"send ACL");
        return(euint64.unwrap(received),euint64.unwrap(sent));
    }
}
/// Constructor-only eth_call harness. Never broadcast this contract.
contract SponsorCheck {
    constructor(uint64 amount){
        require(block.chainid==97);
        Mock cash=Mock(0xbD875FBC6048461f703691793049Da082CeF9e78);
        Mock base=Mock(0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC);
        CheckWallet wallet=new CheckWallet();
        base.mint(address(this),100);
        require(base.approve(address(cash),100));
        cash.wrap(address(this),100);
        require(base.balanceOf(address(this))==0,"wrap");
        cash.setOperator(address(wallet),uint48(block.timestamp+60));
        require(cash.isOperator(address(this),address(wallet)),"operator");
        (bytes32 a,bytes32 b)=wallet.roundTrip(cash,amount);
        require(a!=0&&b!=0);
        cash.setOperator(address(wallet),0);
        require(!cash.isOperator(address(this),address(wallet)),"revoke");
        bytes memory result=abi.encode(a,b);
        assembly ("memory-safe") {return(add(result,32),mload(result))}
    }
}
