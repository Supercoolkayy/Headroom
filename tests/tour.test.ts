import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceWith, paymentAt, payroll } from "../src/tour.ts";
import { U } from "../src/model.ts";
test("second desk covers payroll with exactly 60 extra cost", () => {
  const once = advanceWith(false),
    twice = advanceWith(true);
  assert.deepEqual(once, { advance: 5880n * U, fee: 120n * U, gap: -2120n * U, retained: 4000n * U });
  assert.equal(twice.advance - once.advance, 2940n * U);
  assert.equal(twice.fee - once.fee, 60n * U);
  assert.equal(twice.gap, 820n * U);
  assert.equal(twice.advance, twice.gap + payroll);
  assert.equal(twice.advance + twice.retained + twice.fee, 10000n * U);
});
test("judge repayment walkthrough keeps a short deposit intact and credit stable on retries", () => {
  const empty = paymentAt(0),
    funded = paymentAt(1),
    paid = paymentAt(2),
    retry = paymentAt(3);
  assert.equal(empty.cash[0], 9900n * U);
  assert.equal(empty.withdrawn[1], 8820n * U);
  assert.equal(funded.cash[0], 10000n * U);
  assert.deepEqual(empty.credited, [0n, 0n, 0n, 0n, 0n]);
  assert.deepEqual(funded.credited, empty.credited);
  assert.deepEqual(paid.credited, [0n, 1000n * U, 6000n * U, 3000n * U, 0n]);
  assert.equal(retry.attempts, 3);
  assert.deepEqual(paid.cash, retry.cash);
  assert.deepEqual(paid.credited, retry.credited);
});
