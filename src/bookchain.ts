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
export async function privateRead(p: PublicClient, t: Terms, i: number, s: ReturnType<typeof session>) {
  if (i < 0 || i > 4) throw Error("Not entitled");
  const v = getContract({ address: t.address, abi: Vault, client: p });
  const handles: Hex[] = [...(await v.read.statements([t.people[i]]))];
  if (i === 0) handles.push(await v.read.buyerFace(), zeroHash, await v.read.payment());
  if (i === 1) handles.push(await v.read.supplierFace(), await v.read.advance(), await v.read.payment());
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
