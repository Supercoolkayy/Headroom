import { readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { publicReader, explorer, same, token } from "../src/chain.ts";
import { terms, activity, references } from "../src/bookchain.ts";
const info = JSON.parse(readFileSync("public/deployment.json", "utf8"));
assert(info.chainId === 97 && info.factory && info.exampleVault, "Missing chain 97 deployment");
const p = publicReader(process.env.READBACK_RPC_URL || "https://bsc-testnet.bnbchain.org");
assert.equal(await p.getChainId(), 97);
assert(same(info.token, token));
const receipts = [];
for (const row of info.receipts) {
  const r = await p.getTransactionReceipt({ hash: row.hash });
  assert.equal(r.blockHash, row.blockHash);
  assert.equal(r.status, "success");
  assert.equal(String(r.blockNumber), row.block);
  receipts.push({ hash: r.transactionHash, block: row.block, url: explorer + "/tx/" + row.hash });
}
const t = await terms(p, info.factory, info.exampleVault);
const events = await activity(p, t);
const handles = await references(p, t.address);
writeFileSync(
  "evidence/readback.json",
  JSON.stringify({ chainId: 97, readAt: String(t.height), receipts, events, handles }, null, 2) + "\n",
);
console.log(
  "Confirmed receipts",
  receipts.length,
  "events",
  events.length,
  "opaque references",
  handles.length,
);
