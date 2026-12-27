import { readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { strict as assert } from "node:assert";
import { setTimeout as sleep } from "node:timers/promises";
import {
  createWalletClient,
  http,
  encodeDeployData,
  encodeFunctionData,
  getContract,
  parseEventLogs,
  parseEther,
  parseAbi,
  type Address,
  type Hex,
} from "viem";
import { bscTestnet } from "viem/chains";
import { bscTestnet as protocol } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { p, url, check } from "./preflight.ts";
import { cashAbi, token, underlying, explorer, same, publicReader } from "../src/chain.ts";
import { Registry } from "../src/generated/Registry.ts";
import { Vault } from "../src/generated/Vault.ts";
import { Probe } from "../src/generated/Probe.ts";
import { session } from "../src/crypto.ts";
import { terms, privateRead } from "../src/bookchain.ts";
import { register, roles } from "./identities.ts";
type Receipt = {
  label: string;
  hash: Hex;
  block: string;
  blockHash: Hex;
  gas: string;
  url: string;
  contract?: Address;
};
type Manifest = {
  chainId: number;
  factory?: Address;
  token: Address;
  probe?: Address;
  exampleVault?: Address;
  vaults: Address[];
  receipts: Receipt[];
  compiler: string;
  commit: string | null;
  dates: Record<string, { cutoff: number; due: number }>;
  explorer: string;
};
const path = "public/deployment.json",
  pending = ".secrets/pending.json",
  mode = process.argv[2];
const file: Manifest = JSON.parse(readFileSync(path, "utf8"));
const accounts = roles.map((r) => r.address);
const wallets = roles.map((account) =>
  createWalletClient({ chain: bscTestnet, transport: http(url, { retryCount: 0 }), account }),
);
const sdk = wallets.map((w) => session(p, w, node({ timeout: 180000 })));
const U = 1000000n;
const save = () => {
  writeFileSync(path + ".tmp", JSON.stringify(file, null, 2) + "\n");
  // A Windows reader may hold the previous file open for a moment. Retry
  // only the local atomic replacement, never the transaction broadcast.
  for (let attempt = 0; ; attempt++) {
    try {
      renameSync(path + ".tmp", path);
      return;
    } catch (e) {
      if (attempt >= 12 || !["EPERM", "EBUSY", "EACCES"].includes((e as NodeJS.ErrnoException).code ?? ""))
        throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.min(500, 50 * (attempt + 1)));
    }
  }
};
const now = async () => Number((await p.getBlock()).timestamp);
const done = (label: string) => file.receipts.find((r) => r.label === label);
let stage = "preflight";
const journal = () => (existsSync(pending) ? JSON.parse(readFileSync(pending, "utf8")) : null);
async function tx(label: string, send: () => Promise<Hex>) {
  stage = label;
  const previous = done(label);
  if (previous) {
    const check = await p.getTransactionReceipt({ hash: previous.hash });
    assert.equal(check.blockHash, previous.blockHash);
    assert.equal(check.status, "success");
    if (journal()?.hash === previous.hash) writeFileSync(pending, "null");
    return previous;
  }
  const waiting = journal();
  assert(
    !waiting || waiting.label === label,
    "Resume the previous command to reconcile the pending hash first",
  );
  const hash: Hex = waiting?.hash ?? (await send());
  writeFileSync(pending, JSON.stringify({ label, hash }));
  const receipt = await p.waitForTransactionReceipt({
    hash,
    confirmations: 2,
    pollingInterval: 1000,
    timeout: 180000,
  });
  if (receipt.status !== "success") {
    writeFileSync(pending, "null");
    throw Error("Reverted " + hash);
  }
  const row: Receipt = {
    label,
    hash,
    block: String(receipt.blockNumber),
    blockHash: receipt.blockHash,
    gas: String(receipt.gasUsed),
    url: explorer + "/tx/" + hash,
    contract: receipt.contractAddress ?? undefined,
  };
  file.receipts.push(row);
  save();
  writeFileSync(pending, "null");
  console.log(label, row.url);
  return row;
}
const send = async (i: number, data: Hex, to?: Address) => {
  assert.equal(await p.getChainId(), 97);
  const gas = await p.estimateGas({ account: accounts[i], to, data });
  return wallets[i].sendTransaction({ to, data, gas: (gas * 12n) / 10n });
};
async function deploy(name: "Registry" | "Probe") {
  const { abi, bytecode } = JSON.parse(
    readFileSync("artifacts/contracts/" + name + ".sol/" + name + ".json", "utf8"),
  );
  const receipt = await tx(name, () =>
    send(0, encodeDeployData({ abi, bytecode, args: name === "Registry" ? [token] : [] })),
  );
  assert(receipt.contract && (await p.getCode({ address: receipt.contract })));
  return receipt.contract;
}
async function fundGas() {
  for (let i = 1; i < 5; i++) {
    const amount = parseEther("0.002");
    if (
      journal()?.label === "gas-" + i ||
      ((await p.getBalance({ address: accounts[i] })) < amount && !done("gas-" + i))
    ) {
      await tx("gas-" + i, () => wallets[0].sendTransaction({ to: accounts[i], value: amount }));
    }
  }
}
async function fixture() {
  await fundGas();
  // Identical public inventory for every wallet, unrelated to its confidential order.
  for (let i = 0; i < 5; i++) {
    const amount = 50000n * U;
    await tx("inventory-" + i, () =>
      send(
        i,
        encodeFunctionData({ abi: cashAbi, functionName: "mint", args: [accounts[i], amount] }),
        underlying,
      ),
    );
    await tx("allow-wrap-" + i, () =>
      send(
        i,
        encodeFunctionData({ abi: cashAbi, functionName: "approve", args: [token, amount] }),
        underlying,
      ),
    );
    await tx("wrap-" + i, () =>
      send(i, encodeFunctionData({ abi: cashAbi, functionName: "wrap", args: [accounts[i], amount] }), token),
    );
  }
}
async function decrypt(i: number, address: Address, h: Hex) {
  stage = "authorized read";
  const start = performance.now();
  const [answer] = await sdk[i].decrypt(address, [h]);
  console.log("Authorized read ms", Math.round(performance.now() - start));
  return answer;
}
async function denied(i: number, address: Address, h: Hex) {
  stage = "permission check";
  const permitted = await p.readContract({
    address: protocol.aclContractAddress,
    abi: parseAbi(["function persistAllowed(bytes32,address) view returns(bool)"]),
    functionName: "persistAllowed",
    args: [h, accounts[i]],
  });
  assert.equal(permitted, false, "Unexpected persistent role access");
  if (!(await sdk[i].sdk.permits.hasPermit([address]))) await sdk[i].sdk.permits.grantPermit([address]);
  let rejected = false;
  try {
    await sdk[i].decrypt(address, [h]);
  } catch (e) {
    rejected =
      (e as { code?: string })?.code === "NOT_ENTITLED" ||
      (/not.?allowed|not.?entitled|not.?authorized|permission denied|unauthorized.?user|access denied/i.test(
        String(e),
      ) &&
        !/timeout|network|fetch failed/i.test(String(e)));
  }
  assert(rejected, "No definitive cross-wallet denial. Inspect protocol response privately.");
  console.log("Other wallet denied");
}
async function probe(address: Address) {
  await tx("compare", async () => {
    const { browserInput } = await import("./browser-input.ts");
    const {
      handles: [a, b],
      proof,
      ms,
      browser,
    } = await browserInput(address, accounts[0]);
    console.log("Browser proof ms", ms, "Chromium", browser);
    const hash = await send(
      0,
      encodeFunctionData({ abi: Probe, functionName: "compare", args: [a, b, proof, proof] }),
      address,
    );
    return hash;
  });
  const h = await p.readContract({ address, abi: Probe, functionName: "minimum", args: [accounts[0]] });
  const start = performance.now();
  assert((await decrypt(0, address, h)) === 4n);
  const elapsedMs = Math.round(performance.now() - start);
  await denied(1, address, h);
  writeFileSync(
    "evidence/probe-live.json",
    JSON.stringify(
      {
        chainId: 97,
        address,
        hash: done("compare")?.hash,
        utc: new Date().toISOString(),
        method:
          "Chrome SDK inputs bound to the deployed probe, signed by the disposable buyer in Node. SDK user decryption with role-scoped permits.",
        elapsedMs,
        minimumChecked: true,
        otherWalletAcl: false,
        otherWalletDenied: true,
      },
      null,
      2,
    ) + "\n",
  );
}
async function runDeal(factory: Address, n: number) {
  const label = "case-" + n + "-",
    key = register[n];
  if (done(label + "finished")) return;
  const created = await tx(label + "register", async () => {
    const time = await now();
    return send(
      0,
      encodeFunctionData({
        abi: Registry,
        functionName: "create",
        args: [key, accounts[1], [accounts[2], accounts[3], accounts[4]], time + 420, time + 450],
      }),
      factory,
    );
  });
  const receipt = await p.getTransactionReceipt({ hash: created.hash });
  const address = parseEventLogs({ abi: Registry, eventName: "Created", logs: receipt.logs })[0].args.vault;
  const v = getContract({ address, abi: Vault, client: p });
  const t = await terms(p, factory, address);
  file.exampleVault ??= address;
  file.vaults[n] = address;
  file.dates[address] = { cutoff: t.cutoff, due: t.due };
  save();
  const call = (tag: string, i: number, method: "withdraw" | "close" | "settle") =>
    tx(label + tag, () => send(i, encodeFunctionData({ abi: Vault, functionName: method }), address));
  const secret = (tag: string, i: number, method: "propose" | "request" | "deposit", amount: bigint) =>
    tx(label + tag, async () => {
      const start = performance.now();
      const args = await sdk[i].encrypt(
        address,
        accounts[i],
        amount,
        method === "deposit" ? "euint64" : "euint32",
      );
      console.log("Encryption ms", Math.round(performance.now() - start));
      return send(i, encodeFunctionData({ abi: Vault, functionName: method, args }), address);
    });
  const deposit = async (i: number, amount: bigint, tag = String(i)) => {
    const approve = async (expiry: number) =>
      send(
        i,
        encodeFunctionData({ abi: cashAbi, functionName: "setOperator", args: [address, expiry] }),
        token,
      );
    await tx(label + "approve-" + tag, async () => approve((await now()) + 600));
    if (
      !done(label + "deposit-" + tag) &&
      !(await p.readContract({
        address: token,
        abi: cashAbi,
        functionName: "isOperator",
        args: [accounts[i], address],
      }))
    ) {
      await tx(label + "renew-" + tag + "-" + file.receipts.length, async () => approve((await now()) + 600));
    }
    await secret("deposit-" + tag, i, "deposit", amount * U);
    await tx(label + "revoke-" + tag, () => approve(0));
  };
  const read = async (i: number) => privateRead(p, await terms(p, factory, address), i, sdk[i]);
  await secret("propose", 0, "propose", 100n);
  const face = await v.read.supplierFace();
  assert.equal(await decrypt(1, address, face), 10000n * U);
  await tx(label + "confirm", () =>
    send(1, encodeFunctionData({ abi: Vault, functionName: "confirm", args: [face] }), address),
  );
  for (const i of [4, 3, 2]) {
    await deposit(i, 6000n);
    await secret("request-" + i, i, "request", [0n, 0n, 60n, 30n, n === 1 ? 10n : 20n][i]);
  }
  await call("close", 0, "close");
  const advance = await v.read.advance();
  assert.equal(await decrypt(1, address, advance), (n === 1 ? 9800n : 8820n) * U);
  await denied(4, address, advance);
  const costs = [0n, 0n, 5880n, 2940n, n === 1 ? 980n : 0n],
    claims = [0n, n === 1 ? 0n : 1000n, 6000n, 3000n, n === 1 ? 1000n : 0n];
  for (const i of [2, 3, 4]) {
    const s = await read(i);
    assert.equal(s.debit, costs[i] * U);
    assert.equal(s.claim, claims[i] * U);
    assert.equal(s.deposited, 6000n * U);
  }
  await call("advance", 1, "withdraw");
  await deposit(0, n === 2 ? 9900n : 10000n);
  const remaining = t.due - (await now());
  if (remaining > 0) {
    console.log("Waiting for chain maturity", remaining);
    await sleep((remaining + 2) * 1000);
  }
  if (n === 2) {
    await call("short", 0, "settle");
    if (!done(label + "deposit-topup")) {
      assert(!(await read(0)).paid);
      assert.equal((await read(0)).cash, 9900n * U);
    }
    await deposit(0, 100n, "topup");
  }
  await call("settle", 0, "settle");
  await call("repeat", 0, "settle");
  assert((await read(0)).paid);
  const archive = publicReader(process.env.ARCHIVE_RPC_URL || "https://bsc-testnet-rpc.publicnode.com");
  assert.equal(await archive.getChainId(), 97);
  for (let i = 1; i < 5; i++) {
    const s = await read(i);
    assert.equal(s.credited, claims[i] * U);
    const row = await call("withdraw-" + i, i, "withdraw");
    // Verify the same before and after snapshots on resume as on a fresh run.
    // A load-balanced RPC's latest block can trail a just-confirmed receipt.
    stage = "withdrawal readback " + i;
    const height = BigInt(row.block);
    assert.equal((await archive.getBlock({ blockNumber: height })).hash, row.blockHash);
    const snapshots = await Promise.all(
      [height - 1n, height].map(async (blockNumber) => {
        const statement = await archive.readContract({
          address,
          abi: Vault,
          functionName: "statements",
          args: [accounts[i]],
          blockNumber,
        });
        const wallet = await archive.readContract({
          address: token,
          abi: cashAbi,
          functionName: "confidentialBalanceOf",
          args: [accounts[i]],
          blockNumber,
        });
        return { cash: statement[1], wallet };
      }),
    );
    const [available, remaining] = await sdk[i].decrypt(
      address,
      snapshots.map((s) => s.cash),
    );
    const [before, after] = await sdk[i].decrypt(
      token,
      snapshots.map((s) => s.wallet),
    );
    assert(remaining === 0n && after === before + available, "Exact withdrawal did not reconcile");
    console.log("Verified withdrawal at block", row.block);
  }
  await call("finished", 0, "withdraw");
}
async function main() {
  assert(["deploy", "fixture", "e2e", "check-probe"].includes(mode));
  assert.equal(file.chainId, 97);
  await check();
  if (mode === "check-probe") {
    assert(file.probe && done("compare"), "Run the live comparison first");
    await probe(file.probe);
    return;
  }
  assert(
    (await p.getBalance({ address: accounts[0] })) > 0n,
    "No tBNB on disposable buyer. Nothing broadcast.",
  );
  if (mode === "deploy") {
    file.compiler = "solc 0.8.30, viaIR, Cancun, optimizer 200";
    file.token = token;
    file.vaults ??= [];
    file.dates ??= {};
    file.explorer = explorer;
    try {
      file.commit = execFileSync("git", ["rev-parse", "HEAD"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    } catch {
      file.commit = null;
    }
    file.factory ??= await deploy("Registry");
    save();
    file.probe ??= await deploy("Probe");
    save();
    return;
  }
  assert(file.factory && file.probe, "Run pnpm run deploy first");
  assert(
    same(await p.readContract({ address: file.factory, abi: Registry, functionName: "buyer" }), accounts[0]),
    "Buyer mismatch",
  );
  if (mode === "fixture") {
    await fixture();
    return;
  }
  assert(done("wrap-4"), "Run pnpm fixture first");
  if (!done("case-0-register") || !existsSync("evidence/probe-live.json")) await probe(file.probe);
  for (let i = 0; i < 3; i++) await runDeal(file.factory, i);
}
try {
  await main();
} catch (e) {
  console.error("Stopped at", stage);
  let reason: unknown = e;
  for (let i = 0; reason instanceof Error && i < 6; i++) {
    const tag = String((reason as { code?: unknown }).code ?? "");
    console.error(
      reason.name,
      /^[A-Z0-9_-]{1,50}$/.test(tag) ? tag : "",
      reason.stack
        ?.split("\n")
        .find((line) => /at .*network\.ts:\d+/.test(line))
        ?.match(/network\.ts:\d+/)?.[0] ?? "",
    );
    reason = reason.cause;
  }
  process.exitCode = 1;
} finally {
  for (const s of sdk) s.sdk.dispose();
}
// Release Node WASM workers once all writes, receipts and journal saves have finished.
process.exit(process.exitCode ?? 0);
