// pnpm browser:judges checks the hosted release. Pass --local after pnpm build for Vite preview.
// Fresh browser contexts, live public BSC reads only. The two signed reads are recorded evidence.
import { strict as assert } from "node:assert";
import { chromium, expect, type Page } from "@playwright/test";
import { toFunctionSelector } from "viem";
import { preview } from "vite";
import recorded from "../evidence/browser-wallet.json" with { type: "json" };
import deployment from "../public/deployment.json" with { type: "json" };
import { explorer, rpc } from "../src/chain.ts";

const args = process.argv.slice(2);
const local = args.length === 1 && args[0] === "--local";
assert(local || !args.length, "Usage: node scripts/judge-browser.ts [--local]");
const port = 48753;
const origin = local ? `http://127.0.0.1:${port}` : "https://headroom-bnb.netlify.app";
const timeout = 95000;
const { vaults, exampleVault, probe } = deployment;
assert.equal(deployment.chainId, 97);
assert.equal(vaults.length, 3);
assert.equal(recorded.vault, exampleVault);
const github = "https://github.com/Supercoolkayy/Headroom/blob/main/";
const selector = toFunctionSelector("persistAllowed(bytes32,address)").slice(2);
const grantCall = new RegExp(`${selector}([0-9a-f]{128})`, "gi");

async function fits(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert(overflow <= 0, `${page.url()} overflows by ${overflow}px at ${page.viewportSize()?.width}px`);
}

async function tour(page: Page) {
  const click = (name: string) => page.getByText(name, { exact: true }).click();
  const home = await page.goto(origin);
  assert(home?.ok() && page.url() === `${origin}/`, "Expected the Headroom release");
  assert(await page.evaluate(() => crossOriginIsolated && !("ethereum" in window)));
  await expect(page.locator(".mast")).toBeVisible();
  await fits(page);
  if (await page.getByLabel("Open navigation").isVisible()) {
    await page.getByLabel("Open navigation").click();
    await page.getByRole("dialog").getByText("Judge walkthrough").click();
  } else await page.locator(".mast").getByText("Judge walkthrough").click();

  await click("Desk A only");
  await expect(page.locator(".payroll-result strong")).toHaveText("2,120");
  await click("Desks A + B");
  await expect(page.locator(".payroll-result strong")).toHaveText("820");
  await fits(page);
  await click("Check the orders");
  const figures = page.locator(".tour-figure :is(b,strong)");
  await expect(figures).toHaveText(["0", "0", "6,000"]);
  await click("1,000");
  await expect(figures).toHaveText(["1,000", "980", "5,020"]);
  await fits(page);
  await click("Follow repayment");
  await expect(figures).toHaveText(["9,900", "0"]);
  await click("Add the missing 100");
  await expect(figures).toHaveText(["10,000", "0"]);
  await click("Split payment");
  await expect(figures).toHaveText(["0", "10,000"]);
  await click("Retry the split");
  await expect(page.locator(".tour-sheet")).toContainText("No one was paid twice");
  await expect(figures).toHaveText(["0", "10,000"]);
  await fits(page);
  await click("See testnet evidence");
  await expect(page.locator(".tour-case-links")).toHaveCount(4);
  for (const [i, address] of vaults.entries()) {
    await expect(page.locator(".tour-cases a[href*='/public/']").nth(i)).toHaveAttribute(
      "href",
      `#/testnet/public/${address}`,
    );
  }
  await expect(page.getByText("Recorded checks")).toHaveAttribute("href", `${github}submission/Evidence.md`);
  await expect(page.getByText("Read the limits")).toHaveAttribute("href", `${github}docs/architecture.md`);
  await fits(page);
  await click("Open Privacy Lab");
  await expect(page.locator(".pl-run h2")).toHaveText("630 permission checks");
  await fits(page);
}

async function lab(page: Page) {
  await page.getByRole("button", { name: "Verify privacy on BNB Chain" }).click();
  const status = page.locator(".pl-run h2");
  await expect(status).toHaveText(/permissions matched|Check incomplete/, { timeout });
  assert.equal(
    await status.innerText(),
    "630 of 630 permissions matched",
    await page.locator(".pl-run [role=status]").innerText(),
  );
  const block = await page.locator(".pl-block a").getAttribute("href");
  const height = block?.split("/").at(-1);
  assert(height && /^\d+$/.test(height) && block === `${explorer}/block/${height}`);
  for (const [i, address] of vaults.entries()) {
    await page.locator(".pl-options button").nth(i).click();
    await expect(page.locator(".pl-vault a")).toHaveAttribute("href", `#/testnet/public/${address}`);
    await expect(page.locator(".pl-finding")).toContainText("210 / 210 matched");
    await expect(page.locator(".pl-finding")).toContainText("Supplier granted · No grant for Desk C");
    await page.getByText("Show all 35 fields").click();
    await expect(page.locator(".pl-table tbody td")).toHaveCount(210);
    await expect(page.locator(".pl-wrong")).toHaveCount(0);
    await fits(page);
  }
  await page.locator(".pl-options button").first().click();
  const reference = recorded.advanceCheck.handle;
  await expect(page.locator("#pl-inspect code")).toHaveText(reference);
  await page.getByRole("button", { name: "See both recorded reads" }).click();
  const proof = page.locator("#signed-reads details[open]");
  await expect(proof.getByRole("status")).toHaveText("The live check returned this same reference.");
  await expect(proof.locator("code")).toHaveText(reference);
  await expect(proof.locator("a")).toHaveAttribute("href", `${github}evidence/browser-wallet.json`);
  await expect(proof.locator("figcaption")).toHaveText(["Supplier · Authorized", "Desk C · Denied"]);
  await expect(proof.locator("img")).toHaveCount(2);
  for (const [i, src] of ["/supplier-read.png", "/desk-read.png"].entries()) {
    const capture = proof.locator("img").nth(i);
    await expect(capture).toHaveAttribute("src", src);
    await capture.scrollIntoViewIfNeeded();
    await capture.evaluate((img: HTMLImageElement) => img.decode());
    await expect(capture).toBeVisible();
  }
  await fits(page);
  return height;
}

