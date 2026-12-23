import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { createWalletClient, http } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { node } from "@zama-fhe/sdk/node";
import { session } from "../src/crypto.ts";
import { p, url } from "./preflight.ts";
import { token, tokenRegistry } from "../src/chain.ts";
// No stored signer and no assets. A signed read permit stays in SDK memory.
const account = privateKeyToAccount(generatePrivateKey());
const wallet = createWalletClient({ account, transport: http(url), chain: bscTestnet });
const fresh = () => session(p, wallet, node({ timeout: 120000 })).sdk;
let sdk = fresh();
let stage = "chain check";
try {
  assert.equal(await p.getChainId(), 97);
  assert.equal(await wallet.getChainId(), 97);
  assert(await p.getCode({ address: token }));
  stage = "initial state";
  assert.equal(await sdk.permits.hasPermit([token]), false);
  stage = "signature";
  const start = performance.now();
  await sdk.permits.grantPermit([token]);
  const elapsedMs = Math.round(performance.now() - start);
  stage = "signature and scope validation";
  assert.equal(await sdk.permits.hasPermit([token]), true);
  assert.equal(await sdk.permits.hasPermit([tokenRegistry]), false);
  sdk.dispose();
  stage = "session isolation";
  sdk = fresh();
  assert.equal(await sdk.permits.hasPermit([token]), false);
  const result = {
    chainId: 97,
    utc: new Date().toISOString(),
    token,
    method: "Zama EIP-712 user read permit, in-memory Node wallet. No transaction or decryption request.",
    elapsedMs,
    signatureAcceptedBySDK: true,
    scopeExcludedRegistry: true,
    freshSessionEmpty: true,
  };
  writeFileSync("evidence/permit.json", JSON.stringify(result, null, 2) + "\n");
  console.log(result);
} catch (e) {
  console.error("Permit check stopped at", stage, e instanceof Error ? e.name : "error");
  process.exitCode = 1;
} finally {
  sdk.dispose();
}
process.exit(process.exitCode ?? 0);
