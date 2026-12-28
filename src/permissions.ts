// Public testnet evidence only. Never request a signer or ask the relayer to decrypt.
import { bscTestnet as protocol } from "@zama-fhe/sdk/chains";
import { isAddress, isHash, parseAbi, zeroHash, type Address, type Hex } from "viem";
import historical from "../evidence/reconciliation.json" with { type: "json" };
import { publicReader, rpc, same, token } from "./chain.ts";
import { Vault } from "./generated/Vault.ts";
import { Registry } from "./generated/Registry.ts";

export const roleNames = ["Buyer", "Supplier", "Desk A", "Desk B", "Desk C", "Vault"] as const;
export const caseNames = ["Oversized request", "Exact fit", "Short payment"] as const;
export const records = historical;
export const acl = protocol.aclContractAddress;
const grants = parseAbi(["function persistAllowed(bytes32,address) view returns (bool)"]);
const entries = [
  "deposits",
  "cash",
  "withdrawals",
  "request",
  "quote",
  "purchase cost",
  "share",
  "repayment credit",
] as const;
const roleCount = roleNames.length;
const vaultIndex = roleCount - 1;
const expectedCount = 35;
export const totalChecks = expectedCount * roleCount * caseNames.length;

export class CheckError extends Error {}

export type PermissionField = { name: string; expected: boolean[]; statement?: [number, number] };
export type PermissionRow = PermissionField & { handle: Hex; actual: boolean[] };
export type VaultReport = { address: Address; actors: Address[]; rows: PermissionRow[] };
export type PublicReport = {
  block: bigint;
  hash: Hex;
  timestamp: bigint;
  vaults: VaultReport[];
  matched: number;
  provider: string;
};
export type Progress = { checked: number; retry: boolean };
type Observer = (progress: Progress) => void;
type Reader = ReturnType<typeof publicReader>;

// Each invoice has two encrypted copies of the face. The buyer and supplier have
// separate handles so each permission can be verified independently.
const field = (name: string, holders: number[], statement?: [number, number]): PermissionField => ({
  name,
  expected: roleNames.map((_, i) => holders.includes(i) || i === vaultIndex),
  statement,
});
export const policy: PermissionField[] = [
  field("Supplier advance", [1]),
  field("Repayment status", [0, 1]),
  field("Invoice · buyer copy", [0]),
  field("Invoice · supplier copy", [1]),
  ...roleNames.slice(0, 5).flatMap((role, i) =>
    entries.flatMap((entry, j) => {
      // The published buyer never places orders and the supplier makes no deposits.
      if ((i === 0 && j > 2) || (i === 1 && ![1, 2, 6, 7].includes(j))) return [];
      return [field(role + " " + entry, [i], [i, j])];
    }),
  ),
];
export const highlights = [
  policy[0],
  ...policy.filter((x) => x.statement?.[1] === 6 && x.statement[0] >= 2),
  ...policy.slice(1, 4),
];

export function bindReferences(core: readonly Hex[], statements: readonly (readonly Hex[])[]) {
  if (core.length !== 4 || statements.length !== 5 || statements.some((s) => s.length !== entries.length))
    throw new CheckError("The vault returned an incomplete statement.");
  const handles = policy.map(({ statement }, i) =>
    statement ? statements[statement[0]][statement[1]] : core[i],
  );
  const nonEmpty = [...core, ...statements.flat()].filter((x) => x !== zeroHash);
  if (
    nonEmpty.length !== expectedCount ||
    handles.length !== expectedCount ||
    new Set(handles).size !== expectedCount ||
    handles.some((x) => !isHash(x) || x === zeroHash)
  )
    throw new CheckError("The vault’s encrypted fields have changed since the reference run.");
  return policy.map((f, i) => ({ ...f, handle: handles[i] }));
}

export function attachResults(
  fields: ReturnType<typeof bindReferences>,
  bits: readonly boolean[],
): PermissionRow[] {
  if (bits.length !== fields.length * roleCount || bits.some((b) => typeof b !== "boolean"))
    throw new CheckError("The network returned an incomplete permission list.");
  return fields.map((f, i) => ({ ...f, actual: bits.slice(i * roleCount, (i + 1) * roleCount) }));
}
export function matches(rows: PermissionRow[]) {
  return rows.reduce((count, row) => count + row.actual.filter((v, i) => v === row.expected[i]).length, 0);
}

