// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FHE, euint32, euint64, ebool, externalEuint32, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";

interface ICash {
    function decimals() external view returns (uint8);
    function isOperator(address holder,address spender) external view returns (bool);
    function confidentialTransfer(address to,euint64 value) external returns (euint64);
    function confidentialTransferFrom(address from,address to,euint64 value) external returns (euint64);
}

/// One vault holds one payable. Every public handle is a reference, never a permission.
contract Vault is ZamaBscConfig, ReentrancyGuardTransient {
    enum Phase { Created, Proposed, Open, Processed, Cancelled }
    struct Statement {
        euint64 deposited;
        euint64 cash;
        euint64 withdrawn;
        euint64 requested;
        euint64 quoted;
        euint64 debit;
        euint64 claim;
        euint64 credited;
    }
    ICash public immutable asset;
    uint64 public immutable unit;
    address[5] private participants; // buyer, supplier, then fixed priority
    uint48 public immutable cutoff;
    uint48 public immutable due;
    uint256 public immutable createdAtBlock;
    Phase public phase;
    euint64 public buyerFace;
    euint64 public supplierFace;
    euint64 public advance;
    euint64 public payment;
    ebool private paid;
    uint8 public orders;
    mapping(address => bool) public submitted;
    mapping(bytes32 => bool) private used;
    mapping(address => Statement) public statements;
    event Proposed();
    event Opened();
    event Cancelled();
    event DepositSubmitted(address indexed account);
    event Requested(address indexed desk);
    event BatchProcessed();
    event RepaymentSubmitted();
    event WithdrawalSubmitted(address indexed account);
    error WrongRole();
    error Unavailable();
    error BadInput();
    error ApprovalRequired();

    constructor(ICash token,address[5] memory people,uint48 ends,uint48 maturity) {
        require(block.chainid==31337||block.chainid==97);
        require(ends>block.timestamp && maturity>=ends && token.decimals()==6);
        for(uint256 i;i<5;i++){
            require(people[i]!=address(0));
            for(uint256 j;j<i;j++) require(people[i]!=people[j]);
        }
        asset=token;
        unit=uint64(10)**token.decimals();
        participants=people;
        cutoff=ends;
        due=maturity;
        createdAtBlock=block.number;
    }

    function parties() external view returns(address[5] memory) { return participants; }

    function _output(euint64 value,address who) private returns(euint64) {
        FHE.allowThis(value);
        FHE.allow(value,who);
        return value;
    }
    function _consume(bytes32 handle,bytes calldata proof) private {
        if(proof.length==0 || handle==0 || used[handle]) revert BadInput();
        used[handle]=true;
    }
    function _desk(address a) private view returns(bool) {
        return a==participants[2]||a==participants[3]||a==participants[4];
    }
    function _funding() private view {
        if(phase!=Phase.Open || block.timestamp>=cutoff || submitted[msg.sender]) revert Unavailable();
    }
    function propose(externalEuint32 handle,bytes calldata proof) external nonReentrant {
        if(msg.sender!=participants[0]) revert WrongRole();
        if(phase!=Phase.Created||block.timestamp>=cutoff) revert Unavailable();
        _consume(externalEuint32.unwrap(handle),proof);
        euint32 lots=FHE.fromExternal(handle,proof);
        // Invalid includes zero. Mask before multiplying, and require positive face at settlement.
        euint32 bounded=FHE.select(FHE.le(lots,uint32(10000)),lots,FHE.asEuint32(0));
        buyerFace=_output(FHE.mul(FHE.asEuint64(bounded),100*unit),participants[0]);
        supplierFace=_output(FHE.add(buyerFace,uint64(0)),participants[1]);
        phase=Phase.Proposed;
        emit Proposed();
    }
    function confirm(bytes32 expected) external nonReentrant {
        if(msg.sender!=participants[1]) revert WrongRole();
        if(phase!=Phase.Proposed || block.timestamp>=cutoff || expected!=euint64.unwrap(supplierFace)) revert Unavailable();
        phase=Phase.Open;
        emit Opened();
    }
    function cancel() external nonReentrant {
        if(msg.sender!=participants[0]&&msg.sender!=participants[1]) revert WrongRole();
        if(phase>Phase.Open || orders!=0) revert Unavailable();
        phase=Phase.Cancelled;
        emit Cancelled();
    }

    /// Operator approval can only be exercised by the depositor, to this vault.
    function deposit(externalEuint64 handle,bytes calldata proof) external nonReentrant {
        if(msg.sender==participants[0]){
            if(phase!=Phase.Processed) revert Unavailable();
        }else{
            if(!_desk(msg.sender)) revert WrongRole();
            _funding();
        }
        _consume(externalEuint64.unwrap(handle),proof);
        if(!asset.isOperator(msg.sender,address(this))) revert ApprovalRequired();
        Statement storage s=statements[msg.sender];
        euint64 amount=FHE.fromExternal(handle,proof);
        euint64 room=FHE.sub(FHE.asEuint64(10000000*unit),s.deposited);
        euint64 pull=FHE.select(FHE.le(amount,room),amount,FHE.asEuint64(0));
        FHE.allowTransient(pull,address(asset));
        euint64 moved=asset.confidentialTransferFrom(msg.sender,address(this),pull);
        s.deposited=_output(FHE.add(s.deposited,moved),msg.sender);
        s.cash=_output(FHE.add(s.cash,moved),msg.sender);
        emit DepositSubmitted(msg.sender);
    }

    function request(externalEuint32 handle,bytes calldata proof) external nonReentrant {
        if(!_desk(msg.sender)) revert WrongRole();
        _funding();
        _consume(externalEuint32.unwrap(handle),proof);
        euint64 count=FHE.asEuint64(FHE.fromExternal(handle,proof));
        Statement storage s=statements[msg.sender];
        // Even uint32.max * 100 * 10^6 is below 2^59. Positions above face fail the fill test.
        s.requested=_output(FHE.mul(count,100*unit),msg.sender);
        s.quoted=_output(FHE.mul(count,98*unit),msg.sender);
        submitted[msg.sender]=true;
        orders++;
        emit Requested(msg.sender);
    }

    /// Missing orders have encrypted zero operands. Priority never depends on mining order.
    function close() external nonReentrant {
        if(phase!=Phase.Open || (orders!=3 && block.timestamp<cutoff)) revert Unavailable();
        euint64 remaining=buyerFace;
        euint64 total=FHE.asEuint64(0);
        euint64 zero=FHE.asEuint64(0);
        for(uint256 i=2;i<5;i++){
            address desk=participants[i];
            Statement storage s=statements[desk];
            ebool ok=FHE.and(FHE.gt(s.requested,uint64(0)),FHE.le(s.requested,remaining));
            ok=FHE.and(ok,FHE.le(s.quoted,s.cash));
            s.claim=_output(FHE.select(ok,s.requested,zero),desk);
            s.debit=_output(FHE.select(ok,s.quoted,zero),desk);
            s.cash=_output(FHE.sub(s.cash,s.debit),desk);
            total=FHE.add(total,s.debit);
            remaining=FHE.sub(remaining,s.claim);
        }
        address supplier=participants[1];
        Statement storage seller=statements[supplier];
        seller.claim=_output(remaining,supplier);
        advance=_output(total,supplier);
        seller.cash=advance;
        phase=Phase.Processed;
        emit BatchProcessed();
    }

    /// A retry always executes the same encrypted path. A shortfall leaves all credit in place.
    function settle() external nonReentrant {
        if(phase!=Phase.Processed||block.timestamp<due) revert Unavailable();
        address buyer=participants[0];
        Statement storage payer=statements[buyer];
        ebool canPay=FHE.and(FHE.gt(buyerFace,uint64(0)),FHE.ge(payer.cash,buyerFace));
        ebool applyNow=FHE.and(canPay,FHE.not(paid));
        euint64 zero=FHE.asEuint64(0);
        euint64 debit=FHE.select(applyNow,buyerFace,zero);
        payer.cash=_output(FHE.sub(payer.cash,debit),buyer);
        paid=FHE.or(paid,applyNow);
        FHE.allowThis(paid);
        payment=_output(FHE.asEuint64(paid),buyer);
        FHE.allow(payment,participants[1]);
        for(uint256 i=1;i<5;i++){
            address recipient=participants[i];
            Statement storage s=statements[recipient];
            euint64 paidOut=FHE.select(applyNow,s.claim,zero);
            s.cash=_output(FHE.add(s.cash,paidOut),recipient);
            s.credited=_output(FHE.add(s.credited,paidOut),recipient);
        }
        emit RepaymentSubmitted();
    }

    function withdraw() external nonReentrant {
        if(!_desk(msg.sender)&&msg.sender!=participants[0]&&msg.sender!=participants[1]) revert WrongRole();
        if(phase!=Phase.Processed && phase!=Phase.Cancelled && (phase!=Phase.Open||!_desk(msg.sender)||submitted[msg.sender])) revert Unavailable();
        Statement storage s=statements[msg.sender];
        // Distinct transfer handle. The token never gets persistent permission on our internal ledger.
        euint64 amount=FHE.add(s.cash,uint64(0));
        FHE.allowTransient(amount,address(asset));
        euint64 moved=asset.confidentialTransfer(msg.sender,amount);
        s.cash=_output(FHE.sub(s.cash,moved),msg.sender);
        s.withdrawn=_output(FHE.add(s.withdrawn,moved),msg.sender);
        emit WithdrawalSubmitted(msg.sender);
    }
}
