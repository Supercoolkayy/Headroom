// Opt in with node scripts/visitor-check.ts --testnet-compare after building.
// Desk C on the original BSC testnet fixture only. At most one zero-value
// comparison. A journaled run only verifies its receipt and repeats the read.
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import {
  type Address,
  createPublicClient,
  decodeFunctionData,
  encodeFunctionData,
  type Hex,
  http,
  isHash,
  isHex,
  keccak256,
  parseEther,
  zeroHash,
} from "viem";
import { bscTestnet } from "viem/chains";
import { preview } from "vite";
import { explorer, rpc, same } from "../src/chain.ts";
import { Probe } from "../src/generated/Probe.ts";
import { Registry } from "../src/generated/Registry.ts";
import { Vault } from "../src/generated/Vault.ts";

const chainId = 97;
const cap = parseEther("0.0005");
const port = 48747;
const origin = "http://127.0.0.1:48747";
const target = `${origin}/#/testnet/compare`;
const registry = "0xe2857c8e79a89649b3892068aff1198b5197ff98";
const vault = "0x9B3aa8a3324860F97334844c5278C0426A3f6347";
const probe = "0xbe5c4eb2f3ca8bf8570237827093ca53084c1215";
const registryCode = "0xc5edcdad9bada8246b9465f558c8c9475392e39188d9bcbc43f7d028b8caed56";
const vaultCode = "0x277ed93b10aa2b6cccbd48ab062a06e76931fcbea8c4b562e95e5af7b25bedf2";
const probeCode = "0x7b2f08a20893d19969dcaf8042f64fefb69041d106955a07654e210726dcd2e5";
const journal = ".secrets/visitor-compare-97.json";
const primary = "UserDecryptRequestVerification";
const schema = [
  { name: "publicKey", type: "bytes" },
  { name: "contractAddresses", type: "address[]" },
  { name: "startTimestamp", type: "uint256" },
  { name: "durationDays", type: "uint256" },
  { name: "extraData", type: "bytes" },
];
// Synthetic integers for the compatibility contract. Never use business data.
const first = "37281",
  second = "14923";
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
let stage = "opt in";
const reader = (url: string) =>
  createPublicClient({ chain: bscTestnet, transport: http(url, { retryCount: 0, timeout: 18000 }) });
const p = reader(rpc);
const independent = reader("https://bsc-testnet.bnbchain.org");

