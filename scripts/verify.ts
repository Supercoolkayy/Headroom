import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { strict as assert } from "node:assert";
import { p } from "./preflight.ts";
import { token } from "../src/chain.ts";
import { terms } from "../src/bookchain.ts";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
const file = JSON.parse(readFileSync("public/deployment.json", "utf8"));
assert(file.chainId === 97 && file.factory && file.exampleVault, "Missing deployment");
assert(
  process.env.ETHERSCAN_API_KEY,
  "Set ETHERSCAN_API_KEY in the terminal for testnet source verification.",
);
const cli = resolve(dirname(createRequire(import.meta.url).resolve("hardhat")), "cli.js");
function run(address: string, args: unknown[]) {
  writeFileSync("cache/constructor.mjs", "export default " + JSON.stringify(args) + ";\n");
  const r = spawnSync(
    process.execPath,
    [cli, "verify", "--network", "bscTestnet", "--constructor-args-path", "cache/constructor.mjs", address],
    { stdio: "inherit" },
  );
  assert.equal(r.status, 0);
}
assert.equal(await p.getChainId(), 97);
run(file.factory, [token]);
if (file.probe) run(file.probe, []);
for (const address of file.vaults) {
  const t = await terms(p, file.factory, address);
  run(address, [token, t.people, t.cutoff, t.due]);
}