async function inspect(
  p: Reader,
  blockNumber: bigint,
  address: Address,
  index: number,
  signal: AbortSignal,
  progress: (n: number) => void,
): Promise<VaultReport> {
  if (!isAddress(records.factory)) throw new CheckError("The register address is invalid.");
  const at = { blockNumber, allowFailure: false as const, batchSize: 4096 };
  const vault = { address, abi: Vault };
  const reg = { address: records.factory, abi: Registry };
  const [registered, listed, asset, phase, people, advance, payment, buyer, supplier] = await p.multicall({
    ...at,
    contracts: [
      { ...reg, functionName: "registered", args: [address] },
      { ...reg, functionName: "vaults", args: [BigInt(index)] },
      { ...vault, functionName: "asset" },
      { ...vault, functionName: "phase" },
      { ...vault, functionName: "parties" },
      { ...vault, functionName: "advance" },
      { ...vault, functionName: "payment" },
      { ...vault, functionName: "buyerFace" },
      { ...vault, functionName: "supplierFace" },
    ],
  });
  if (!registered || !same(address, listed) || phase !== 3 || !same(asset, token))
    throw new CheckError("The published invoice does not match this testnet register.");
  const actors = [...people, address];
  if (new Set(actors.map((a) => a.toLowerCase())).size !== roleCount)
    throw new CheckError("The invoice roles are inconsistent.");
  signal.throwIfAborted();
  const statements = await p.multicall({
    ...at,
    contracts: people.map((owner) => ({
      ...vault,
      functionName: "statements" as const,
      args: [owner] as const,
    })),
  });
  const refs = bindReferences([advance, payment, buyer, supplier], statements);
  const checks = refs.flatMap((f) =>
    actors.map((who) => ({
      address: acl,
      abi: grants,
      functionName: "persistAllowed" as const,
      args: [f.handle, who] as const,
    })),
  );
  const bits: boolean[] = [];
  // Bounded requests avoid public gateway rate limits and leave room for cancellation.
  for (let start = 0; start < checks.length; start += 30) {
    signal.throwIfAborted();
    const group = checks.slice(start, start + 30);
    const result = await p.multicall({ ...at, contracts: group });
    if (result.length !== group.length) throw new CheckError("Some permissions could not be checked.");
    bits.push(...result);
    signal.throwIfAborted();
    progress(index * expectedCount * roleCount + bits.length);
  }
  return { address, actors, rows: attachResults(refs, bits) };
}

async function readOnce(
  endpoint: string,
  signal: AbortSignal,
  progress: (n: number) => void,
): Promise<PublicReport> {
  const p = publicReader(endpoint);
  const [chain, head] = await Promise.all([p.getChainId(), p.getBlock()]);
  if (
    chain !== 97 ||
    records.chainId !== 97 ||
    records.vaults.length !== caseNames.length ||
    records.aclChecks !== totalChecks
  )
    throw new CheckError("The network or reference set differs from the published BNB testnet run.");
  const block = head.number;
  const vaults: VaultReport[] = [];
  for (const [index, address] of records.vaults.entries()) {
    signal.throwIfAborted();
    if (!isAddress(address)) throw new CheckError("The reference vault address is invalid.");
    vaults.push(await inspect(p, block, address, index, signal, progress));
  }
  signal.throwIfAborted();
  const final = await p.getBlock({ blockNumber: block });
  if (final.hash !== head.hash) throw new Error("Block changed");
  return {
    block,
    hash: head.hash,
    timestamp: head.timestamp,
    vaults,
    matched: matches(vaults.flatMap((v) => v.rows)),
    provider: new URL(endpoint).hostname,
  };
}

// A retry starts at a fresh block and discards all partial observations. Never
// replace a genuine mismatch with historical data or another node's answer.
export async function verifyPermissions(signal: AbortSignal, observer?: Observer): Promise<PublicReport> {
  signal.throwIfAborted();
  try {
    return await readOnce("https://bsc-testnet.bnbchain.org", signal, (checked) =>
      observer?.({ checked, retry: false }),
    );
  } catch (err) {
    signal.throwIfAborted();
    if (err instanceof CheckError) throw err;
    observer?.({ checked: 0, retry: true });
    return readOnce(rpc, signal, (checked) => observer?.({ checked, retry: true }));
  }
}