async function deployment(client: typeof p) {
  assert.equal(await client.getChainId(), chainId);
  for (const [address, digest] of [
    [registry, registryCode],
    [vault, vaultCode],
    [probe, probeCode],
  ] as const) {
    const code = await client.getCode({ address });
    assert(code && keccak256(code) === digest);
  }
  const registered = await client.readContract({
    address: registry,
    abi: Registry,
    functionName: "vaults",
    args: [0n],
  });
  assert(same(registered, vault));
  const people = await client.readContract({ address: vault, abi: Vault, functionName: "parties" });
  assert.equal(new Set(people.map((a) => a.toLowerCase())).size, 5);
  return people[4];
}
function canonicalComparison(data: Hex) {
  assert(isHex(data) && data.length < 33000);
  const decoded = decodeFunctionData({ abi: Probe, data });
  assert(decoded.functionName === "compare");
  const [a, b, proof, repeat] = decoded.args;
  assert(a !== zeroHash && b !== zeroHash && a !== b && proof !== "0x" && proof === repeat);
  assert(encodeFunctionData({ abi: Probe, functionName: "compare", args: [a, b, proof, proof] }) === data);
}
async function main() {
  if (process.argv.length !== 3 || process.argv[2] !== "--testnet-compare") {
    throw Error("Explicit opt-in required");
  }
  assert(!process.env.DEBUG && !process.env.PWDEBUG);
  stage = "deployment manifest";
  const info = json("public/deployment.json");
  const readback = json("evidence/readback.json");
  assert.deepEqual(json("dist/deployment.json"), info);
  for (const file of [info, readback]) {
    assert(file.chainId === chainId && same(file.factory, registry) && same(file.probe, probe));
  }
  assert(same(info.exampleVault, vault) && same(info.vaults[0], vault));
  assert(same(readback.vaults[0].address, vault) && readback.vaults[0].runtimeHash === vaultCode);
  assert(readback.registryRuntime === registryCode && readback.probeRuntime === probeCode);
  stage = "pinned bytecode and fixture";
  const [desk, other] = await Promise.all([deployment(p), deployment(independent)]);
  assert(same(desk, other) && existsSync(".secrets/chain97.json"));
  const signer = (await import("./identities.ts")).roles[4];
  assert(same(desk, signer.address));
  const minimum = (client: typeof p) =>
    client.readContract({ address: probe, abi: Probe, functionName: "minimum", args: [desk] });
  const requireEmpty = async () => {
    for (const client of [p, independent]) assert.equal(await minimum(client), zeroHash);
  };
  const resume = existsSync(journal);
  stage = "prior comparison check";
  if (!resume) await requireEmpty();

  async function verify() {
    stage = "journal readback";
    const row = json(journal);
    assert(row.chainId === chainId && same(row.from, desk) && same(row.to, probe));
    assert(isHash(row.hash) && isHash(row.digest));
    const hash = row.hash as Hex;
    const receipt = await p.waitForTransactionReceipt({ hash, confirmations: 2, timeout: 110000 });
    assert(receipt.transactionHash === hash && receipt.status === "success");
    const [tx, otherReceipt] = await Promise.all([
      independent.getTransaction({ hash }),
      independent.getTransactionReceipt({ hash }),
    ]);
    assert(tx.hash === hash && tx.type === "legacy" && tx.nonce === row.nonce);
    assert((tx.chainId ?? Number((tx.v - 35n) / 2n)) === chainId && (tx.v === 229n || tx.v === 230n));
    assert(same(tx.from, desk) && same(tx.to ?? undefined, probe) && tx.value === 0n);
    canonicalComparison(tx.input);
    assert(
      keccak256(tx.input) === row.digest && tx.gas === BigInt(row.gas) && tx.gasPrice === BigInt(row.price),
    );
    assert(tx.gasPrice > 0n && tx.gas * tx.gasPrice <= cap);
    for (const r of [receipt, otherReceipt]) {
      assert(
        r.status === "success" &&
          r.transactionHash === hash &&
          r.blockHash === tx.blockHash &&
          r.blockNumber === tx.blockNumber,
      );
      assert(same(r.from, desk) && same(r.to ?? undefined, probe));
      assert(
        r.gasUsed === receipt.gasUsed &&
          r.gasUsed > 0n &&
          r.gasUsed <= tx.gas &&
          r.effectiveGasPrice === tx.gasPrice,
      );
    }
    const [handle, duplicate] = await Promise.all([minimum(p), minimum(independent)]);
    assert(handle !== zeroHash && handle === duplicate);
    console.log(
      "Comparison confirmed on chain 97",
      hash,
      "block",
      String(receipt.blockNumber),
      "fee wei",
      String(receipt.gasUsed * receipt.effectiveGasPrice),
    );
    return handle;
  }
  let handle = resume ? await verify() : undefined;
  stage = "local production preview";
  const server = await preview({ preview: { host: "127.0.0.1", port, strictPort: true, open: false } });
  try {
    const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
    try {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 960 },
        reducedMotion: "reduce",
        serviceWorkers: "block",
      });
      let action: "send" | "read" | undefined;
      let signed = false,
        sent = false,
        refused = false;
      let estimatedData: Hex | undefined,
        reviewedLimit = 0n;
      const btn = (name: string) => page.getByRole("button", { name, exact: true });
      const emptyStorage = () =>
        page.evaluate(
          () =>
            localStorage.length === 0 &&
            sessionStorage.length === 0 &&
            (window as unknown as { storageClean: boolean }).storageClean === true,
        );
      page.on("request", (request) => {
        if (request.method() !== "POST" || new URL(request.url()).origin !== new URL(rpc).origin) return;
        try {
          const { method, params } = request.postDataJSON();
          if (
            method === "eth_estimateGas" &&
            same(params[0].from, desk) &&
            same(params[0].to, probe) &&
            isHex(params[0].data)
          ) {
            estimatedData = keccak256(params[0].data);
          }
        } catch {
          /* Without a matching gas estimate, signing stays blocked. */
        }
      });
      await page.exposeBinding("fixtureRequest", async ({ frame }, method: string, params: unknown[]) => {
        try {
          assert(!refused && frame === page.mainFrame() && frame.url() === target && Array.isArray(params));
          if (method === "eth_signTypedData_v4") {
            assert(action === "read" && handle && !signed && params.length === 2);
            action = undefined;
            stage = "permit scope";
            assert(same(params[0] as Address, desk) && typeof params[1] === "string");
            const { domain, message, types, primaryType } = JSON.parse(params[1]);
            assert.deepEqual(Object.keys(domain).sort(), ["chainId", "name", "verifyingContract", "version"]);
            assert.deepEqual(Object.keys(message).sort(), schema.map((field) => field.name).sort());
            assert(
              primaryType === primary &&
                domain.name === "Decryption" &&
                domain.version === "1" &&
                Number(domain.chainId) === chainId,
            );
            assert(same(domain.verifyingContract, "0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478"));
            assert.deepEqual(types[primary], schema);
            assert(
              Array.isArray(message.contractAddresses) &&
                message.contractAddresses.length === 1 &&
                same(message.contractAddresses[0], probe),
            );
            assert(
              Number(message.durationDays) === 1 &&
                Math.abs(Number(message.startTimestamp) - Date.now() / 1000) < 600,
            );
            assert(isHex(message.publicKey) && message.publicKey !== "0x" && isHex(message.extraData));
            assert((await minimum(p)) === handle && !refused && frame.url() === target);
            const signature = await signer.signTypedData({
              domain,
              types: { [primary]: schema },
              primaryType: primary,
              message,
            });
            signed = true;
            stage = "minimum decryption";
            return signature;
          }
          assert(
            action === "send" &&
              method === "eth_sendTransaction" &&
              !resume &&
              !sent &&
              !existsSync(journal) &&
              params.length === 1,
          );
          action = undefined;
          stage = "transaction shape";
          const tx = params[0] as Record<string, Hex>;
          assert(
            Object.keys(tx).every((key) =>
              ["from", "to", "data", "gas", "gasPrice", "value", "chainId"].includes(key),
            ),
          );
          assert(tx.chainId === undefined || tx.chainId === "0x61");
          assert(same(tx.from, desk) && same(tx.to, probe) && tx.value === "0x0");
          canonicalComparison(tx.data);
          const digest = keccak256(tx.data);
          assert(digest === estimatedData);
          const gas = BigInt(tx.gas),
            gasPrice = BigInt(tx.gasPrice);
          assert(gas > 0n && gasPrice > 0n && gas * gasPrice === reviewedLimit && reviewedLimit <= cap);
          stage = "final runtime and gas";
          assert(same(await deployment(p), desk));
          const [balance, estimate, nonce, pending] = await Promise.all([
            p.getBalance({ address: desk }),
            p.estimateGas({ account: desk, to: probe, data: tx.data, value: 0n }),
            p.getTransactionCount({ address: desk }),
            p.getTransactionCount({ address: desk, blockTag: "pending" }),
          ]);
          assert(nonce === pending && gas >= estimate && balance >= reviewedLimit);
          await requireEmpty();
          assert(!refused && frame.url() === target && !existsSync(journal));
          // Construct a fixed legacy transaction from approved fields only. The
          // private signer and serialized transaction never enter the browser.
          const serializedTransaction = await signer.signTransaction({
            chainId,
            type: "legacy",
            nonce,
            gas,
            gasPrice,
            to: probe,
            value: 0n,
            data: tx.data,
          });
          const hash = keccak256(serializedTransaction);
          assert(!refused && frame.url() === target);
          stage = "write once before broadcast";
          writeFileSync(
            journal,
            `${JSON.stringify({
              chainId,
              from: desk,
              to: probe,
              nonce,
              digest,
              gas: String(gas),
              price: String(gasPrice),
              hash,
            })}\n`,
            { flag: "wx", flush: true, mode: 0o600 },
          );
          stage = "single broadcast";
          assert((await p.sendRawTransaction({ serializedTransaction })) === hash);
          sent = true;
          stage = "browser receipt";
          return hash;
        } catch {
          refused = true;
          throw Error("Fixture request refused or interrupted");
        }
      });
      await page.addInitScript(
        ({ who, site }) => {
          if (window !== window.top || location.origin !== site) return;
          // Even a transient write must be only the pending public transaction hash.
          const write = Storage.prototype.setItem;
          let clean = true;
          Object.defineProperty(window, "storageClean", { get: () => clean });
          Storage.prototype.setItem = function (key, value) {
            if (this !== localStorage || key !== "headroom.pending" || !/^0x[\da-fA-F]{64}$/.test(value)) {
              clean = false;
              throw Error("Unexpected storage write");
            }
            write.call(this, key, value);
          };
          Object.assign(window, {
            ethereum: {
              on: () => {},
              removeListener: () => {},
              request: async ({ method, params }: { method: string; params: unknown[] }) => {
                if (method === "eth_accounts" || method === "eth_requestAccounts") return [who];
                if (method === "eth_chainId") return "0x61";
                if (method === "eth_sendTransaction" || method === "eth_signTypedData_v4") {
                  return (
                    window as unknown as {
                      fixtureRequest: (method: string, params: unknown[]) => Promise<string>;
                    }
                  ).fixtureRequest(method, params);
                }
                throw Error("Unsupported method");
              },
            },
          });
        },
        { who: desk, site: origin },
      );
      const [manifest] = await Promise.all([
        page.waitForResponse(`${origin}/deployment.json`),
        page.goto(target),
      ]);
      assert.deepEqual(await manifest.json(), info);
      assert(await page.evaluate(() => window.crossOriginIsolated));
      await page.locator(".trial-grid").waitFor({ timeout: 90000 });
      await btn("Connect to compare").click();
      await btn("Read my minimum").waitFor();
      assert(await emptyStorage());
      const error = page.locator(".live-feedback .error");
      if (!resume) {
        stage = "browser encryption";
        await page.getByLabel("First number").fill(first);
        await page.getByLabel("Second number").fill(second);
        await btn("Encrypt and review fee").click();
        const dialog = page.getByRole("dialog");
        await dialog.or(error).first().waitFor({ timeout: 180000 });
        assert(await dialog.isVisible());
        stage = "review gas";
        const rows = await dialog.locator(".receipt .line span:last-child").allTextContents();
        assert(rows.length === 7 && rows[0] === `${first} and ${second}` && rows[1] === "BSC testnet · 97");
        assert(same(rows[2] as Address, desk) && same(rows[3] as Address, probe) && rows[4] === "0 tBNB");
        const fee = (value: string) => {
          assert(/^\d+(\.\d+)? tBNB$/.test(value));
          return parseEther(value.split(" ")[0]);
        };
        const expectedFee = fee(rows[5]);
        reviewedLimit = fee(rows[6]);
        assert(
          estimatedData &&
            expectedFee > 0n &&
            expectedFee <= reviewedLimit &&
            reviewedLimit <= cap &&
            (await emptyStorage()),
        );
        action = "send";
        await btn("Continue to wallet").click();
        const link = page.getByRole("link", { name: /Confirmed transaction/ });
        await link.or(error).first().waitFor({ timeout: 130000 });
        assert(sent && !refused && (await link.isVisible()));
        assert((await link.getAttribute("href")) === `${explorer}/tx/${json(journal).hash}`);
        handle = await verify();
      }
      stage = "read my minimum";
      assert(handle && !refused && (await emptyStorage()));
      action = "read";
      await btn("Read my minimum").click();
      const result = page.locator(".trial-outcome");
      await result.or(error).first().waitFor({ timeout: 200000 });
      assert(signed && !refused && (await result.isVisible()));
      assert.equal(await result.locator("code").innerText(), handle);
      assert.equal(await result.locator("b").innerText(), String(Math.min(Number(first), Number(second))));
      assert(await emptyStorage());
      stage = "hide and disconnect";
      await btn("Hide amounts").click();
      await result.waitFor({ state: "detached" });
      for (const label of ["First number", "Second number"])
        assert.equal(await page.getByLabel(label).inputValue(), "");
      await btn("Disconnect").click();
      await btn("Connect to compare").waitFor();
      assert(!(await result.count()) && (await emptyStorage()));
      for (const value of [first, second]) assert(!(await page.locator("body").innerText()).includes(value));
      console.log(
        "Verified the Desk C visitor comparison, one-day read, minimum, hide and disconnect.",
        resume ? "Readback only." : "One test transaction.",
      );
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}
try {
  await main();
} catch (e) {
  // Keep all raw RPC payloads, permits and wallet errors out of console output.
  console.error(
    "Visitor check stopped at",
    stage,
    e instanceof Error ? e.stack?.match(/visitor-check\.ts:\d+/)?.[0] : "",
  );
  if (existsSync(journal))
    console.error(
      "A transaction hash is on file. Resume verifies only. Reconcile the hash before any other action.",
    );
  process.exitCode = 1;
}
