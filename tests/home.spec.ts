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

test("home explains the product before asking for a wallet and routes back from both workspaces", async ({
  page,
}) => {
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url()));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("One invoice.");
  await expect(page.locator(".hero-text")).toContainText("Private invoice financing");
  await expect(page.locator(".hero-text")).toContainText("customer pays once");
  await expect(page.locator("video")).toHaveCount(0);
  expect(urls.every((u) => u.startsWith("http://127.0.0.1:48734/"))).toBeTruthy();
  expect(urls.some((u) => /walkthrough|deployment\.json|Live-|encrypt.worker/.test(u))).toBeFalsy();
  await page.getByRole("link", { name: "Open app" }).click();
  await expect(page).toHaveURL(/#\/demo$/);
  await expect(page.locator(".amount b")).toHaveText("8,820.00");
  await page.getByLabel("Headroom home").click();
  await page.getByRole("link", { name: "Explore testnet" }).click();
  await expect(page.getByText("Testnet workspace")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("HR-1048");
  await page.getByText("Back to guided example").click();
  await expect(page.getByText("Net advance")).toBeVisible();
});

test("invoice comparison changes only the sample, handles exact fit and respects keyboard navigation", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".mast").getByText("How it works").click();
  await expect(page.locator("#how-it-works")).toBeFocused();
  const values = page.locator(".sheet-row strong");
  await expect(values).toHaveText(["8,820", "180", "1,000"]);
  await page.getByRole("button", { name: "1,000", exact: true }).press("Enter");
  await expect(page.locator(".sheet-result")).toContainText("Exact fit");
  await expect(values).toHaveText(["9,800", "200", "0"]);
  await expect(page.locator(".sheet-legend")).toContainText("10,000 financed");
  await page.getByRole("button", { name: "2,000", exact: true }).click();
  await expect(values).toHaveText(["8,820", "180", "1,000"]);
  await page.locator(".foot-nav").getByText("FAQ").click();
  await page.getByText("What does the supplier pay?").click();
  await expect(page.locator("details[open] p")).toContainText("180");
  await page.getByText("What if the buyer pays late or in part?").click();
  await expect(page.locator("details[open]")).toHaveCount(1);
  await page.locator(".end-invite a").click();
  await expect(page.locator(".amount b")).toHaveText("8,820.00");
});

test("the local film opens on demand, plays where H.264 is supported and closes with Escape", async ({
  page,
}) => {
  await page.goto("/");
  await page.setViewportSize({ width: 620, height: 674 });
  const watch = page.getByRole("button", { name: /Watch video/ });
  await watch.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const film = page.locator("video");
  expect(await film.evaluate((v: HTMLVideoElement) => v.muted)).toBe(false);
  if (await film.evaluate((v: HTMLVideoElement) => v.canPlayType('video/mp4; codecs="avc1.640028"'))) {
    await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.duration)).toBe(180);
    await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
    for (const [time, caption] of [
      [38, "supplier has access"],
      [111, "receipt alone"],
    ] as const) {
      await film.evaluate((v: HTMLVideoElement, t) => {
        v.currentTime = t;
      }, time);
      await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(2);
      await expect(page.locator(".film-caption")).toContainText(caption);
    }
  }
  const track = await page.request.get("/walkthrough.vtt");
  const transcript = await track.text();
  expect(transcript.match(/-->/g)).toHaveLength(21);
  expect(transcript).toContain("00:02:55.000 --> 00:03:00.000");
  await page.keyboard.press("Escape");
  await expect(film).toHaveCount(0);
  await expect(watch).toBeFocused();
});

test("mobile menu, responsive headline, navigation and all illustration assets", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByText("Private by design.").waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [
    1920, 1440, 1280, 1024, 990, 820, 781, 768, 701, 700, 640, 620, 560, 559, 480, 430, 390, 360, 320,
  ]) {
    await page.setViewportSize({ width, height: width > 1100 ? 940 : 844 });
    const r = await page.evaluate(() => {
      const h = document.querySelector("h1");
      if (!h) throw Error("Heading missing");
      return [
        document.documentElement.scrollWidth - innerWidth,
        h.offsetHeight / Number.parseFloat(getComputedStyle(h).fontSize),
      ];
    });
    expect(r[0], String(width)).toBe(0);
    expect(r[1], String(width)).toBeLessThan(3.55);
  }
  await page.getByLabel("Open navigation").click();
  await page.getByRole("dialog").getByRole("button", { name: "Privacy", exact: true }).click();
  await expect(page.locator("#privacy")).toBeFocused();
  await page.locator("#privacy img").evaluate((img) => (img as HTMLImageElement).decode());
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByText("Compare the views").click();
  await expect(page.getByText("Net advance")).toBeVisible();
  expect(errors).toEqual([]);
});
