import { readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { bscTestnet } from "viem/chains";
import { node } from "@zama-fhe/sdk/node";
import {
  encodeDeployData,
  encodeFunctionData,
  createWalletClient,
  http,
  getContractAddress,
  toHex,
  parseAbi,
  type Address,
  type Hex,
} from "viem";
import { roles, register } from "./identities.ts";
import { p, check, url } from "./preflight.ts";
import { session } from "../src/crypto.ts";
import { cashAbi, underlying, token } from "../src/chain.ts";
import { Vault } from "../src/generated/Vault.ts";
import { Registry } from "../src/generated/Registry.ts";

// Only eth_simulateV1. No transaction signer is used. All state is discarded at the end of the RPC call.
type Step = { from: Address; to?: Address; data: Hex; gas: Hex };
type Result = { gasUsed: Hex; status: Hex; returnData: Hex; error?: { message: string }; logs: unknown[] };
const addresses = roles.map((x) => x.address);
const { sdk } = session(
  p,
  createWalletClient({ account: addresses[0], chain: bscTestnet, transport: http(url) }),
  node({ timeout: 150000 }),
);
try {
  await check();
  const predicted = async (i: number) =>
    getContractAddress({
      from: addresses[i],
      nonce: BigInt(await p.getTransactionCount({ address: addresses[i] })),
    });
  const factory = await predicted(0),
    supplier = await predicted(1);
  const vault = getContractAddress({ from: factory, nonce: 1n });
  const inputs = new Map<number, Awaited<ReturnType<typeof sdk.encrypt>>>();
  const started = performance.now();
  for (const i of [0, 2, 3, 4]) {
    const values = await sdk.encrypt({
      contractAddress: vault,
      userAddress: addresses[i],
      values:
        i === 0
          ? [
              { type: "euint32", value: 100n },
              { type: "euint64", value: 9900000000n },
              { type: "euint64", value: 100000000n },
            ]
          : [
              { type: "euint64", value: 6000000000n },
              { type: "euint32", value: [0n, 0n, 60n, 30n, 20n][i] },
            ],
    });
    inputs.set(i, values);
    console.log("Bound proof", i);
  }
  const encryptionMs = Math.round(performance.now() - started);
  const block = await p.getBlock();
  const t = Number(block.timestamp);
  const stages: { blockOverrides: { time: Hex }; calls: Step[] }[] = [];
  const actions: string[] = [];
  function next(delta: number) {
    stages.push({ blockOverrides: { time: toHex(t + delta) }, calls: [] });
  }
  function push(label: string, i: number, to: Address | undefined, data: Hex, gas = 2500000) {
    actions.push(label);
    stages[stages.length - 1].calls.push({ from: addresses[i], to, data, gas: toHex(gas) });
  }
  function encrypted(i: number, method: "propose" | "deposit" | "request", j: number) {
    const proof = inputs.get(i);
    assert(proof);
    push(
      method,
      i,
      vault,
      encodeFunctionData({
        abi: Vault,
        functionName: method,
        args: [proof.encryptedValues[j], proof.inputProof],
      }),
    );
  }
  function op(i: number, on: boolean) {
    push(
      on ? "approve operator" : "revoke",
      i,
      token,
      encodeFunctionData({ abi: cashAbi, functionName: "setOperator", args: [vault, on ? t + 600 : 0] }),
      180000,
    );
  }
  function setup(i: number) {
    const value = 50000000000n;
    push(
      "test inventory",
      i,
      underlying,
      encodeFunctionData({ abi: cashAbi, functionName: "mint", args: [addresses[i], value] }),
      300000,
    );
    push(
      "authorize wrap",
      i,
      underlying,
      encodeFunctionData({ abi: cashAbi, functionName: "approve", args: [token, value] }),
      160000,
    );
    push(
      "wrap",
      i,
      token,
      encodeFunctionData({ abi: cashAbi, functionName: "wrap", args: [addresses[i], value] }),
      2000000,
    );
    op(i, true);
  }
  const supplierAbi = parseAbi(["function accept(address)", "function take(address)"]);
  const bytecode = (name: string) =>
    JSON.parse(readFileSync("artifacts/contracts/" + name + ".json", "utf8")).bytecode as Hex;
  next(1);
  push(
    "registry",
    0,
    undefined,
    encodeDeployData({ abi: Registry, bytecode: bytecode("Registry.sol/Registry"), args: [token] }),
    4000000,
  );
  push("supplier adapter", 1, undefined, bytecode("test/Scenario.sol/Participant"));
  next(2);
  push(
    "register",
    0,
    factory,
    encodeFunctionData({
      abi: Registry,
      functionName: "create",
      args: [register[0], supplier, [addresses[2], addresses[3], addresses[4]], t + 12, t + 20],
    }),
    4000000,
  );
  next(3);
  encrypted(0, "propose", 0);
  push(
    "confirm",
    1,
    supplier,
    encodeFunctionData({ abi: supplierAbi, functionName: "accept", args: [vault] }),
  );
  for (const i of [4, 3, 2]) {
    next(9 - i);
    setup(i);
    encrypted(i, "deposit", 0);
    encrypted(i, "request", 1);
    op(i, false);
  }
  next(9);
  push("close", 0, vault, encodeFunctionData({ abi: Vault, functionName: "close" }), 4800000);
  push(
    "withdraw advance",
    1,
    supplier,
    encodeFunctionData({ abi: supplierAbi, functionName: "take", args: [vault] }),
  );
  push("withdraw C", 4, vault, encodeFunctionData({ abi: Vault, functionName: "withdraw" }));
  next(14);
  setup(0);
  encrypted(0, "deposit", 1);
  const settle = (label: string) =>
    push(label, 0, vault, encodeFunctionData({ abi: Vault, functionName: "settle" }), 3700000);
  next(20);
  settle("short repayment attempt");
  next(24);
  encrypted(0, "deposit", 2);
  op(0, false);
  settle("after top-up");
  next(25);
  settle("repeat");
  next(26);
  for (const i of [0, 2, 3, 4])
    push("withdraw", i, vault, encodeFunctionData({ abi: Vault, functionName: "withdraw" }));
  push(
    "withdraw residual",
    1,
    supplier,
    encodeFunctionData({ abi: supplierAbi, functionName: "take", args: [vault] }),
  );
  next(27);
  push("private paid handle", 0, vault, encodeFunctionData({ abi: Vault, functionName: "payment" }), 100000);
  const body = JSON.stringify({
    id: 1,
    jsonrpc: "2.0",
    method: "eth_simulateV1",
    params: [{ blockStateCalls: stages, validation: false }, toHex(block.number)],
  });
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    signal: AbortSignal.timeout(120000),
  });
  const data = (await response.json()) as { error?: { message: string }; result: { calls: Result[] }[] };
  if (data.error) throw Error(data.error.message.slice(0, 220));
  const calls = data.result.flatMap((r) => r.calls);
  assert.equal(calls.length, actions.length);
  const rows = calls.map((r, i) => ({
    action: actions[i],
    gas: Number(r.gasUsed),
    success: r.status === "0x1",
    logCount: r.logs?.length ?? 0,
  }));
  for (const [i, r] of calls.entries())
    if (r.status !== "0x1")
      throw Error(
        "Failed " +
          i +
          " " +
          actions[i] +
          " " +
          r.error?.message.slice(0, 130) +
          " " +
          r.returnData?.slice(0, 10),
      );
  const last = calls[calls.length - 1].returnData;
  assert(last.length === 66 && BigInt(last) > 0n);
  const report = {
    method: "eth_simulateV1, no signatures or broadcasts, all state discarded",
    chain: 97,
    baseBlock: String(block.number),
    baseHash: block.hash,
    simulatedBlocks: stages.length,
    encryptionMs,
    rows,
    finalEncryptedPaymentHandle: last,
  };
  writeFileSync("evidence/rehearsal.json", JSON.stringify(report, null, 2) + "\n");
  console.log(
    "Read-only simulation returned success for",
    rows.length,
    "calls across",
    stages.length,
    "temporary blocks",
  );
} catch (e) {
  console.log(e instanceof Error ? e.message.slice(0, 240) : "Rehearsal failed");
  process.exitCode = 1;
} finally {
  sdk.dispose();
}
process.exit(process.exitCode ?? 0);
