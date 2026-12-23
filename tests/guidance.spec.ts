import { expect, type Page, test } from "@playwright/test";
import { type PreviewServer, preview } from "vite";

let server: PreviewServer;
test.beforeAll(async () => {
  server = await preview({ preview: { port: 48734, strictPort: true } });
});
test.afterAll(async () => {
  await server?.close();
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const switchView = (page: Page, role: number) => page.getByLabel("Switch view").selectOption(String(role));
const deposit = (page: Page) => page.getByLabel(/Add cUSDCMock/);
const amount = (page: Page) => page.locator(".amount b");

async function apply(page: Page, action: string) {
  await button(page, action).click();
  const review = page.getByRole("dialog");
  await review.getByRole("button", { name: "Apply in example", exact: true }).click();
  await expect(review).toHaveCount(0);
}

async function openFunding(page: Page) {
  await page.goto("/#/demo");
  await button(page, "Replay from approval").click();
  await apply(page, "Review terms");
  await expect(page.getByLabel("Switch view")).toHaveValue("2");
}

test("mobile review keeps edits on Escape and a cancelled invoice releases unused cash", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openFunding(page);
  const review = button(page, "Review deposit");
  for (const invalid of ["0", "0.0000001", "10000001"]) {
    await deposit(page).fill(invalid);
    await expect(review).toBeDisabled();
  }
  await deposit(page).fill("241.123456");
  await review.press("Enter");
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("241.123456");
  expect(await modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.keyboard.press("Escape");
  await expect(review).toBeFocused();
  await expect(deposit(page)).toHaveValue("241.123456");
  await apply(page, "Review deposit");
  await expect(amount(page)).toHaveText("241.123456");
  await switchView(page, 1);
  await apply(page, "Cancel payable");
  await switchView(page, 2);
  await expect(page.locator(".badge")).toHaveText(/cancelled/i);
  await expect(button(page, "Review request")).toHaveCount(0);
  await expect(amount(page)).toHaveText("241.123456");
  await apply(page, "Review withdrawal");
  await expect(amount(page)).toHaveText("0.00");
  await expect(button(page, "Review withdrawal")).toHaveCount(0);
});

test("one custom request stays locked until cutoff and leaves no private figures in public view", async ({
  page,
}) => {
  await openFunding(page);
  await deposit(page).fill("1473.25");
  await apply(page, "Review deposit");
  const face = page.getByLabel(/Requested face/);
  await face.fill("1550");
  await expect(button(page, "Review request")).toBeDisabled();
  await face.fill("1500");
  await button(page, "Review request").click();
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("1,500.00");
  await expect(modal).toContainText("1,470.00");
  await modal.getByRole("button", { name: "Apply in example", exact: true }).click();
  await switchView(page, 2);
  await expect(button(page, "Review request")).toHaveCount(0);
  await expect(button(page, "Withdraw credit")).toHaveCount(0);
  await expect(button(page, "Review withdrawal")).toHaveCount(0);
  await switchView(page, 1);
  await expect(button(page, "Cancel payable")).toHaveCount(0);
  await apply(page, "Skip to cutoff and process");
  await expect(amount(page)).toHaveText("1,470.00");
  await expect(page.getByRole("main")).toContainText("8,500.00");
  await switchView(page, 2);
  await expect(amount(page)).toHaveText("3.25");
  await switchView(page, 5);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/public record/i);
  const privateValues = /1,?473\.25|1,?470\.00|1,?500\.00|8,?500\.00|\b3\.25\b/;
  expect(await page.content()).not.toMatch(privateValues);
  expect(page.url()).not.toMatch(privateValues);
});

test("a partial top-up remains in the buyer's vault until the last payment clears", async ({ page }) => {
  await page.goto("/#/demo");
  await button(page, "Try shortfall").click();
  await deposit(page).fill("25");
  await apply(page, "Review top-up");
  await expect(page.getByRole("main")).toContainText("9,925.00");
  await expect(page.getByRole("main")).toContainText("75.00");
  await expect(button(page, "Review repayment")).toHaveCount(0);
  await switchView(page, 1);
  await expect(amount(page)).toHaveText("0.00");
  await expect(button(page, "Review withdrawal")).toHaveCount(0);
  await switchView(page, 0);
  await deposit(page).fill("75");
  await apply(page, "Review top-up");
  await apply(page, "Review repayment");
  await switchView(page, 1);
  await expect(amount(page)).toHaveText("1,000.00");
  await apply(page, "Review withdrawal");
  await expect(amount(page)).toHaveText("0.00");
  await expect(page.getByRole("main")).toContainText("9,820.00");
});

test("a visitor can follow the invoice without finding the role selector or signing in", async ({ page }) => {
  await page.setViewportSize({ width: 620, height: 674 });
  await page.goto("/#/demo");
  const guide = button(page, "Guide");
  await guide.click();
  await expect(page.getByRole("dialog")).toContainText("Get paid early");
  await button(page, "Funding").click();
  await expect(page.getByRole("dialog")).toContainText("Funding is closed");
  await page.keyboard.press("Escape");
  await expect(guide).toBeFocused();
  await page.getByText("How are these amounts calculated?").click();
  await expect(page.locator(".formula")).toContainText("9,820.00 if paid in full");
  await apply(page, "Review withdrawal");
  await expect(button(page, "Review as buyer")).toBeInViewport({ ratio: 0.99 });
  await button(page, "Review as buyer").click();
  await apply(page, "Review deposit");
  await apply(page, "Review repayment");
  await button(page, "View supplier proceeds").click();
  await expect(amount(page)).toHaveText("1,000.00");
  await apply(page, "Review withdrawal");
  await button(page, "See Desk C’s view").click();
  await expect(page.locator(".badge")).toHaveText("No allocation");
  await button(page, "Compare with public record").click();
  await expect(page.locator("body")).not.toContainText(/9,820|1,000|6,000|8,820|No allocation/);
  await button(page, "Back to guided example").click();
  await page.getByLabel("Account and navigation").click();
  await page.getByRole("dialog").getByText("Reset example").click();
  await button(page, "Keep working").click();
  await expect(page.locator(".badge")).toHaveText("No allocation");
  await page.getByLabel("Account and navigation").click();
  await page.getByRole("dialog").getByText("Reset example").click();
  await button(page, "Reset now").click();
  await expect(amount(page)).toHaveText("8,820.00");
});

test("top-up guidance preserves the edited request and prevents cumulative over-deposits", async ({
  page,
}) => {
  await openFunding(page);
  await deposit(page).fill("100");
  await apply(page, "Review deposit");
  const request = page.getByLabel(/Requested face/);
  await request.fill("200");
  await expect(button(page, "Review request")).toBeDisabled();
  await expect(page.getByText(/96.00 more than your balance/)).toBeVisible();
  await page.locator("summary").filter({ hasText: "Add funds" }).click();
  await expect(deposit(page)).toHaveValue("96.00");
  await deposit(page).fill("10000000");
  await expect(button(page, "Review deposit")).toBeDisabled();
  await expect(page.getByRole("alert")).toContainText("9,999,900.00");
  await deposit(page).fill("96");
  await apply(page, "Review deposit");
  await expect(request).toHaveValue("200");
  await expect(button(page, "Review request")).toBeEnabled();
  await apply(page, "Review request");
  await expect(page.getByLabel("Switch view")).toHaveValue("3");
});
