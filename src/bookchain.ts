import { type Address, type Hex, type PublicClient, zeroHash, parseEventLogs, getContract } from "viem";
import { Vault } from "./generated/Vault.ts";
import { Registry } from "./generated/Registry.ts";
import { token, same, cashAbi } from "./chain.ts";
import type { session } from "./crypto.ts";
export const names = {
  Proposed: "Face proposed",
  Opened: "Funding opened",
  Cancelled: "Cancelled",
  DepositSubmitted: "Deposit submitted",
  Requested: "Request submitted",
  BatchProcessed: "Batch processed",
  RepaymentSubmitted: "Repayment submitted",
  WithdrawalSubmitted: "Withdrawal submitted",
};
export async function terms(p: PublicClient, registry: Address, address: Address) {
  const reg = getContract({ address: registry, abi: Registry, client: p });
  if (
    (await p.getChainId()) !== 97 ||
    !(await reg.read.registered([address])) ||
    !same(await reg.read.asset(), token)
  )
    throw Error("Unrecognized payable");
  const v = getContract({ address, abi: Vault, client: p });
  const [people, phase, orders, cutoff, due, created, unit, asset, block] = await Promise.all([
    v.read.parties(),
    v.read.phase(),
    v.read.orders(),
    v.read.cutoff(),
    v.read.due(),
    v.read.createdAtBlock(),
    v.read.unit(),
    v.read.asset(),
    p.getBlock(),
  ]);
  if (unit !== 1000000n || !same(asset, token)) throw Error("Unsupported asset");
  const submitted = await Promise.all(people.map((a) => v.read.submitted([a])));
  return {
    address,
    people,
    phase,
    orders,
    cutoff,
    due,
    created,
    submitted,
    now: Number(block.timestamp),
    height: block.number,
  };
}
export type Terms = Awaited<ReturnType<typeof terms>>;
export async function activity(p: PublicClient, t: Terms) {
  const entries = [];
  for (let start = t.created; start <= t.height; start += 4000n) {
    const end = start + 3999n > t.height ? t.height : start + 3999n;
    const logs = await p.getLogs({ address: t.address, fromBlock: start, toBlock: end });
    for (const log of parseEventLogs({ abi: Vault, logs }))
      entries.push({
        title: names[log.eventName as keyof typeof names] ?? log.eventName,
        block: String(log.blockNumber),
        hash: log.transactionHash,
      });
  }
  return entries;
}
export type Entries = Awaited<ReturnType<typeof activity>>;
export type HistoryIndex = {
  vaults?: Address[];
  receipts?: { label: string; hash: Hex; blockHash: Hex; block: string }[];
};
// The bundled manifest is a list of pointers. Only a successful chain receipt
// can supply event titles and ordering. Never trust a label as an event.
export async function receiptHistory(p: PublicClient, t: Terms, index: HistoryIndex) {
  const id = index.vaults?.findIndex((a) => same(a, t.address)) ?? -1;
  if (id < 0) return;
  const rows = index.receipts?.filter((r) => r.label.startsWith("case-" + id + "-")) ?? [];
  if (!rows.some((r) => r.label === "case-" + id + "-finished")) return;
  const events: Entries = [];
  const hashes = new Set<Hex>();
  let height = 0n;
  for (let start = 0; start < rows.length; start += 5) {
    const group = rows.slice(start, start + 5);
    const receipts = await Promise.all(group.map((row) => p.getTransactionReceipt({ hash: row.hash })));
    for (const [i, r] of receipts.entries()) {
      const row = group[i];
      if (
        r.status !== "success" ||
        r.transactionHash !== row.hash ||
        r.blockHash !== row.blockHash ||
        r.blockNumber !== BigInt(row.block) ||
        r.blockNumber < height ||
        r.blockNumber < t.created ||
        r.blockNumber > t.height ||
        hashes.has(row.hash)
      )
        throw Error("Unconfirmed receipt");
      hashes.add(row.hash);
      height = r.blockNumber;
      if (!same(r.to ?? undefined, t.address)) continue;
      const logs = parseEventLogs({ abi: Vault, logs: r.logs.filter((l) => same(l.address, t.address)) });
      if (logs.length !== 1) throw Error("Unexpected receipt");
      events.push({ title: names[logs[0].eventName], block: row.block, hash: r.transactionHash });
    }
  }
  if (!events.length) throw Error("No confirmed activity");
  return { events, height };
}
export async function references(p: PublicClient, address: Address) {
  const v = getContract({ address, abi: Vault, client: p });
  const [buyer, supplier, total, payment, people] = await Promise.all([
    v.read.buyerFace(),
    v.read.supplierFace(),
    v.read.advance(),
    v.read.payment(),
    v.read.parties(),
  ]);
  const all = await Promise.all(people.map((a) => v.read.statements([a])));
  return [...new Set([buyer, supplier, total, payment, ...all.flat()].filter((h) => h !== zeroHash))];
}
export async function privateRead(
  p: PublicClient,
  t: Pick<Terms, "address" | "people" | "phase">,
  i: number,
  s: Pick<ReturnType<typeof session>, "decrypt">,
  blockNumber?: bigint,
) {
  if (i < 0 || i > 4) throw Error("Not entitled");
  const v = getContract({ address: t.address, abi: Vault, client: p });
  // Historical reconciliation must not mix original statements with later wallet activity.
  // The browser omits the block number for a current statement.
  const at = { blockNumber };
  const handles: Hex[] = [...(await v.read.statements([t.people[i]], at))];
  if (i === 0) handles.push(await v.read.buyerFace(at), zeroHash, await v.read.payment(at));
  if (i === 1)
    handles.push(await v.read.supplierFace(at), await v.read.advance(at), await v.read.payment(at));
  const active = [...new Set(handles.filter((h) => h !== zeroHash))];
  const results = active.length ? await s.decrypt(t.address, active) : [];
  const amounts = handles.map((h) => (h === zeroHash ? 0n : results[active.indexOf(h)]));
  const [deposited, cash, withdrawn, requested, quoted, debit, claim, credited, face, advance, paid] =
    amounts;
  let wallet: bigint | undefined;
  if (i !== 1) {
    const balance = await p.readContract({
      address: token,
      abi: cashAbi,
      functionName: "confidentialBalanceOf",
      args: [t.people[i]],
      blockNumber,
    });
    wallet = balance === zeroHash ? 0n : (await s.decrypt(token, [balance]))[0];
  }
  return {
    deposited,
    cash,
    withdrawn,
    requested,
    quoted,
    debit,
    claim,
    credited,
    face: t.phase === 0 ? undefined : face,
    advance,
    paid: i <= 1 ? paid === 1n : undefined,
    wallet,
  };
}
