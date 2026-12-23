// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Vault,ICash} from "./Vault.sol";

/// The program fixes its buyer and settlement asset at deployment. No administrative powers.
contract Registry {
    address public immutable buyer;
    ICash public immutable asset;
    address[] public vaults;
    mapping(bytes32=>address) public payableAt;
    mapping(address=>bool) public registered;
    event Created(bytes32 indexed payableId,address indexed vault);
    error Duplicate();
    constructor(ICash token) {
        require(block.chainid==31337 || (block.chainid==97 && address(token)==0xbD875FBC6048461f703691793049Da082CeF9e78));
        require(token.decimals()==6);
        buyer=msg.sender;
        asset=token;
    }
    function count() external view returns(uint256){return vaults.length;}
    function create(bytes32 key,address supplier,address[3] calldata desks,uint48 cutoff,uint48 due) external returns(address vault) {
        require(msg.sender==buyer && key!=0);
        bytes32 id=keccak256(abi.encode(buyer,key));
        if(payableAt[id]!=address(0))revert Duplicate();
        vault=address(new Vault(asset,[buyer,supplier,desks[0],desks[1],desks[2]],cutoff,due));
        payableAt[id]=vault;
        registered[vault]=true;
        vaults.push(vault);
        emit Created(id,vault);
    }
}
