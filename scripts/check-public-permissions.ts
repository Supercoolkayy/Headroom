// node scripts/check-public-permissions.ts runs without an account or test gas.
import { verifyPermissions, totalChecks, roleNames, caseNames, acl } from "../src/permissions.ts";
const report = await verifyPermissions(AbortSignal.timeout(120000));
console.log("BNB Smart Chain testnet · 97", report.provider, "block", String(report.block), report.hash);
console.log("Access control contract", acl);
for (const [i, v] of report.vaults.entries()) {
  console.log(caseNames[i], v.address, v.rows.length, "encrypted references");
  const advance = v.rows[0];
  console.log("Supplier advance", advance.handle);
  console.table(
    Object.fromEntries(
      roleNames.map((name, r) => [name, { account: v.actors[r], allowed: advance.actual[r] }]),
    ),
  );
  for (const f of v.rows) {
    for (const [n, actual] of f.actual.entries()) {
      if (actual !== f.expected[n])
        console.error("Mismatch", f.name, roleNames[n], { expected: f.expected[n], actual });
    }
  }
}
console.log(report.matched, "of", totalChecks, "permissions matched. No encrypted amount was read.");
if (report.matched !== totalChecks) process.exitCode = 1;
