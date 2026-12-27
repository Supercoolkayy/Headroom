// Public release smoke test. No stored wallet, transaction method or RPC mocking.
// A fresh, unfunded account may sign just one comparison read for this deployment.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { isAddressEqual } from "viem";

const origin = "https://headroom-bnb.netlify.app";
const register = origin + "/#/testnet";
const manifest = JSON.parse(readFileSync("public/deployment.json", "utf8"));
assert.equal(manifest.chainId, 97);
const signer = privateKeyToAccount(generatePrivateKey());
const other = privateKeyToAccount(generatePrivateKey()).address;
const primaryType = "UserDecryptRequestVerification";
const schema = [
  { name: "publicKey", type: "bytes" },
  { name: "contractAddresses", type: "address[]" },
  { name: "startTimestamp", type: "uint256" },
  { name: "durationDays", type: "uint256" },
  { name: "extraData", type: "bytes" },
];

const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.name));
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  let armed = false;
  let attempts = 0;
  let signed = 0;
  await page.exposeBinding("readOnce", async ({ frame }, account, typed) => {
    attempts++;
    assert(armed && attempts === 1 && frame === page.mainFrame() && frame.url() === register);
    armed = false;
    assert(isAddressEqual(signer.address, account));
    const data = JSON.parse(typed);
    const { domain, message, types } = data;
    assert.equal(domain.name, "Decryption");
    assert.equal(domain.version, "1");
    assert.equal(Number(domain.chainId), 97);
    assert(isAddressEqual(domain.verifyingContract, "0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478"));
    assert.equal(data.primaryType, primaryType);
    assert.deepEqual(types[primaryType], schema);
    assert.equal(Number(message.durationDays), 1);
    assert(Math.abs(Number(message.startTimestamp) - Date.now() / 1000) < 600);
    assert.equal(message.contractAddresses.length, 1);
    assert(isAddressEqual(message.contractAddresses[0], manifest.probe));
    const result = await signer.signTypedData({
      domain,
      types: { [primaryType]: schema },
      primaryType,
      message,
    });
    signed++;
    return result;
  });
  await page.addInitScript(
    ({ first, second, site }) => {
      if (location.origin !== site || window !== window.top) return;
      const events = new Map<string, (addresses: string[]) => void>();
      let account = first;
      Object.assign(window, {
        ethereum: {
          on: (name: string, fn: (addresses: string[]) => void) => events.set(name, fn),
          removeListener: (name: string) => events.delete(name),
          request: async ({ method, params }: { method: string; params: [string, string] }) => {
            if (method === "eth_chainId") return "0x61";
            if (method === "eth_accounts" || method === "eth_requestAccounts") return [account];
            if (method === "eth_signTypedData_v4")
              return (
                window as unknown as { readOnce: (who: string, data: string) => Promise<string> }
              ).readOnce(...params);
            throw Error("Read-only test provider");
          },
        },
        changeTestWallet: () => {
          account = second;
          events.get("accountsChanged")?.([account]);
        },
      });
    },
    { first: signer.address, second: other, site: origin },
  );

  const [response] = await Promise.all([
    page.waitForResponse(origin + "/deployment.json"),
    page.goto(register),
  ]);
  assert.deepEqual(await response.json(), manifest);
  assert(await page.evaluate(() => window.crossOriginIsolated));
  await page.locator(".proof-check summary").waitFor({ timeout: 90000 });
  await button("Connect wallet").click();
  await page.locator(".proof-check summary").click();
  armed = true;
  await button("Check my access").click();
  const denied = page.locator(".live-feedback .notice").filter({ hasText: "Access denied as expected" });
  await denied.or(page.locator(".live-feedback .error")).first().waitFor({ timeout: 180000 });
  assert.equal(signed, 1, "Expected one valid comparison signature");
  assert(await denied.isVisible(), "Expected a permission denial, not a network or signing error");
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForFunction(() => window.scrollY === 0);
  await page.screenshot({
    path: "test-results/hosted-access/denied.png",
    animations: "disabled",
    fullPage: true,
  });
  console.log("Verified hosted comparison denial after one real permit from a new test wallet");
  await page.evaluate(() => (window as unknown as { changeTestWallet: () => void }).changeTestWallet());
  await button("Connect wallet").waitFor();
  assert(!(await denied.isVisible()));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(register + "/deal/" + manifest.exampleVault);
  await button("Connect test wallet").click({ timeout: 90000 });
  await page.getByText(/This account has no role here/).waitFor();
  assert.equal(await button("Read my amounts").count(), 0);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({
    path: "test-results/hosted-access/unassigned.png",
    animations: "disabled",
    fullPage: true,
  });
  await page.reload();
  await button("Connect test wallet").waitFor({ timeout: 90000 });
  assert(await page.evaluate(() => localStorage.length === 0 && sessionStorage.length === 0));
  assert.equal(attempts, 1);
  assert.deepEqual(errors, []);
  console.log("Account change, no assigned role, mobile layout and disconnected refresh passed");
} finally {
  await browser.close();
}
