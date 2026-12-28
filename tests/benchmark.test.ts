import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Book, U } from "../src/model.ts";

test("the second purchase covers the illustrative payroll and unused cash is available after close", () => {
  const finance = (includeSecond: boolean) => {
    const b = new Book(100n);
    b.open();
    for (const i of [2, 3, 4]) {
      b.deposit(i, 6000n * U);
      b.order(i, [0n, 0n, 60n, includeSecond ? 30n : 0n, includeSecond ? 20n : 0n][i]);
      assert.throws(() => b.withdraw(i));
    }
    b.close();
    return b;
  };
  const a = finance(false);
  const ab = finance(true);
  const payroll = 8000n * U;
  assert.equal(payroll - a.cash[1], 2120n * U);
  assert.equal(ab.cash[1] - payroll, 820n * U);
  assert.equal(ab.cash[1] - a.cash[1], 2940n * U);
  assert.equal(a.claim[1] + a.cash[1] - ab.claim[1] - ab.cash[1], 60n * U);
  assert.deepEqual(ab.cash.slice(2), [120n * U, 3060n * U, 6000n * U]);
  for (const i of [2, 3, 4]) ab.withdraw(i);
  assert.equal(ab.balance(), 8820n * U);
  assert.equal(ab.paid, false);
});

// Recompute the recorded costs offline. No deployment, RPC, keys or signatures.
test("independent receipt totals reconcile to setup and each of the three test vaults", () => {
  const { receipts, totalGasUsed, totalFeeWei } = JSON.parse(readFileSync("evidence/readback.json", "utf8"));
  const totals = Array.from({ length: 4 }, () => ({ count: 0, gas: 0n, fee: 0n, closes: 0 }));
  const seen = new Set<string>();
  for (const row of receipts) {
    assert(!seen.has(row.hash));
    seen.add(row.hash);
    const match = /^case-(\d+)-/.exec(row.label);
    const group = totals[match ? 1 + Number(match[1]) : 0];
    assert(group);
    group.count++;
    group.gas += BigInt(row.gas);
    group.fee += BigInt(row.feeWei);
    if (row.label.endsWith("-close")) group.closes++;
  }
  assert.deepEqual(
    totals.map((t) => t.closes),
    [0, 1, 1, 1],
  );
  assert.equal(
    totals.reduce((s, t) => s + t.gas, 0n),
    BigInt(totalGasUsed),
  );
  assert.equal(
    totals.reduce((s, t) => s + t.fee, 0n),
    BigInt(totalFeeWei),
  );
  for (const [i, t] of totals.entries()) {
    console.log(
      ["Setup and probe", "Reference", "Exact fit", "Shortfall"][i],
      t.count,
      "receipts",
      String(t.gas),
      "gas",
      String(t.fee),
      "wei",
    );
  }
});
