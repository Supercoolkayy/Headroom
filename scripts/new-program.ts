// Optional initialization in a NEW, unfunded checkout only. Do not run on a resumption.
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
const path = "public/deployment.json";
const saved = readFileSync(path, "utf8");
const manifest = JSON.parse(saved);
assert(
  !existsSync(".secrets/chain97.json") && !existsSync(".secrets/pending.json"),
  "This checkout already has a test identity or pending transaction. Use a separate fresh copy.",
);
assert(
  manifest.chainId === 97 && manifest.factory === "0xe2857c8e79a89649b3892068aff1198b5197ff98",
  "Expected the original reference program.",
);
mkdirSync("cache", { recursive: true });
writeFileSync("cache/reference-deployment.json", saved, { flag: "wx" });
writeFileSync(
  path,
  JSON.stringify({ chainId: 97, factory: null, exampleVault: null, probe: null, receipts: [] }) + "\n",
);
const { roles } = await import("./identities.ts");
console.log("New chain 97 test program. No transaction sent. Test gas recipient", roles[0].address);
