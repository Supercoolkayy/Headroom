import { test } from "node:test";
import assert from "node:assert/strict";
import { toHex, zeroHash } from "viem";
import {
  policy,
  roleNames,
  bindReferences,
  attachResults,
  matches,
  highlights,
  totalChecks,
  verifyPermissions,
} from "../src/permissions.ts";
function fixture() {
  const handles = Array.from({ length: 35 }, (_, n) => toHex(n + 1, { size: 32 }));
  const slots = Array.from({ length: 5 }, () => Array.from({ length: 8 }, () => zeroHash as `0x${string}`));
  for (const [i, f] of policy.entries()) if (f.statement) slots[f.statement[0]][f.statement[1]] = handles[i];
  return { core: handles.slice(0, 4), slots };
}
test("Permission checklist covers distinct role fields, private debtor copies and joint repayment status", () => {
  const { core, slots } = fixture();
  const fields = bindReferences(core, slots);
  assert.equal(fields.length, 35);
  assert.equal(totalChecks, 630);
  assert.equal(highlights.length, 7);
  const grantees = (i: number) => roleNames.filter((_, r) => fields[i].expected[r]);
  assert.deepEqual(grantees(0), ["Supplier", "Vault"]);
  assert.deepEqual(grantees(1), ["Buyer", "Supplier", "Vault"]);
  assert.deepEqual(grantees(2), ["Buyer", "Vault"]);
  assert.deepEqual(grantees(3), ["Supplier", "Vault"]);
  for (let i = 4; i < 35; i++) {
    const statement = fields[i].statement;
    assert.ok(statement);
    assert.deepEqual(grantees(i), [roleNames[statement[0]], "Vault"]);
  }
});
test("Incomplete or duplicated fields fail closed and wrong grants remain visible", () => {
  const { core, slots } = fixture();
  const fields = bindReferences(core, slots);
  const flags = fields.flatMap((f) => f.expected);
  assert.equal(matches(attachResults(fields, flags)), 210);
  assert.throws(() => attachResults(fields, flags.slice(1)));
  for (const bit of [1, 4]) flags[bit] = !flags[bit];
  const report = attachResults(fields, flags);
  assert.equal(matches(report), 208);
  assert.deepEqual(report[0].actual, [false, false, false, false, true, true]);
  assert.throws(() => bindReferences([zeroHash, ...core.slice(1)], slots));
  assert.throws(() => bindReferences([core[1], ...core.slice(1)], slots));
  assert.throws(() => bindReferences(core, slots.slice(1)));
  slots[1][0] = toHex(99, { size: 32 });
  assert.throws(() => bindReferences(core, slots));
});
test("Cancelled permission check sends no requests or updates", async () => {
  await assert.rejects(
    verifyPermissions(AbortSignal.abort(), () => assert.fail("unexpected progress")),
    { name: "AbortError" },
  );
});
