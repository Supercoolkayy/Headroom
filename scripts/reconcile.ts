// Signed, read-only checks for the three published synthetic cases.
// No private result, permit, key or plaintext statement is written to the report.
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createWalletClient, http, parseAbi, zeroHash, type Address, type Hex } from "viem";
import { bscTestnet } from "viem/chains";
import { bscTestnet as protocol } from "@zama-fhe/sdk/chains";
import { node } from "@zama-fhe/sdk/node";
import { cashAbi, token, same, publicReader } from "../src/chain.ts";
import { privateRead, terms } from "../src/bookchain.ts";
import { Vault } from "../src/generated/Vault.ts";
import { session } from "../src/crypto.ts";
import { p, url } from "./preflight.ts";

const info = JSON.parse(readFileSync("public/deployment.json", "utf8"));
const unit = 1000000n;
let stage = "network";
const aclAbi = parseAbi(["function persistAllowed(bytes32,address) view returns(bool)"]);
const clock = () => new Date().toISOString();
async function verify() {
  assert(info.chainId === 97 && same(info.token, token) && (await p.getChainId()) === 97);
  assert(existsSync(".secrets/chain97.json"), "The original disposable accounts are required");
  const { roles } = await import("./identities.ts");
  const addresses = roles.map((r) => r.address);
  assert(info.vaults.length === 3 && addresses.length === 5);
  const cases = await Promise.all(
    (info.vaults as Address[]).map(async (address, n) => {
      assert(info.receipts.some((r: { label: string }) => r.label === "case-" + n + "-finished"));
      const v = await terms(p, info.factory, address);
      assert(v.phase === 3 && v.orders === 3 && v.people.every((a, i) => same(a, addresses[i])));
      return v;
    }),
  );
  // A later invoice can legitimately change the same five wallets. Select handles
  // from the canonical end of this fixture, and fail if archive state is unavailable.
  stage = "archive";
  const archive = publicReader(process.env.ARCHIVE_RPC_URL || "https://bsc-testnet-rpc.publicnode.com");
  assert((await archive.getChainId()) === 97);
  const at = async (label: string) => {
    const row = info.receipts.find((r: { label: string }) => r.label === label);
    assert(row);
    const blockNumber = BigInt(row.block);
    assert((await archive.getBlock({ blockNumber })).hash === row.blockHash);
    return blockNumber;
  };
  const finalBlock = await at(`case-${cases.length - 1}-finished`);
  const settles = await Promise.all(cases.map((_, i) => at("case-" + i + "-settle")));
  const short = await at("case-2-short");
  assert(short < settles[2] && settles.every((b) => b <= finalBlock));
  let aclChecks = 0;
  let operatorChecks = 0;
  for (const t of cases) {
    stage = "permissions";
    const meta = { address: t.address, abi: Vault, blockNumber: finalBlock };
    const entitlements = new Map<Hex, number[]>();
    const put = (h: Hex, ids: number[]) => {
      if (h === zeroHash) return;
      const previous = entitlements.get(h);
      if (previous) assert.deepEqual(previous, ids);
      entitlements.set(h, ids);
    };
    put(await archive.readContract({ ...meta, functionName: "buyerFace" }), [0]);
    put(await archive.readContract({ ...meta, functionName: "supplierFace" }), [1]);
    put(await archive.readContract({ ...meta, functionName: "advance" }), [1]);
    put(await archive.readContract({ ...meta, functionName: "payment" }), [0, 1]);
    for (const [i, owner] of addresses.entries()) {
      for (const h of await archive.readContract({ ...meta, functionName: "statements", args: [owner] }))
        put(h, [i]);
      assert(
        !(await archive.readContract({
          address: token,
          abi: cashAbi,
          functionName: "isOperator",
          args: [owner, t.address],
          blockNumber: finalBlock,
        })),
      );
      operatorChecks++;
    }
    const permissions = [...entitlements].flatMap(([handle, ids]) =>
      [...addresses, t.address].map((wallet, i) => ({
        handle,
        wallet,
        expected: i === 5 || ids.includes(i),
      })),
    );
    for (let start = 0; start < permissions.length; start += 20) {
      const group = permissions.slice(start, start + 20);
      const result = await archive.multicall({
        allowFailure: false,
        blockNumber: finalBlock,
        contracts: group.map(({ handle, wallet }) => ({
          address: protocol.aclContractAddress,
          abi: aclAbi,
          functionName: "persistAllowed" as const,
          args: [handle, wallet] as const,
        })),
      });
      assert(result.length === group.length && group.every((r, i) => r.expected === result[i]));
      aclChecks += result.length;
    }
    console.log("Permission matrix matched", t.address);
  }
  const finalBalances = [20000n, 79440n, 50360n, 50180n, 50020n];
  let custody = 0n;
  let statements = 0;
  let historicalCredits = 0;
  for (const [i, account] of roles.entries()) {
    stage = "wallet " + i;
    const wallet = createWalletClient({ account, chain: bscTestnet, transport: http(url) });
    const ctx = session(p, wallet, node({ timeout: 180000 }));
    try {
      const handle = await archive.readContract({
        address: token,
        abi: cashAbi,
        functionName: "confidentialBalanceOf",
        args: [account.address],
        blockNumber: finalBlock,
      });
      const [balance] = await ctx.decrypt(token, [handle]);
      assert(balance === finalBalances[i] * unit);
      custody += balance;
      for (const [n, t] of cases.entries()) {
        stage = "case " + n + " role " + i;
        const s = await privateRead(archive, t, i, ctx, finalBlock);
        const exact = n === 1;
        const claims = [0n, exact ? 0n : 1000n, 6000n, 3000n, exact ? 1000n : 0n];
        const withdrawn = [0n, exact ? 9800n : 9820n, 6120n, 6060n, exact ? 6020n : 6000n];
        const cost = [0n, 0n, 5880n, 2940n, exact ? 980n : 0n];
        const requests = [0n, 0n, 6000n, 3000n, exact ? 1000n : 2000n];
        assert(s.cash === 0n && s.deposited === [10000n, 0n, 6000n, 6000n, 6000n][i] * unit);
        assert(s.claim === claims[i] * unit && s.credited === s.claim && s.debit === cost[i] * unit);
        assert(s.withdrawn === withdrawn[i] * unit && s.requested === requests[i] * unit);
        if (i < 2) assert(s.face === 10000n * unit && s.paid === true);
        if (i === 1) assert(s.advance === (exact ? 9800n : 8820n) * unit);
        if (i >= 2) assert(s.quoted === (requests[i] * 98n * unit) / 100n);
        if (i > 0) {
          stage = "historical credit " + n + " role " + i;
          const points = n === 2 ? [short, settles[n]] : [settles[n]];
          const handles = await Promise.all(
            points.map(async (blockNumber) => {
              const st = await archive.readContract({
                address: t.address,
                abi: Vault,
                functionName: "statements",
                args: [account.address],
                blockNumber,
              });
              assert(st[7] !== zeroHash);
              return st[7];
            }),
          );
          const credits = await ctx.decrypt(t.address, handles);
          if (n === 2) assert(credits[0] === 0n);
          assert(credits.at(-1) === s.credited);
          historicalCredits += credits.length;
        }
        statements++;
      }
      console.log("Final statements and wallet reconciled", i);
    } finally {
      ctx.sdk.dispose();
    }
  }
  assert(custody === 250000n * unit && statements === 15 && historicalCredits === 16);
  assert(aclChecks === 630 && operatorChecks === 15);
  const report = {
    chainId: 97,
    utc: clock(),
    finalBlock: finalBlock.toString(),
    factory: info.factory,
    vaults: info.vaults,
    statements,
    aclChecks,
    operatorChecks,
    historicalCredits,
    noCreditOnShortfall: true,
    unchangedAfterRetry: true,
    tokenBalances: addresses.length,
    allVaultCashWithdrawn: true,
    conserved: true,
    method:
      "Role-scoped signed SDK reads checked against the synthetic model, on-chain persistent permissions and sponsor token balances. No decrypted values retained.",
  };
  writeFileSync("evidence/reconciliation.json", JSON.stringify(report, null, 2) + "\n");
  console.log("Reconciled", statements, "statements and", aclChecks, "permissions");
}
try {
  await verify();
} catch (e) {
  console.error(
    "Reconciliation stopped at",
    stage,
    e instanceof Error ? e.name : "error",
    e instanceof Error ? e.stack?.match(/reconcile\.ts:\d+/)?.[0] : "",
  );
  process.exitCode = 1;
}
process.exit(process.exitCode ?? 0);
