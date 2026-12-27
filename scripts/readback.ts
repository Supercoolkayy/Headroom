import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import {
  type Address,
  type Hex,
  BaseError,
  ContractFunctionRevertedError,
  decodeFunctionData,
  encodeDeployData,
  getContract,
  getContractAddress,
  isAddress,
  isHash,
  keccak256,
  padHex,
  parseEventLogs,
  toHex,
} from "viem";
import { publicReader, explorer, same, token, underlying, cashAbi } from "../src/chain.ts";
import { terms, names, references, type Entries } from "../src/bookchain.ts";
import { Registry } from "../src/generated/Registry.ts";
import { Vault } from "../src/generated/Vault.ts";
import { Probe } from "../src/generated/Probe.ts";

type Row = {
  label: string;
  hash: Hex;
  block: string;
  blockHash: Hex;
  gas: string;
  url: string;
  contract?: Address;
};
type Deployment = {
  chainId: number;
  factory: Address;
  probe: Address;
  token: Address;
  exampleVault: Address;
  vaults: Address[];
  dates: Record<string, { cutoff: number; due: number }>;
  receipts: Row[];
};
const p = publicReader(process.env.READBACK_RPC_URL || "https://bsc-testnet.bnbchain.org");

function artifact(name: "Registry" | "Vault" | "Probe") {
  const path = `artifacts/contracts/${name}.sol/${name}.json`;
  const a = JSON.parse(readFileSync(path, "utf8"));
  // solc identifies immutable slots by AST id, which can change between builds.
  const { output } = JSON.parse(readFileSync(`artifacts/build-info/${a.buildInfoId}.output.json`, "utf8"));
  const slots: { name: string; start: number; length: number }[] = [];
  for (const decl of output.sources[a.inputSourceName].ast.nodes) {
    if (decl.name !== name || decl.nodeType !== "ContractDefinition") continue;
    for (const member of decl.nodes) {
      for (const slot of a.immutableReferences[member.id] ?? []) slots.push({ name: member.name, ...slot });
    }
  }
  assert(slots.length === Object.values(a.immutableReferences).flat().length);
  return {
    creation:
      name === "Registry"
        ? encodeDeployData({ abi: a.abi, bytecode: a.bytecode, args: [token] })
        : (a.bytecode as Hex),
    async runtime(address: Address, values: Record<string, Address | bigint | number>) {
      let expected: string = a.deployedBytecode;
      for (const { name, start, length } of slots) {
        const value = values[name];
        assert(value !== undefined);
        const word = padHex(typeof value === "string" ? value : toHex(value), { size: length });
        expected =
          expected.slice(0, 2 + start * 2) + word.slice(2) + expected.slice(2 + (start + length) * 2);
      }
      const code = await p.getCode({ address });
      assert(code && code !== "0x" && code === expected.toLowerCase(), `Runtime mismatch at ${address}`);
      return keccak256(code);
    },
  };
}

async function inspect(row: Row) {
  const [r, tx] = await Promise.all([
    p.getTransactionReceipt({ hash: row.hash }),
    p.getTransaction({ hash: row.hash }),
  ]);
  assert(r.status === "success" && r.transactionHash === row.hash && tx.hash === row.hash);
  assert(r.blockHash === row.blockHash && tx.blockHash === r.blockHash);
  assert(String(r.blockNumber) === row.block && tx.blockNumber === r.blockNumber);
  assert(same(r.from, tx.from) && String(r.gasUsed) === row.gas);
  assert(tx.to ? same(r.to ?? undefined, tx.to) : r.to === null);
  assert(row.url === explorer + "/tx/" + row.hash);
  if (r.contractAddress) assert(same(row.contract, r.contractAddress));
  else assert(!row.contract);
  const fee = r.gasUsed * r.effectiveGasPrice;
  return {
    r,
    tx,
    fee,
    summary: {
      label: row.label,
      hash: r.transactionHash,
      block: row.block,
      blockHash: r.blockHash,
      url: row.url,
      gas: row.gas,
      feeWei: String(fee),
    },
  };
}

