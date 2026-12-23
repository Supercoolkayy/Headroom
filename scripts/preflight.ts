import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { strict as assert } from "node:assert";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { ERC7984_INTERFACE_ID } from "@zama-fhe/sdk";
import { getAddress, keccak256, toFunctionSelector, zeroAddress, type Address } from "viem";
import { token, underlying, tokenRegistry, rpc, cashAbi, same, publicReader } from "../src/chain.ts";
export const url = process.env.BSC_RPC_URL || rpc;
export const p = publicReader(url);
export async function check() {
  const chainId = await p.getChainId();
  assert.equal(chainId, 97);
  assert.equal(bscTestnet.id, 97);
  assert(same(tokenRegistry, bscTestnet.registryAddress));
  const blockNumber = await p.getBlockNumber();
  const block = await p.getBlock({ blockNumber });
  const code = async (address: Address) => {
    const data = await p.getCode({ address, blockNumber });
    assert(data && data !== "0x", "No code at " + address);
    return { address, bytes: (data.length - 2) / 2, hash: keccak256(data) };
  };
  const addresses = [
    tokenRegistry,
    token,
    underlying,
    bscTestnet.aclContractAddress,
    bscTestnet.kmsContractAddress,
    bscTestnet.inputVerifierContractAddress,
    "0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08",
  ] as Address[];
  const contracts = await Promise.all(addresses.map(code));
  const implementations = await Promise.all(
    [tokenRegistry, token].map(async (address) => {
      const slot = await p.getStorageAt({
        address,
        slot: "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc",
        blockNumber,
      });
      assert(slot);
      return code(getAddress("0x" + slot.slice(-40)));
    }),
  );
  const impl = await p.getCode({ address: implementations[1].address, blockNumber });
  assert(impl);
  const selectors = [
    "setOperator(address,uint48)",
    "isOperator(address,address)",
    "confidentialBalanceOf(address)",
    "confidentialTransfer(address,bytes32)",
    "confidentialTransferFrom(address,address,bytes32)",
    "wrap(address,uint256)",
    "underlying()",
    "rate()",
  ];
  for (const sig of selectors) assert(impl.includes(toFunctionSelector(sig).slice(2)), sig);
  const meta = async (address: Address) => {
    const base = { address, abi: cashAbi, blockNumber };
    const [name, symbol, decimals] = await Promise.all([
      p.readContract({ ...base, functionName: "name" }),
      p.readContract({ ...base, functionName: "symbol" }),
      p.readContract({ ...base, functionName: "decimals" }),
    ]);
    return { address, name, symbol, decimals };
  };
  const wrapper = await meta(token),
    plain = await meta(underlying);
  const base = { address: token, abi: cashAbi, blockNumber };
  const [linked, rate, [exists, mapped], totalSupply, operator, erc7984] = await Promise.all([
    p.readContract({ ...base, functionName: "underlying" }),
    p.readContract({ ...base, functionName: "rate" }),
    p.readContract({
      ...base,
      address: tokenRegistry,
      functionName: "getConfidentialTokenAddress",
      args: [underlying],
    }),
    p.readContract({ ...base, address: underlying, functionName: "totalSupply" }),
    p.readContract({ ...base, functionName: "isOperator", args: [underlying, zeroAddress] }),
    p.readContract({ ...base, functionName: "supportsInterface", args: [ERC7984_INTERFACE_ID] }),
  ]);
  assert(exists && same(linked, underlying) && same(mapped, token));
  assert.equal(wrapper.symbol, "cUSDCMock");
  assert.equal(plain.symbol, "USDCMock");
  assert.equal(wrapper.decimals, 6);
  assert.equal(plain.decimals, 6);
  assert.equal(rate, 1n);
  assert(!operator);
  assert(erc7984);
  const info = {
    chainId,
    blockNumber,
    blockHash: block.hash,
    utc: new Date(Number(block.timestamp) * 1000).toISOString(),
    contracts,
    implementations,
    wrapper,
    plain,
    linked,
    rate,
    mapped,
    totalSupply,
    operator,
    erc7984,
    selectors,
  };
  if (existsSync("evidence/preflight.json")) {
    const prev = JSON.parse(readFileSync("evidence/preflight.json", "utf8"));
    assert.deepEqual(
      implementations,
      prev.implementations,
      "Sponsor implementation changed. Inspect before use.",
    );
  }
  return info;
}
if (import.meta.main) {
  const info = await check();
  mkdirSync("evidence", { recursive: true });
  writeFileSync(
    "evidence/preflight.json",
    JSON.stringify(info, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2) + "\n",
  );
  console.log(
    "Public readback only",
    info.blockNumber,
    info.utc,
    info.wrapper,
    info.plain,
    info.rate,
    info.totalSupply,
    info.erc7984,
  );
  if (existsSync(".secrets/chain97.json")) {
    const { roles } = await import("./identities.ts");
    for (const { address } of roles) console.log(address, "gas wei", await p.getBalance({ address }));
    try {
      await p.simulateContract({
        address: underlying,
        abi: cashAbi,
        functionName: "mint",
        args: [roles[0].address, 28000n * 1000000n],
        account: roles[0].address,
      });
      console.log("Mint eth_call did not revert. No tokens issued.");
    } catch {
      console.log("Mint simulation failed. Obtain sponsor test supply separately.");
    }
  }
}
