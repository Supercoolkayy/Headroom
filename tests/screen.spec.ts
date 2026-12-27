import { test, expect, type Page } from "@playwright/test";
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
async function switchTo(page: Page, id: number) {
  await page.getByLabel("Switch view").selectOption(String(id));
}
async function apply(page: Page, name: string) {
  await page.getByRole("button", { name, exact: true }).click();
  await page.getByText("Apply in example").click();
}
test("role comparison, financial loop, exact fit and shortfall", async ({ page }) => {
  await page.goto("/#/demo");
  await expect(page.locator(".amount b")).toHaveText("8,820.00");
  await apply(page, "Review withdrawal");
  await switchTo(page, 4);
  await expect(page.locator(".badge")).toHaveText("No allocation");
  await expect(page.locator(".amount b")).toHaveText("6,000.00");
  await page.getByText("Compare with public record").click();
  await expect(page.locator("body")).not.toContainText(/1,000|8,820|6,000|0\.00|No allocation/);
  await switchTo(page, 0);
  await apply(page, "Review deposit");
  await apply(page, "Review repayment");
  await apply(page, "Retry allocation");
  await expect(page.getByRole("status")).toContainText("no balances");
  await switchTo(page, 1);
  await expect(page.locator(".amount b")).toHaveText("1,000.00");
  await page.getByText("Try exact fit").click();
  await expect(page.locator(".badge")).toHaveText("Allocated");
  await expect(page.locator(".amount b")).toHaveText("5,020.00");
  await page.getByText("Try shortfall").click();
  await expect(page.locator(".attention").first()).toHaveText("100.00");
  await apply(page, "Review top-up");
  await apply(page, "Review repayment");
  await switchTo(page, 1);
  await expect(page.locator(".amount b")).toHaveText("1,000.00");
});
test("approval through batch, register, keyboard, empty results and mode boundary", async ({ page }) => {
  await page.goto("/#/demo");
  await page.getByText("Replay from approval").click();
  await apply(page, "Review terms");
  for (let i = 0; i < 3; i++) {
    await apply(page, "Review deposit");
    await apply(page, "Review request");
  }
  await apply(page, "Process batch");
  await expect(page.locator(".amount b")).toHaveText("8,820.00");
  await page.getByText("Review withdrawal").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByText("All receivables").click();
  await page.getByRole("searchbox").fill("unknown");
  await expect(page.getByText("No matching receivables.")).toBeVisible();
  await page.getByRole("button", { name: "New payable" }).click();
  await page.getByText("Approve sample payable").click();
  await page.getByText("Open testnet").first().click();
  await expect(page.locator("body")).not.toContainText("HR-");
  await expect(page.getByText("Testnet workspace")).toBeVisible();
  await page.goBack();
  await expect(page.getByText("HR-1048", { exact: true })).toBeVisible();
});
test("responsive statements, keyboard and disconnected public route", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  page.on("requestfailed", (r) => {
    if (r.url().includes("wasm")) errors.push("WASM request failed");
  });
  await page.goto("/#/demo");
  for (const width of [1440, 1280, 1024, 768, 390, 360, 720, 320]) {
    await page.setViewportSize({ width, height: width > 900 ? 960 : width === 720 ? 480 : 844 });
    for (const id of [1, 4, 0, 5]) {
      await switchTo(page, id);
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, width + " role " + id).toBeLessThanOrEqual(0);
      if ([1440, 390, 360, 720].includes(width))
        await page.screenshot({ path: "test-results/shots/" + width + "-" + id + ".png", fullPage: true });
    }
  }
  await page.goto("/#/testnet/public/0x0000000000000000000000000000000000000001");
  await expect(page.getByRole("heading", { name: "Public record" })).toBeVisible();
  expect(await page.content()).not.toMatch(/8,820|6,000|1000\.00|HR-1048|No allocation/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Public record" })).toBeVisible();
  expect(errors).toEqual([]);
});
