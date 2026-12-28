// Only the original five public BSC testnet deployments are in scope.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import solc from "solc";
import {
  createPublicClient,
  decodeFunctionData,
  encodeDeployData,
  getAddress,
  getContractAddress,
  http,
  keccak256,
  padHex,
  toHex,
} from "viem";

const options = process.argv.slice(2);
assert(
  options.every((s) => s === "--sourcify" || s.startsWith("--out=")),
  "Unexpected option",
);
const directory = options.find((s) => s.startsWith("--out="))?.slice(6);
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const { chainId, factory, probe, token, vaults, receipts, dates } = read("public/deployment.json");
assert.equal(chainId, 97);
assert.deepEqual(
  [factory, probe, ...vaults],
  [
    "0xe2857c8e79a89649b3892068aff1198b5197ff98",
    "0xbe5c4eb2f3ca8bf8570237827093ca53084c1215",
    "0x9B3aa8a3324860F97334844c5278C0426A3f6347",
    "0x518D74B742a9850C60dE7a0335422a91E1834525",
    "0x5f0284f03daAa5204C400A9c55Ab2BadEE7241c1",
  ],
);
const rpc = createPublicClient({ transport: http("https://bsc-testnet.bnbchain.org") });
const compilerVersion = "0.8.30+commit.73712a01";
assert.equal(solc.version().split(".Emscripten")[0], compilerVersion);

// Pin both complete standard inputs, including dependency contents, paths and settings.
// Never send a project-wide Hardhat build, local tests or extra files to an explorer.
const builds = new Map();
function compile(name, expected) {
  const artifact = read(`artifacts/contracts/${name}.sol/${name}.json`);
  const { input } = read(`artifacts/build-info/${artifact.buildInfoId}.json`);
  const json = JSON.stringify(input);
  assert.equal(
    createHash("sha256").update(json).digest("hex"),
    expected,
    "Input differs from deployed release. Run pnpm compile in the release checkout.",
  );
  for (const [path, source] of Object.entries(input.sources)) {
    if (path.startsWith("project/")) assert.equal(readFileSync(path.slice(8), "utf8"), source.content);
  }
  const output = JSON.parse(solc.compile(json));
  assert(!output.errors?.some((e) => e.severity === "error"), "Solidity compilation failed");
  builds.set(name, { input, output });
}
compile("Registry", "550d84946e78f0b88d2f8e686fc7d74314922ab164386232f882efb96418e254");
compile("Probe", "3975c6bf43acd06774629582d167e3159d12722461dde20ab8722ac15b57a040");
assert.equal(await rpc.getChainId(), 97);

