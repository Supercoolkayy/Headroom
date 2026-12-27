import { test, expect } from "@playwright/test";
import { preview, type PreviewServer } from "vite";
let server: PreviewServer;
// Offline suite explicitly covers a fresh checkout before deployment.
// scripts/live-browser.ts exercises the production manifest without routing.
test.beforeEach(async ({ page }) => {
  await page.route("**/deployment.json", (route) =>
    route.fulfill({ json: { chainId: 97, factory: null, exampleVault: null, probe: null, receipts: [] } }),
  );
});
test.beforeAll(async () => {
  server = await preview({ preview: { port: 48734 } });
});
test.afterAll(async () => {
  await server?.close();
});
test("injected provider lifecycle, wrong network, account switch and refresh", async ({ page }) => {
  // This provider is confined to the test runner. No transaction or signature succeeds.
  await page.addInitScript(() => {
    const cb = new Map<string, () => void>();
    let chain = "0x1";
    const addr = "0x1111111111111111111111111111111111111111";
    Object.assign(window, {
      ethereum: {
        on: (event: string, fn: () => void) => cb.set(event, fn),
        removeListener: (event: string) => cb.delete(event),
        request: async ({ method }: { method: string }) => {
          if (method === "eth_chainId") return chain;
          if (method === "eth_requestAccounts" || method === "eth_accounts") return [addr];
          if (method === "wallet_switchEthereumChain") {
            chain = "0x61";
            cb.get("chainChanged")?.();
            return;
          }
          throw Error("No signing in this test");
        },
      },
      fire: () => cb.get("accountsChanged")?.(),
    });
  });
  await page.goto("/#/testnet");
  await page.getByText("Connect wallet", { exact: true }).click();
  await expect(page.getByText("Switch network", { exact: true })).toBeVisible();
  await page.getByText("Switch network", { exact: true }).click();
  await page.getByText("Connect wallet", { exact: true }).click();
  await expect(page.getByText("Disconnect", { exact: true })).toBeVisible();
  await page.evaluate(() => (window as unknown as { fire: () => void }).fire());
  await expect(page.getByText("Connect wallet", { exact: true })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("0x11111");
  await page.reload();
  expect(await page.evaluate(() => Object.keys(localStorage))).toHaveLength(0);
  await expect(page.getByText("Connect wallet", { exact: true })).toBeVisible();
});
test("phone navigation and an actual 200 percent CSS zoom", async ({ page }) => {
  await page.goto("/#/demo");
  await page.getByText("Net advance").waitFor();
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await page.evaluate(() => {
    document.documentElement.style.zoom = "1";
  });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByLabel("Account and navigation").click();
  await page.getByRole("dialog").getByText("Open testnet").click();
  await page.getByText("Connect wallet", { exact: true }).click();
  await expect(page.getByText(/No browser wallet/)).toBeVisible();
  await expect(page.locator("body")).not.toContainText("8,820");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
