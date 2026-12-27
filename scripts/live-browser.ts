// Run `node scripts/live-browser.ts` after building the funded deployment.
// Set HEADROOM_SITE_URL to an HTTPS origin to verify the hosted release instead of starting Vite.
// Reads the production app and BSC testnet directly. No wallet, route mocks, or transaction submission.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import { type Address, isAddress } from "viem";
import { preview } from "vite";
import { activity, references, terms } from "../src/bookchain.ts";
import { explorer, publicReader, same, token } from "../src/chain.ts";

const site = process.env.HEADROOM_SITE_URL?.replace(/\/$/, "");
if (site !== undefined) {
  assert(
    site.startsWith("https://") && URL.canParse(site) && new URL(site).origin === site,
    "HEADROOM_SITE_URL must be an HTTPS origin without credentials, path, query or fragment",
  );
}
const manifest = JSON.parse(readFileSync("public/deployment.json", "utf8"));
const { factory, exampleVault, vaults } = manifest as {
  factory: Address;
  exampleVault: Address;
  vaults: Address[];
};
assert(
  manifest.chainId === 97 && isAddress(factory) && same(token, manifest.token),
  "Deploy on chain 97 first",
);
assert(isAddress(exampleVault) && vaults.includes(exampleVault), "Register an example vault first");
assert.deepEqual(
  JSON.parse(readFileSync("dist/deployment.json", "utf8")),
  manifest,
  "Rebuild the app with the current deployment before testing",
);

const reader = publicReader(process.env.READBACK_RPC_URL || "https://bsc-testnet.bnbchain.org");
assert.equal(await reader.getChainId(), 97);
const records = [];
const logs = publicReader("https://bsc-testnet-rpc.publicnode.com");
assert.equal(await logs.getChainId(), 97);
for (const address of vaults) {
  const deal = await terms(reader, factory, address);
  const i = vaults.indexOf(address);
  const end = manifest.receipts.find((r: { label: string }) => r.label === `case-${i}-finished`);
  assert(end, "Finish the fixture before cross-checking against independent logs");
  const events = await activity(logs, { ...deal, height: BigInt(end.block) });
  const handles = await references(reader, address);
  assert(events.length && handles.length, `Expected public events and encrypted references for ${address}`);
  records.push({ deal, events, handles });
  console.log(
    "Independent BSC read",
    address,
    "at",
    deal.height,
    events.length,
    "events",
    handles.length,
    "handles",
  );
}

const port = 48738;
const origin = site ?? `http://127.0.0.1:${port}`;
const base = `${origin}/#/testnet`;
const output = site ? "test-results/live-browser-remote/" : "test-results/live-browser/";
async function openRegister(page: Page) {
  const [deployment, html] = await Promise.all([
    page.waitForResponse(`${origin}/deployment.json`),
    page.goto(base),
  ]);
  assert(html, "No document received");
  assert(html.ok() && page.url() === base, "Expected the requested site to serve Headroom directly");
  assert(deployment.ok(), `Deployment request returned HTTP ${deployment.status()}`);
  assert.deepEqual(await deployment.json(), manifest, "The browser loaded a different deployment manifest");
  if (site) {
    const [policy] = readFileSync("public/_headers", "utf8").split("/deployment.json");
    for (const [, name, value] of policy.matchAll(/^ +([\w-]+): (.+)$/gm)) {
      assert.equal(await html.headerValue(name), value, `Unexpected ${name} on the hosted page`);
    }
    assert.match((await deployment.headerValue("cache-control")) ?? "", /(?:^|,)\s*no-store\s*(?:,|$)/i);
  }
  assert(
    await page.evaluate(() => window.crossOriginIsolated),
    "The browser requires cross-origin isolation",
  );
  console.log("Verified deployment manifest and cross-origin isolation at", origin);
}
async function ready(page: Page, selector: string) {
  await page.locator(`${selector}, .live-empty[role=alert], .live-entry`).first().waitFor({ timeout: 90000 });
  assert(await page.locator(selector).isVisible(), `Expected ${selector} on ${page.url()}`);
  await page.evaluate(() => document.fonts.ready);
  assert.doesNotMatch(
    await page.locator("body").innerText(),
    /HR-1048|\b\d{1,3}(,\d{3})*\.\d{2}\b|No allocation/,
  );
}
async function shot(page: Page, name: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ fullPage: true, path: `${output + name}.png`, animations: "disabled" });
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    `Overflow in ${name}`,
  );
}

