// Production UI with real SDK permit signatures. This Playwright-only wallet has
// no transaction method and never sends a signing key to a browser or web host.
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { preview } from "vite";
import { isAddress, type Address } from "viem";
import { publicReader, same, token } from "../src/chain.ts";
import { terms } from "../src/bookchain.ts";

const port = 48739;
const origin = "http://127.0.0.1:" + port;
const info = JSON.parse(readFileSync("public/deployment.json", "utf8"));
const address: Address = info.exampleVault;
const domainContract = "0x5D8BD78e2ea6bbE41f26dFe9fdaEAa349e077478";
const requestType = "UserDecryptRequestVerification";
const schema = [
  { name: "publicKey", type: "bytes" },
  { name: "contractAddresses", type: "address[]" },
  { name: "startTimestamp", type: "uint256" },
  { name: "durationDays", type: "uint256" },
  { name: "extraData", type: "bytes" },
];
let stage = "preflight";
async function run() {
  assert(info.chainId === 97 && isAddress(address) && existsSync(".secrets/chain97.json"));
  const dist = JSON.parse(readFileSync("dist/deployment.json", "utf8"));
  assert(same(dist.exampleVault, address) && same(dist.factory, info.factory));
  const t = await terms(publicReader(), info.factory, address);
  assert(t.phase === 3 && t.orders === 3);
  const { roles } = await import("./identities.ts");
  const results = [];
  let checkedHandle: string | undefined;
  const server = await preview({ preview: { port, host: "127.0.0.1", strictPort: true, open: false } });
  try {
    const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
    try {
      for (const i of [1, 4, 0]) {
        stage = "wallet " + i;
        const signer = roles[i];
        assert(same(signer.address, t.people[i]));
        const page = await browser.newPage({
          viewport: { width: 1440, height: 940 },
          reducedMotion: "reduce",
        });
        let target = origin + "/#/testnet/deal/" + address;
        let comparison = false;
        const signed = new Set<string>();
        let count = 0;
        let rejected = false;
        await page.exposeBinding("requestReadPermit", async ({ frame }, account: Address, value: string) => {
          try {
            assert(frame === page.mainFrame() && frame.url() === target && same(signer.address, account));
            const { domain, message, types, primaryType } = JSON.parse(value);
            assert(
              domain.name === "Decryption" &&
                domain.version === "1" &&
                Number(domain.chainId) === 97 &&
                same(domain.verifyingContract, domainContract),
            );
            assert(primaryType === requestType);
            assert.deepEqual(types[requestType], schema);
            assert(
              Number(message.durationDays) === 1 &&
                Math.abs(Number(message.startTimestamp) - Date.now() / 1000) < 600,
            );
            const requested: Address[] = message.contractAddresses.map((a: string) => {
              assert(isAddress(a));
              return a.toLowerCase() as Address;
            });
            assert(
              requested.length >= 1 && requested.length <= 2 && new Set(requested).size === requested.length,
            );
            assert(
              requested.every((a) =>
                comparison ? same(a, info.probe) : same(a, address) || (i !== 1 && same(a, token)),
              ),
            );
            assert(requested.some((a) => !signed.has(a)));
            for (const a of requested) signed.add(a);
            count++;
            return await signer.signTypedData({
              domain,
              types: { [requestType]: schema },
              primaryType,
              message,
            });
          } catch (error) {
            console.log(
              "Refused permit",
              error instanceof Error ? error.stack?.match(/live-wallet\.ts:\d+/)?.[0] : "",
            );
            rejected = true;
            throw Error("Refused unexpected request");
          }
        });
        await page.addInitScript((account) => {
          Object.assign(window, {
            ethereum: {
              on: () => {},
              removeListener: () => {},
              request: async ({ method, params }: { method: string; params: [string, string] }) => {
                if (method === "eth_requestAccounts" || method === "eth_accounts") return [account];
                if (method === "eth_chainId") return "0x61";
                if (method === "eth_signTypedData_v4")
                  return (
                    window as unknown as { requestReadPermit: (a: string, data: string) => Promise<string> }
                  ).requestReadPermit(...params);
                throw Error("Unsupported request");
              },
            },
          });
        }, signer.address);
        await page.goto(target);
        await page.locator(".live-terms,.live-empty[role=alert]").first().waitFor({ timeout: 90000 });
        assert(!(await page.locator(".live-empty[role=alert]").count()));
        console.log("Confirmed public terms", i);
        await page
          .getByRole("button", { name: "Connect test wallet", exact: true })
          .click({ timeout: 90000 });
        stage = "read " + i;
        const read = page.getByRole("button", { name: "Read my amounts" });
        await read.click();
        const start = performance.now();
        const hide = page.getByRole("button", { name: "Hide amounts", exact: true });
        await hide.first().or(page.locator(".live-feedback .error")).first().waitFor({ timeout: 220000 });
        if (rejected) throw Error("Unexpected permit shape");
        if (!(await hide.first().isVisible())) {
          const feedback = await page.locator(".live-feedback .error").innerText();
          console.log("UI feedback", feedback.slice(0, 110));
          throw Error("No private result");
        }
        const ms = Math.round(performance.now() - start);
        assert(signed.size === (i === 1 ? 1 : 2));
        const expected = i === 1 ? "8,820.00" : i === 4 ? "No allocation" : "10,000.00";
        stage = "values " + i;
        assert((await page.locator("body").innerText()).includes(expected));
        for (const width of [1440, 390, 360]) {
          await page.setViewportSize({ width, height: width === 1440 ? 940 : 844 });
          await page.evaluate(() => document.fonts.ready);
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        stage = "privacy " + i;
        await hide.first().click();
        await read.waitFor();
        assert(!(await page.locator("body").innerText()).includes(expected));
        await page.setViewportSize({ width: 1440, height: 940 });
        await page.getByRole("button", { name: "Disconnect", exact: true }).first().click();
        await page.getByRole("button", { name: "Connect test wallet", exact: true }).waitFor();
        assert(await page.evaluate(() => localStorage.length === 0 && sessionStorage.length === 0));
        console.log("Browser role", i, "signed reads, hide and disconnect passed", ms, "ms");
        const statement = {
          role: ["Buyer", "Supplier", "A", "B", "C"][i],
          ms,
          permits: count,
          contracts: signed.size,
        };
        if (i === 1 || i === 4) {
          stage = "same invoice, same advance " + i;
          signed.clear();
          target = origin + "/#/testnet/compare";
          await page.goto(target);
          await page.locator(".trial-grid").waitFor({ timeout: 90000 });
          await page.getByRole("button", { name: "Connect wallet", exact: true }).first().click();
          await page
            .getByRole("button", { name: "Check invoice access", exact: true })
            .click({ timeout: 90000 });
          const checked = page.locator(".trial-outcome");
          await checked.or(page.locator(".live-feedback .error")).first().waitFor({ timeout: 200000 });
          assert(
            !rejected &&
              signed.size === 1 &&
              signed.has(address.toLowerCase()) &&
              (await checked.isVisible()),
          );
          assert.equal(
            await checked.locator("strong").innerText(),
            i === 1 ? "Supplier access confirmed" : "Access denied as expected",
          );
          const handle = await checked.locator("code").innerText();
          assert(/^0x[0-9a-f]{64}$/i.test(handle));
          if (i === 1) {
            assert((await checked.innerText()).includes("8,820.00"));
            checkedHandle = handle;
          } else {
            assert.equal(handle, checkedHandle);
            assert(!(await checked.innerText()).includes("8,820.00"));
          }
          await page.evaluate(() => document.fonts.ready);
          await page
            .locator(".trial")
            .first()
            .screenshot({
              path: "cache/advance-" + i + ".png",
              animations: "disabled",
              mask: [checked.locator("b")],
              maskColor: "#194537",
            });
          await checked.getByRole("button").click();
          assert(!(await checked.count()));
          assert(!(await page.locator("body").innerText()).includes("8,820.00"));
          console.log("Same advance", i === 1 ? "supplier authorized" : "Desk C denied");
        }
        if (i !== 4) {
          stage = "comparison " + i;
          comparison = true;
          target = origin + "/#/testnet";
          await page.goto(target);
          await page.locator(".proof-check summary").waitFor({ timeout: 90000 });
          await page.getByRole("button", { name: "Connect wallet", exact: true }).click();
          await page.locator(".proof-check summary").click();
          await page.getByRole("button", { name: "Check my access", exact: true }).click();
          const outcome = page
            .locator(".live-feedback .notice")
            .filter({ hasText: i === 0 ? "Access confirmed" : "Access denied as expected" });
          await outcome.or(page.locator(".live-feedback .error")).first().waitFor({ timeout: 180000 });
          assert(!rejected && signed.has(info.probe.toLowerCase()) && (await outcome.isVisible()));
          console.log("Browser comparison", i === 0 ? "authorized" : "denied");
          if (i === 1) {
            await page.setViewportSize({ width: 1920, height: 1080 });
            await page.evaluate(async () => {
              await document.fonts.ready;
              window.scrollTo(0, 0);
            });
            await page.screenshot({ path: "evidence/browser-denial.png", animations: "disabled" });
          }
        }
        await page.close();
        results.push({ ...statement, probe: i === 1 ? "denied" : i === 0 ? "authorized" : undefined });
      }
      writeFileSync(
        "evidence/browser-wallet.json",
        JSON.stringify(
          {
            chainId: 97,
            vault: address,
            utc: new Date().toISOString(),
            browser: browser.version(),
            method:
              "Production web app in isolated Chrome contexts with an injected test provider. Real scoped signatures from disposable test accounts. Test provider disallows transactions. Values, hiding and disconnection checked.",
            widths: [1440, 390, 360],
            advanceCheck: {
              handle: checkedHandle,
              supplier: "authorized",
              deskC: "denied",
              scope:
                "First published invoice, same encrypted advance, independent signed read permits. The amount is omitted.",
            },
            results,
          },
          null,
          2,
        ) + "\n",
      );
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}
try {
  await run();
} catch (e) {
  console.error(
    "Live wallet test stopped at",
    stage,
    e instanceof Error ? e.name : "error",
    e instanceof Error ? e.stack?.match(/live-wallet\.ts:\d+/)?.[0] : "",
  );
  process.exitCode = 1;
}