async function publicViews(page: Page) {
  const [response] = await Promise.all([
    page.waitForResponse(`${origin}/deployment.json`),
    page.locator(".pl-challenge a").click(),
  ]);
  assert(response.ok());
  assert.deepEqual(await response.json(), deployment);
  await expect(page).toHaveURL(`${origin}/#/testnet/compare`);
  await page.locator(".trial-grid, .live-empty").first().waitFor({ timeout });
  await expect(page.getByRole("button", { name: "Connect to compare" })).toBeEnabled();
  await expect(page.getByLabel("First number")).toBeDisabled();
  await expect(page.getByLabel("Second number")).toBeDisabled();
  await expect(page.locator(".trial-links a").last()).toHaveAttribute("href", "#/privacy-lab/0");
  await expect(page.getByText(/Comparison contract 0x/)).toHaveAttribute(
    "href",
    `${explorer}/address/${probe}`,
  );
  await fits(page);

  await page.locator(".trial-links a").first().click();
  await expect(page).toHaveURL(`${origin}/#/testnet/public/${exampleVault}`);
  await page.locator(".live-activity, .live-empty").first().waitFor({ timeout });
  const activity = page.locator(".live-activity");
  await expect(activity).toContainText(/Through block \d+ on chain 97/);
  await expect(page.getByRole("button", { name: /connect.*wallet/i })).toHaveCount(0);
  await expect(activity.getByRole("alert")).toHaveCount(0);
  await expect(page.locator(".live-access-links a").first()).toHaveAttribute("href", "#/privacy-lab/0");
  await expect(page.locator(".live-access-links a").last()).toHaveAttribute("href", "#/testnet/compare");
  const links = await activity
    .locator(".timeline a")
    .evaluateAll((items) => items.map((a) => a.getAttribute("href")));
  const receipts = new Set(
    deployment.receipts.filter((r) => r.label.startsWith("case-0-")).map((r) => r.url),
  );
  assert(
    links.length && links.every((url) => url && receipts.has(url)),
    "Expected links to confirmed first-vault transactions",
  );
  await activity.getByText("Encrypted references", { exact: true }).click();
  await expect(activity.locator("details code")).toHaveCount(35);
  assert((await activity.locator("details code").allTextContents()).includes(recorded.advanceCheck.handle));
  await activity.getByText("Contracts and ABI", { exact: true }).click();
  const sources = activity.locator(".source-links a");
  await expect(sources).toHaveText(["Vault source", "ABI", "Verify on Sourcify ↗"]);
  assert.deepEqual(await sources.evaluateAll((items) => items.map((a) => a.getAttribute("href"))), [
    "/contracts/Vault.sol",
    "/contracts/Vault.json",
    `https://repo.sourcify.dev/97/${exampleVault}`,
  ]);
  await fits(page);
}

async function verify(page: Page) {
  const errors: string[] = [];
  const checks = new Map<string, Set<string>>();
  let readsEnabled = false;
  page.on("pageerror", (e) => errors.push(e.name));
  // Permit only the app's public RPC reads. Count distinct (handle, reader) pairs inside multicalls
  // at the reported block, so cached evidence or a progress label alone cannot pass this test.
  const endpoints = new Set([
    rpc,
    "https://bsc-testnet.bnbchain.org",
    "https://bsc-testnet-rpc.publicnode.com",
  ]);
  await page.route("**/*", (route) => {
    const request = route.request();
    if (["GET", "HEAD", "OPTIONS"].includes(request.method())) return route.continue();
    if (readsEnabled && request.method() === "POST" && endpoints.has(new URL(request.url()).origin)) {
      const { method, params } = request.postDataJSON();
      if (/^eth_(chainId|call|getBlockByNumber|getTransactionReceipt|getLogs|blockNumber)$/.test(method)) {
        if (method === "eth_call" && /^0x[\da-f]+$/i.test(params[1])) {
          const key = BigInt(params[1]).toString();
          const pairs = checks.get(key) ?? new Set<string>();
          for (const match of params[0].data.matchAll(grantCall)) pairs.add(match[1]);
          checks.set(key, pairs);
        }
        return route.continue();
      }
    }
    errors.push("Unexpected request blocked");
    return route.abort();
  });
  await tour(page);
  assert.deepEqual(errors, []);
  readsEnabled = true;
  const height = await lab(page);
  assert.equal(checks.get(height)?.size, 630, "Expected 630 distinct on-chain permission queries");
  await publicViews(page);
  assert.deepEqual(errors, []);
  console.log(
    origin,
    page.viewportSize()?.width,
    "px · 630/630 at block",
    height,
    "· signed captures, comparison and public links passed",
  );
}

const server = local
  ? await preview({ preview: { host: "127.0.0.1", port, open: false, strictPort: true } })
  : undefined;
try {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    for (const viewport of [
      { width: 1440, height: 960 },
      { width: 390, height: 844 },
    ]) {
      const mobile = viewport.width < 600;
      const page = await browser.newPage({
        viewport,
        isMobile: mobile,
        hasTouch: mobile,
        reducedMotion: "reduce",
        serviceWorkers: "block",
      });
      await verify(page);
      await page.close();
    }
  } finally {
    await browser.close();
  }
} finally {
  await server?.close();
}
