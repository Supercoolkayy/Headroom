import { test } from "node:test";
import assert from "node:assert/strict";
import { Book, example, randomCases, U, CAP } from "../src/model.ts";
test("reference, advance withdrawn, buyer short then full, idempotence and complete runoff", () => {
  const b = example();
  assert.deepEqual(b.claim, [0n, 1000n * U, 6000n * U, 3000n * U, 0n]);
  assert.deepEqual(b.cash, [0n, 8820n * U, 120n * U, 3060n * U, 6000n * U]);
  b.withdraw(1);
  b.deposit(0, 9900n * U);
  b.settle();
  assert.equal(b.paid, false);
  b.deposit(0, 100n * U);
  b.settle();
  b.settle();
  assert.equal(b.cash[1], 1000n * U);
  for (let i = 0; i < 5; i++) {
    b.withdraw(i);
    b.withdraw(i);
  }
  assert.equal(b.withdrawn[1], 9820n * U);
  assert.equal(b.balance(), 0n);
});
test("exact fit, one lot over, underfunded, missing, empty and zero", () => {
  assert.equal(example(10n).debit[4], 980n * U);
  assert.equal(example(11n).claim[4], 0n);
  const b = new Book(1n);
  b.open();
  b.deposit(2, 97n * U);
  b.order(2, 1n);
  assert.throws(() => b.deposit(2, U));
  assert.throws(() => b.order(2, 1n));
  assert.throws(() => b.withdraw(2));
  assert.throws(() => b.cancel());
  b.order(3, 0n);
  assert.throws(() => b.close());
  b.close(true);
  assert.equal(b.claim[1], 100n * U);
  const empty = new Book(0n);
  empty.open();
  empty.close(true);
  empty.settle();
  assert(!empty.paid);
});
test("capped cumulative deposits and recoverable partial movements", () => {
  const b = new Book(100n);
  b.open();
  b.deposit(2, CAP, 5n);
  b.deposit(2, CAP);
  assert.equal(b.cash[2], 5n);
  b.withdraw(2, 2n);
  b.cancel();
  b.withdraw(2);
  assert.equal(b.balance(), 0n);
});
test("600 seeded books preserve all five invariants after each move", () => {
  let count = 0;
  for (const { face, orders, funds } of randomCases(600)) {
    const b = new Book(face);
    b.open();
    for (const i of [4, 2, 3]) {
      b.deposit(i, funds[i - 2]);
      if (orders[i - 2] !== undefined) b.order(i, orders[i - 2] as bigint);
    }
    b.close(true);
    let left = b.face;
    for (let i = 2; i <= 4; i++) {
      const lots = orders[i - 2] ?? 0n;
      const filled = lots <= left && funds[i - 2] >= 98n * lots * U ? lots : 0n;
      assert.equal(b.claim[i], filled * 100n * U);
      left -= filled;
      b.withdraw(i);
    }
    b.withdraw(1);
    b.deposit(0, b.face * 100n * U + U);
    b.settle();
    b.settle();
    for (let i = 0; i <= 4; i++) b.withdraw(i);
    assert.equal(b.balance(), 0n);
    count++;
  }
  assert.equal(count, 600);
});