const entries = [];
let buyer;
for (const [index, address] of [factory, probe, ...vaults].entries()) {
  const name = ["Registry", "Probe"][index] ?? "Vault";
  const build = name === "Vault" ? "Registry" : name;
  const { output } = builds.get(build);
  const path = `project/contracts/${name}.sol`;
  const { abi, evm } = output.contracts[path][name];
  const label = name === "Vault" ? `case-${index - 2}-register` : name;
  const row = receipts.find((r) => r.label === label);
  const [tx, receipt, code] = await Promise.all([
    rpc.getTransaction({ hash: row.hash }),
    rpc.getTransactionReceipt({ hash: row.hash }),
    rpc.getCode({ address }),
  ]);
  assert(tx.hash === row.hash && receipt.transactionHash === row.hash && receipt.status === "success");
  assert(tx.blockHash === row.blockHash && receipt.blockHash === row.blockHash);
  assert.equal(String(tx.blockNumber), row.block);
  if (name === "Registry") buyer = tx.from;
  const values = { buyer, asset: token };
  let args = name === "Registry" ? [token] : [];
  if (name === "Vault") {
    assert(tx.from === buyer && getAddress(tx.to) === getAddress(factory));
    const registry = output.contracts["project/contracts/Registry.sol"].Registry;
    const call = decodeFunctionData({ abi: registry.abi, data: tx.input });
    assert.equal(call.functionName, "create");
    const [, supplier, desks, cutoff, due] = call.args;
    assert.equal(cutoff, dates[address].cutoff);
    assert.equal(due, dates[address].due);
    assert.equal(getContractAddress({ from: factory, nonce: BigInt(index - 1) }), address);
    args = [token, [buyer, supplier, ...desks], cutoff, due];
    Object.assign(values, { unit: 1000000, cutoff, due, createdAtBlock: tx.blockNumber });
    assert(registry.evm.deployedBytecode.object.includes(evm.bytecode.object));
  } else {
    assert(tx.to === null && getAddress(receipt.contractAddress) === getAddress(address));
  }
  const bytecode = `0x${evm.bytecode.object}`;
  const creation = encodeDeployData({ abi, bytecode, args });
  if (name !== "Vault") assert(tx.input === creation, `Creation input mismatch for ${name}`);
  const contract = output.sources[path].ast.nodes.find((n) => n.name === name);
  let runtime = evm.deployedBytecode.object;
  for (const [id, offsets] of Object.entries(evm.deployedBytecode.immutableReferences)) {
    const field = contract.nodes.find((n) => String(n.id) === id).name;
    const value = values[field];
    assert(value !== undefined, `Missing immutable ${field}`);
    for (const { start, length } of offsets) {
      const word = padHex(typeof value === "string" ? value : toHex(value), { size: length });
      runtime = runtime.slice(0, start * 2) + word.slice(2) + runtime.slice((start + length) * 2);
    }
  }
  assert(code === `0x${runtime.toLowerCase()}`, `Runtime mismatch at ${address}`);
  entries.push({
    address,
    contractIdentifier: `${path}:${name}`,
    standardInput: `${build}.standard.json`,
    creationTransactionHash: row.hash,
    constructorArguments: creation.slice(bytecode.length),
    runtimeKeccak256: keccak256(code),
    sourcify: `https://repo.sourcify.dev/97/${address}`,
    bscScan: `https://testnet.bscscan.com/address/${address}#code`,
  });
  console.log(name, address, "runtime matches", keccak256(code));
}

if (directory) {
  mkdirSync(directory, { recursive: true });
  for (const [build, { input }] of builds) {
    writeFileSync(join(directory, `${build}.standard.json`), JSON.stringify(input));
  }
  writeFileSync(
    join(directory, "contracts.json"),
    `${JSON.stringify({ chainId, compilerVersion, entries }, null, 2)}\n`,
  );
}

const api = "https://sourcify.dev/server/v2";
async function lookup(entry) {
  const response = await fetch(`${api}/contract/97/${entry.address}`, { signal: AbortSignal.timeout(25000) });
  assert(response.ok || response.status === 404, `Lookup returned HTTP ${response.status}`);
  const result = await response.json();
  assert(result.chainId === "97" && getAddress(result.address) === getAddress(entry.address));
  return result;
}

async function verify(entry) {
  const { address, contractIdentifier, creationTransactionHash, standardInput } = entry;
  if ((await lookup(entry)).match !== "exact_match") {
    const stdJsonInput = builds.get(standardInput.split(".")[0]).input;
    const response = await fetch(`${api}/verify/97/${address}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      redirect: "error",
      body: JSON.stringify({ stdJsonInput, compilerVersion, contractIdentifier, creationTransactionHash }),
      signal: AbortSignal.timeout(60000),
    });
    const ticket = await response.json();
    assert(response.ok && ticket.verificationId, ticket.message ?? `HTTP ${response.status}`);
    console.log(address, "Sourcify job", ticket.verificationId);
    for (let i = 0; i < 30; i++) {
      await delay(3000);
      const job = await fetch(`${api}/verify/${encodeURIComponent(ticket.verificationId)}`, {
        signal: AbortSignal.timeout(25000),
      });
      assert(job.ok, `Job lookup returned HTTP ${job.status}`);
      const status = await job.json();
      if (status.isJobCompleted) {
        assert(!status.error, status.error?.message ?? JSON.stringify(status.error));
        break;
      }
    }
  }
  const result = await lookup(entry);
  console.log(entry.sourcify, result);
  assert(
    result.runtimeMatch === "exact_match" && result.creationMatch === "exact_match",
    "Sourcify has not confirmed both exact matches",
  );
}
if (options.includes("--sourcify")) {
  for (const entry of entries) {
    try {
      await verify(entry);
    } catch (error) {
      console.error(entry.address, error.message);
      process.exitCode = 1;
    }
  }
}
