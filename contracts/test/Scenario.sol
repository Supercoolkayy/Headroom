// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {Vault,ICash} from "../Vault.sol";
import {Mock} from "./SponsorCheck.sol";
import {FHE,euint64,externalEuint64,externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

contract Participant {
    function approveFace(Vault v,bytes32 face,bytes calldata proof) external {
        v.propose(externalEuint32.wrap(face),proof);
    }
    function accept(Vault v) external { v.confirm(euint64.unwrap(v.supplierFace())); }
    function fund(Vault v,bytes32 amount,bytes32 lots,bytes calldata proof) external {
        Mock token=Mock(address(v.asset()));
        Mock base=Mock(0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC);
        base.mint(address(this),8000000000);
        base.approve(address(token),8000000000);
        token.wrap(address(this),8000000000);
        token.setOperator(address(v),uint48(block.timestamp+600));
        v.deposit(externalEuint64.wrap(amount),proof);
        v.request(externalEuint32.wrap(lots),proof);
        token.setOperator(address(v),0);
    }
    function take(Vault v) external {v.withdraw();}
}

/// Gas-free chain 97 compatibility simulation. The entire call and all CREATEs are discarded.
contract Scenario is ZamaBscConfig {
    constructor(bytes32[7] memory handles,bytes[4] memory proofs,address expected){
        require(block.chainid==97);
        address[5] memory people;
        for(uint256 i;i<5;i++)people[i]=address(new Participant());
        Vault v=new Vault(ICash(0xbD875FBC6048461f703691793049Da082CeF9e78),people,uint48(block.timestamp+300),uint48(block.timestamp+600));
        require(address(v)==expected,"binding mismatch");
        Participant(people[0]).approveFace(v,handles[0],proofs[0]);
        Participant(people[1]).accept(v);
        for(uint256 i=2;i<5;i++)Participant(people[i]).fund(v,handles[2*i-3],handles[2*i-2],proofs[i-1]);
        v.close();
        require(v.phase()==Vault.Phase.Processed);
        require(FHE.isAllowed(v.advance(),people[1]) && !FHE.isAllowed(v.advance(),people[4]),"advance ACL");
        (,,,,,,euint64 cClaim,)=v.statements(people[4]);
        require(FHE.isAllowed(cClaim,people[4]) && !FHE.isAllowed(cClaim,people[1]),"claim ACL");
        Participant(people[1]).take(v);
        Participant(people[4]).take(v);
        bytes memory data=abi.encode(v.advance(),cClaim);
        assembly ("memory-safe") {return(add(data,32),mload(data))}
    }
}
