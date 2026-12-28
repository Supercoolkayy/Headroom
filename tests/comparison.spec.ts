import { test, expect } from "@playwright/test";
import { type PreviewServer, preview } from "vite";
import { padHex, toFunctionSelector, zeroHash } from "viem";
import { readFileSync } from "node:fs";
import { token } from "../src/chain";
const probe = JSON.parse(readFileSync("evidence/probe-live.json", "utf8"));
let server: PreviewServer;
test.beforeAll(async () => {
  server = await preview({ preview: { port: 48734, strictPort: true } });
});
test.afterAll(async () => {
  await server?.close();
});

// The offline fixture has no funded account and no signing method.
// A working comparison or decryption is never simulated here.
test("testnet comparison blocks invalid inputs, refuses zero gas and clears on wallet change", async ({
  page,
}) => {
  await page.route("**/deployment.json", (route) =>
    route.fulfill({
      json: {
        chainId: 97,
        factory: "0x1111111111111111111111111111111111111111",
        exampleVault: "0x2222222222222222222222222222222222222222",
        probe: probe.address,
        receipts: [{ label: "compare", hash: probe.hash }],
      },
    }),
  );
  await page.route("https://**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204 });
    const { method, id, params } = req.postDataJSON();
    let result: string | undefined;
    if (method === "eth_chainId") result = "0x61";
    else if (method === "eth_getBalance") result = "0x0";
    else if (method === "eth_getCode") result = "0x60";
    else if (method === "eth_call") {
      const selector = params[0].data.slice(0, 10);
      if (selector === toFunctionSelector("asset()")) result = padHex(token);
      else if (selector === toFunctionSelector("buyer()"))
        result = padHex("0x3333333333333333333333333333333333333333");
      else if (selector === toFunctionSelector("minimum(address)")) result = zeroHash;
    }
    expect(result).toBeDefined();
    await route.fulfill({ json: { id, jsonrpc: "2.0", result } });
  });
  await page.addInitScript(() => {
    const listeners = new Map<string, () => void>();
    const requests: string[] = [];
    Object.assign(window, {
      ethereum: {
        on: (name: string, cb: () => void) => listeners.set(name, cb),
        removeListener: (name: string) => listeners.delete(name),
        request: async ({ method }: { method: string }) => {
          if (method === "eth_chainId") return "0x61";
          if (method === "eth_accounts" || method === "eth_requestAccounts")
            return ["0x4444444444444444444444444444444444444444"];
          requests.push(method);
          throw Error("No signing in this test");
        },
      },
      finishTrial: () => {
        listeners.get("accountsChanged")?.();
        return requests;
      },
    });
  });
  await page.goto("/#/testnet/compare");
  const first = page.getByLabel("First number");
  const second = page.getByLabel("Second number");
  const submit = page.getByRole("button", { name: "Encrypt and review fee" });
  await expect(first).toBeDisabled();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
      1,
    );
  }
  await page.getByRole("button", { name: "Connect to compare" }).click();
  await expect(page.getByRole("button", { name: "Check invoice access" })).toBeEnabled();
  await page.getByRole("button", { name: "Read my minimum" }).click();
  await expect(page.getByText(/no comparison for this address/)).toBeVisible();
  await second.fill("0");
  for (const invalid of ["-1", "1.2", "000", "1000000", "6e3"]) {
    await first.fill(invalid);
    await expect(submit).toBeDisabled();
  }
  await first.fill("916284");
  await submit.click();
  await expect(page.getByText(/need test tBNB/)).toBeVisible();
  expect(
    await page.evaluate(() => (window as unknown as { finishTrial: () => string[] }).finishTrial()),
  ).toEqual([]);
  await expect(first).toHaveValue("");
  await expect(first).toBeDisabled();
  expect(await page.content()).not.toContain("916284");
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
});
