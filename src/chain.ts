import { createPublicClient, http, parseAbi, type Address } from "viem";
import { bscTestnet } from "viem/chains";
export const token = "0xbD875FBC6048461f703691793049Da082CeF9e78" as const;
export const underlying = "0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc" as const;
export const tokenRegistry = "0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43" as const;
export const rpc = "https://data-seed-prebsc-1-s1.bnbchain.org:8545";
export const explorer = "https://testnet.bscscan.com";
export const publicReader = (url = rpc) =>
  createPublicClient({ chain: bscTestnet, transport: http(url, { retryCount: 1, timeout: 12000 }) });
export const cashAbi = parseAbi([
  "function symbol() view returns(string)",
  "function name() view returns(string)",
  "function decimals() view returns(uint8)",
  "function underlying() view returns(address)",
  "function rate() view returns(uint256)",
  "function isOperator(address,address) view returns(bool)",
  "function setOperator(address,uint48)",
  "function confidentialBalanceOf(address) view returns(bytes32)",
  "function wrap(address,uint256) returns(bytes32)",
  "function confidentialTransfer(address,bytes32) returns(bytes32)",
  "function confidentialTransferFrom(address,address,bytes32) returns(bytes32)",
  "function getConfidentialTokenAddress(address) view returns(bool,address)",
  "function totalSupply() view returns(uint256)",
  "function balanceOf(address) view returns(uint256)",
  "function allowance(address,address) view returns(uint256)",
  "function mint(address,uint256)",
  "function approve(address,uint256) returns(bool)",
  "function supportsInterface(bytes4) view returns(bool)",
]);
export const same = (a?: Address, b?: Address) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
