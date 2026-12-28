import { test, expect } from "@playwright/test";
import { preview, type PreviewServer } from "vite";

let server: PreviewServer;
test.beforeAll(async () => {
  server = await preview({ preview: { port: 48734, strictPort: true } });
});
test.afterAll(async () => {
  await server?.close();
});
test("follow payroll through short payment and retry, then compare the guided invoices", async ({ page }) => {
  await page.goto("/#/judges");
  const click = async (name: string) => page.getByText(name, { exact: true }).first().click();
  await click("Desk A only");
  await expect(page.locator(".payroll-result")).toContainText("2,120");
  await click("Desks A + B");
  await expect(page.locator(".payroll-result")).toContainText("820");
  await click("Check the orders");
  await expect(page.locator(".tour-sheet")).toContainText("No allocation");
  await click("1,000");
  await expect(page.locator(".tour-sheet")).toContainText("980");
  await expect(page.locator(".tour-sheet")).toContainText("5,020");
  await click("Follow repayment");
  await expect(page.locator(".tour-sheet")).toContainText("9,900");
  await click("Add the missing 100");
  await click("Split payment");
  await click("Retry the split");
  await expect(page.locator(".tour-sheet")).toContainText("No one was paid twice");
  await click("See testnet evidence");
  await expect(page.locator(".tour-case-links")).toHaveCount(4);
  await expect(page.locator(".tour-cases a[href*='/testnet/public/']")).toHaveCount(3);
  const samples = page.getByText("Try sample", { exact: true });
  for (const [i, outcome] of ["No allocation", "980.00", "9,900.00"].entries()) {
    await samples.nth(i).click();
    await expect(page.locator("main")).toContainText(outcome);
    await page.goBack();
  }
  await click("Open Privacy Lab");
  await expect(page.locator(".pl-submit")).toHaveText("Verify privacy on BNB Chain");
});
test("Privacy Lab never presents a failed RPC read as a passing verification", async ({ page }) => {
  let probes = 0;
  await page.route("https://**", (route) => {
    probes++;
    return route.abort();
  });
  await page.goto("/#/privacy-lab");
  await expect(page.locator(".pl-submit")).toBeVisible();
  expect(probes).toBe(0);
  await page.locator(".pl-submit").click();
  await expect(page.getByRole("status")).toContainText("Check incomplete", { timeout: 20000 });
  expect(probes).toBeGreaterThan(0);
  await expect(page.locator("body")).not.toContainText("630 of 630 permissions matched");
  await expect(page.locator(".pl-submit")).toBeEnabled();
});
test("judge route and permission grid support narrow phones and desktop", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const route of ["judges", "judges/limit", "judges/repayment", "judges/proof", "privacy-lab", ""]) {
    await page.goto("/#/" + route);
    await page.locator("h1").first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440, 1100, 992, 820, 781, 768, 700, 560, 390, 360, 320]) {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 940 });
      const overlap = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overlap, route + " at " + width).toBeLessThanOrEqual(0);
      if (width === 1440 || width === 360)
        await page.screenshot({
          path: "test-results/tour/" + (route.replace("/", "-") || "home") + "-" + width + ".png",
          fullPage: true,
        });
    }
  }
  expect(errors).toEqual([]);
});
