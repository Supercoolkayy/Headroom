import { readFileSync, writeFileSync } from "node:fs";
import {
  getContractAddress,
  encodeDeployData,
  createWalletClient,
  http,
  parseAbiParameters,
  decodeAbiParameters,
  type Hex,
} from "viem";
import { bscTestnet } from "viem/chains";
import { node } from "@zama-fhe/sdk/node";
import { roles } from "./identities.ts";
import { p, url, check } from "./preflight.ts";
import { session } from "../src/crypto.ts";
const { abi, bytecode } = JSON.parse(
  readFileSync("artifacts/contracts/test/Scenario.sol/Scenario.json", "utf8"),
);
const account = roles[0];
const wallet = createWalletClient({ account, chain: bscTestnet, transport: http(url) });
const { sdk } = session(p, wallet, node({ timeout: 150000 }));
try {
  await check();
  const from = getContractAddress({
    from: account.address,
    nonce: BigInt(await p.getTransactionCount({ address: account.address })),
  });
  const contractAddress = getContractAddress({ from, nonce: 6n });
  const proofs: Hex[] = [],
    handles: Hex[] = [];
  const start = performance.now();
  for (const i of [0, 2, 3, 4]) {
    const userAddress = getContractAddress({ from, nonce: BigInt(i + 1) });
    const { encryptedValues, inputProof } = await sdk.encrypt({
      contractAddress,
      userAddress,
      values:
        i === 0
          ? [{ type: "euint32", value: 100n }]
          : [
              { type: "euint64", value: 6000000000n },
              { type: "euint32", value: [0n, 0n, 60n, 30n, 20n][i] },
            ],
    });
    proofs.push(inputProof);
    handles.push(...encryptedValues);
    console.log("Prepared input proof", proofs.length);
  }
  const ms = Math.round(performance.now() - start);
  const data = encodeDeployData({ abi, bytecode, args: [handles, proofs, contractAddress] });
  const block = await p.getBlock();
  const r = await p.call({ account: account.address, data, gas: 49000000n, blockNumber: block.number });
  if (!r.data) throw Error("No result");
  const results = decodeAbiParameters(parseAbiParameters("bytes32,bytes32"), r.data);
  const report = {
    kind: "Single nonpersistent eth_call, including temporary contract creation. No transaction, decrypt or payment.",
    steps: [
      "propose",
      "confirm",
      "3 wraps, operator approvals, deposits, requests and revocations",
      "close",
      "supplier and Desk C ACL checks",
      "supplier and Desk C withdrawals",
    ],
    chain: 97,
    block: String(block.number),
    blockHash: block.hash,
    encryptionMs: ms,
    handles: results,
  };
  writeFileSync("evidence/scenario.json", JSON.stringify(report, null, 2) + "\n");
  console.log(report.kind, report.block, ms);
} catch (e) {
  let error = e;
  while (error instanceof Error) {
    console.log(
      error.name,
      error.message
        .split("\n")
        .filter((l) => /revert|details:|error|failed|invalid|limit|gas|rpc|relay/i.test(l) && l.length < 280)
        .slice(0, 3),
    );
    error = error.cause;
  }
  process.exitCode = 1;
} finally {
  sdk.dispose();
}
// The Node WASM thread pool can outlive sdk.dispose(). All RPC and file operations above are complete.
process.exit(process.exitCode ?? 0);