let stage = "deployment";
const partial = process.argv.includes("--completed");
async function main() {
  const info: Deployment = JSON.parse(readFileSync("public/deployment.json", "utf8"));
  if (partial) {
    const completed = info.vaults.filter((_, i) =>
      info.receipts.some((r) => r.label === "case-" + i + "-finished"),
    );
    assert(completed.length > 0);
    const stop = info.receipts.findIndex((r) => r.label === "case-" + (completed.length - 1) + "-finished");
    info.receipts = info.receipts.slice(0, stop + 1);
    info.vaults = completed;
  }
  const { factory, probe, exampleVault, vaults } = info;
  assert(info.chainId === 97 && (await p.getChainId()) === 97 && same(info.token, token));
  assert([factory, probe, ...vaults].every((a) => isAddress(a)));
  assert(same(exampleVault, vaults[0]) && new Set(vaults.map((a) => a.toLowerCase())).size === vaults.length);
  assert(info.receipts.every((r) => isHash(r.hash) && isHash(r.blockHash)));
  assert(new Set(info.receipts.map((r) => r.hash.toLowerCase())).size === info.receipts.length);
  const registry = getContract({ address: factory, abi: Registry, client: p });
  const buyer = await registry.read.buyer();
  const [reg, probeArtifact, vaultArtifact] = [artifact("Registry"), artifact("Probe"), artifact("Vault")];
  const registryRuntime = await reg.runtime(factory, { buyer, asset: token });
  const probeRuntime = await probeArtifact.runtime(probe, {});
  const first = await terms(p, factory, exampleVault);
  const people = first.people;
  assert(same(people[0], buyer) && new Set(people).size === 5);

  // Bound concurrent calls. Derive events from the verified receipts, never an
  // expanding getLogs scan from the creation block to the current chain tip.
  const verified: Awaited<ReturnType<typeof inspect>>[] = [];
  for (let i = 0; i < info.receipts.length; i += 4) {
    stage = `receipt group starting at ${i}`;
    verified.push(...(await Promise.all(info.receipts.slice(i, i + 4).map(inspect))));
  }
  let cursor = 0;
  const next = () => verified[cursor]?.summary.label;
  function take(label: string, role: number, target: Address | null) {
    stage = `step ${label}`;
    const item = verified[cursor++];
    assert(item?.summary.label === label, `Expected ${label}`);
    assert(same(item.tx.from, people[role]));
    assert(target ? same(target, item.tx.to ?? undefined) : item.tx.to === null);
    if (cursor > 1) {
      const prev = verified[cursor - 2].r;
      assert(
        prev.blockNumber < item.r.blockNumber ||
          (prev.blockNumber === item.r.blockNumber && prev.transactionIndex < item.r.transactionIndex),
      );
    }
    return item;
  }
  function deployment(label: string, address: Address, creation: Hex) {
    const { r, tx } = take(label, 0, null);
    assert(same(address, r.contractAddress ?? undefined));
    assert(same(address, getContractAddress({ from: buyer, nonce: BigInt(tx.nonce) })));
    assert(tx.input.toLowerCase() === creation.toLowerCase());
  }
  deployment("Registry", factory, reg.creation);
  deployment("Probe", probe, probeArtifact.creation);
  for (let i = 1; i < 5; i++) {
    if (next() === `gas-${i}`) {
      const { tx } = take(`gas-${i}`, 0, people[i]);
      assert(tx.input === "0x" && tx.value > 0n);
    }
  }
  for (const [i, account] of people.entries()) {
    const cash = (label: string, contract: Address) =>
      decodeFunctionData({ abi: cashAbi, data: take(label + "-" + i, i, contract).tx.input });
    const mint = cash("inventory", underlying);
    const approve = cash("allow-wrap", underlying);
    const wrap = cash("wrap", token);
    assert(mint.functionName === "mint" && same(mint.args[0], account));
    assert(approve.functionName === "approve" && same(approve.args[0], token));
    assert(wrap.functionName === "wrap" && same(wrap.args[0], account));
    assert(mint.args[1] === approve.args[1] && mint.args[1] === wrap.args[1]);
  }
  assert(
    decodeFunctionData({ abi: Probe, data: take("compare", 0, probe).tx.input }).functionName === "compare",
  );
  const records = [];
  for (const [index, address] of vaults.entries()) {
    const prefix = `case-${index}-`;
    const { r, tx } = take(prefix + "register", 0, factory);
    const t = index === 0 ? first : await terms(p, factory, address);
    assert(t.created === r.blockNumber && same(await registry.read.vaults([BigInt(index)]), address));
    assert(t.cutoff === info.dates[address].cutoff && t.due === info.dates[address].due);
    assert(t.people.every((account, i) => same(people[i], account)));
    const create = decodeFunctionData({ abi: Registry, data: tx.input });
    assert(create.functionName === "create" && same(create.args[1], people[1]));
    assert(create.args[2].every((account, i) => same(people[i + 2], account)));
    assert(create.args[3] === t.cutoff && create.args[4] === t.due);
    const created = parseEventLogs({
      abi: Registry,
      eventName: "Created",
      logs: r.logs.filter((l) => same(l.address, factory)),
    });
    assert(created.length === 1 && same(created[0].args.vault, address));
    assert(same(await registry.read.payableAt([created[0].args.payableId]), address));
    // Same registered invoice, changed supplier, desk order and deadlines.
    // This is an eth_call. A generic revert or an RPC failure is not proof.
    stage = "duplicate key simulation " + index;
    let duplicateRejected = false;
    try {
      await p.simulateContract({
        address: factory,
        abi: Registry,
        functionName: "create",
        account: buyer,
        args: [create.args[0], people[2], [people[1], people[3], people[4]], t.now + 420, t.now + 450],
      });
    } catch (e) {
      const reason =
        e instanceof BaseError ? e.walk((err) => err instanceof ContractFunctionRevertedError) : undefined;
      duplicateRejected =
        reason instanceof ContractFunctionRevertedError && reason.data?.errorName === "Duplicate";
    }
    assert(duplicateRejected);
    stage = "vault code " + index;
    const runtimeHash = await vaultArtifact.runtime(address, {
      asset: token,
      unit: 1000000n,
      cutoff: t.cutoff,
      due: t.due,
      createdAtBlock: t.created,
    });
    const events: Entries = [];
    function action(label: string, role: number, method: string, event: keyof typeof names) {
      const { r, tx } = take(prefix + label, role, address);
      assert(decodeFunctionData({ abi: Vault, data: tx.input }).functionName === method);
      const logs = parseEventLogs({ abi: Vault, logs: r.logs.filter((l) => same(l.address, address)) });
      assert(logs.length === 1 && logs[0].eventName === event);
      const args = logs[0].args;
      if (args && "account" in args) assert(same(args.account, tx.from));
      if (args && "desk" in args) assert(same(args.desk, tx.from));
      events.push({ title: names[event], block: String(r.blockNumber), hash: r.transactionHash });
    }
    function deposit(role: number, tag = String(role)) {
      function operator(label: string, revoke: boolean) {
        const input = take(prefix + label, role, token).tx.input;
        const call = decodeFunctionData({ abi: cashAbi, data: input });
        assert(call.functionName === "setOperator" && same(call.args[0], address));
        assert((call.args[1] === 0) === revoke);
      }
      operator("approve-" + tag, false);
      while (next() === prefix + "renew-" + tag + "-" + cursor)
        operator("renew-" + tag + "-" + cursor, false);
      action("deposit-" + tag, role, "deposit", "DepositSubmitted");
      operator("revoke-" + tag, true);
    }
    action("propose", 0, "propose", "Proposed");
    action("confirm", 1, "confirm", "Opened");
    for (const i of [4, 3, 2]) {
      deposit(i);
      action("request-" + i, i, "request", "Requested");
    }
    action("close", 0, "close", "BatchProcessed");
    action("advance", 1, "withdraw", "WithdrawalSubmitted");
    deposit(0);
    if (index === 2) {
      action("short", 0, "settle", "RepaymentSubmitted");
      deposit(0, "topup");
    }
    action("settle", 0, "settle", "RepaymentSubmitted");
    action("repeat", 0, "settle", "RepaymentSubmitted");
    for (let i = 1; i < 5; i++) action("withdraw-" + i, i, "withdraw", "WithdrawalSubmitted");
    action("finished", 0, "withdraw", "WithdrawalSubmitted");
    assert(t.phase === 3 && t.orders === 3 && t.submitted.slice(2).every(Boolean));
    const handles = await references(p, address);
    assert(handles.length > 0);
    records.push({
      address,
      runtimeHash,
      duplicateRejected,
      created: String(t.created),
      cutoff: t.cutoff,
      due: t.due,
      events,
      handles,
    });
  }
  stage = "final consistency";
  assert(cursor === verified.length);
  const receipts = verified.map((x) => x.summary);
  const result = {
    chainId: 97,
    readAt: String(await p.getBlockNumber()),
    receipts,
    events: records[0].events,
    handles: records[0].handles,
    scope:
      "Verified manifest transactions and their public events. Private outcomes require separate authorized reads.",
    factory,
    probe,
    registryRuntime,
    probeRuntime,
    vaults: records,
    totalGasUsed: String(verified.reduce((s, x) => s + x.r.gasUsed, 0n)),
    totalFeeWei: String(verified.reduce((s, x) => s + x.fee, 0n)),
  };
  const output = partial ? "cache/completed-readback.json" : "evidence/readback.json";
  writeFileSync(output + ".tmp", JSON.stringify(result, null, 2) + "\n");
  renameSync(output + ".tmp", output);
  console.log(
    "Confirmed receipts",
    receipts.length,
    "vaults",
    records.length,
    "events",
    records.flatMap((v) => v.events).length,
    "gas",
    result.totalGasUsed,
    "fees (wei)",
    result.totalFeeWei,
  );
}
try {
  await main();
} catch (e) {
  // RPC exceptions can include full calldata. Only report the trusted check name.
  console.error(
    "Readback failed at",
    stage,
    e instanceof Error ? e.name : "error",
    e instanceof Error ? e.stack?.match(/readback\.ts:\d+/)?.[0] : "",
  );
  process.exitCode = 1;
}