const server = site ? undefined : await preview({ preview: { host: "127.0.0.1", port, open: false } });
try {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    for (const viewport of [
      { width: 1440, height: 960 },
      { width: 390, height: 844 },
    ]) {
      const mobile = viewport.width < 600;
      const prefix = `${viewport.width}-`;
      const page = await browser.newPage({
        viewport,
        isMobile: mobile,
        hasTouch: mobile,
        reducedMotion: "reduce",
      });
      const errors: string[] = [];
      const methods = new Set<string>();
      page.on("pageerror", (e) => errors.push(e.name));
      page.on("request", (r) => {
        if (r.method() !== "POST") return;
        try {
          const payload = r.postDataJSON();
          for (const call of Array.isArray(payload) ? payload : [payload])
            methods.add(call?.method ?? "Unexpected POST");
        } catch {
          errors.push(`Unrecognized POST to ${new URL(r.url()).origin}`);
        }
      });
      page.on("requestfailed", (r) =>
        console.warn("Request failed", new URL(r.url()).origin, r.failure()?.errorText),
      );
      await openRegister(page);
      await ready(page, ".register-paper");
      const rows = page.locator(".register-paper .entry");
      assert((await rows.count()) >= vaults.length);
      for (const row of await rows.all()) assert.match(await row.innerText(), /Private/i);
      await shot(page, `${prefix}receivables`);
      await page.getByLabel("Open public record by vault address").fill(exampleVault);
      await page.getByRole("button", { name: "Open record" }).click();
      await page.waitForURL(`${base}/public/${exampleVault}`);
      await ready(page, ".live-activity");
      await page.reload();
      for (const { deal, events, handles } of records) {
        const address = deal.address;
        const path = `${base}/public/${address}`;
        if (page.url() !== path) {
          // Force a cold load of each shared URL, even though routing uses hashes.
          await page.goto("about:blank");
          await page.goto(path);
        }
        await ready(page, ".live-activity");
        const panel = page.locator(".live-activity");
        assert.match(await panel.innerText(), /Through block \d+ on chain 97/);
        assert.equal(await page.getByRole("button", { name: /connect.*wallet/i }).count(), 0);
        const rows = await panel.locator(".timeline li").evaluateAll((items) =>
          items.map((item) => ({
            href: item.querySelector("a")?.href,
            label: item.querySelector("a")?.textContent?.trim(),
            block: item.querySelector("small")?.textContent,
          })),
        );
        assert.deepEqual(
          rows,
          events.map((e) => ({
            href: `${explorer}/tx/${e.hash}`,
            label: `${e.title} ↗`,
            block: `Block ${e.block}`,
          })),
        );
        await shot(page, `${prefix}public-${address}`);
        await panel.getByText("Encrypted references", { exact: true }).click();
        assert.deepEqual(await panel.locator("details code").allTextContents(), handles);
        await panel.getByText("Contracts and ABI", { exact: true }).click();
        const links = await page
          .locator(".live-layout a")
          .evaluateAll((anchors) => anchors.map((a) => a.getAttribute("href")?.toLowerCase()));
        for (const destination of [factory, address, token, ...deal.people]) {
          assert(links.includes(`${explorer}/address/${destination.toLowerCase()}`));
        }
        await shot(page, `${prefix}references-${address}`);
      }
      await page.getByRole("button", { name: "Open private workspace" }).click();
      await ready(page, ".live-terms + .live-action");
      assert(await page.getByRole("button", { name: "Connect test wallet" }).isVisible());
      await shot(page, `${prefix}disconnected`);
      assert.deepEqual(errors, []);
      for (const method of ["eth_chainId", "eth_call", "eth_getTransactionReceipt"])
        assert(methods.has(method), method);
      for (const method of methods) assert.match(method, /^eth_(chainId|call|get\w+|blockNumber)$/);
      console.log(
        "Verified",
        viewport.width,
        "px workspace, public records, references and disconnected view",
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
} finally {
  await server?.close();
}
