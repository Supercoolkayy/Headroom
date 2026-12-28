// Record the production app. Testnet frames require a complete live verification.
// No participant keys or browser wallet are loaded here.
import { strict as assert } from "node:assert";
import { chromium, type Page, type Locator } from "@playwright/test";
import { preview } from "vite";
import { existsSync, mkdirSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
const origin = "http://127.0.0.1:48736/";
const out = "cache/pitch";
mkdirSync(out, { recursive: true });
const cues: [number, string][] = JSON.parse(readFileSync("scripts/cues.json", "utf8"));
const shots: { time: number; file: string }[] = [];
const tick = (time: number) => new Date(time * 1000).toISOString().slice(11, 23);
const textAt = (s: number) => cues.filter(([at]) => at <= s).at(-1)?.[1] ?? "";
const timecode = (s: number) => tick(s).slice(3, 8);
const manifest = JSON.parse(readFileSync("dist/deployment.json", "utf8"));
const proof = JSON.parse(readFileSync("evidence/browser-wallet.json", "utf8"));
const labels = [
  "The cash gap",
  "Privacy Lab",
  "The agreement",
  "The advance",
  "The limit",
  "Testnet record",
  "Repayment",
  "Exact fit",
  "The boundary",
  "Try it",
];
const starts = [0, 21, 45, 62, 82, 109, 119, 147, 157, 167];
const titleAt = (s: number) => labels[starts.findLastIndex((n) => n <= s)];
async function capture() {
  const server = await preview({
    preview: { port: 48736, host: "127.0.0.1", strictPort: true, open: false },
  });
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 720 },
      deviceScaleFactor: 4 / 3,
      reducedMotion: "reduce",
    });
    const frame = await browser.newPage({
      viewport: { width: 1440, height: 810 },
      deviceScaleFactor: 4 / 3,
      reducedMotion: "reduce",
    });
    await frame.goto(origin);
    await frame.evaluate(() => document.fonts.ready);
    await frame.evaluate(() => {
      const screen = document.createElement("img");
      screen.id = "pitch-screen";
      document.body.replaceChildren(screen);
      const style = document.createElement("style");
      style.textContent =
        "body{margin:0;background:#fffdf7}#pitch-screen{width:1440px;height:720px;display:block}.sub{display:flex;align-items:center;gap:36px;background:#0a362a;color:#fffef4;height:90px;padding:0 52px;font:500 21px/1.28 'Inter Variable',sans-serif;letter-spacing:-.012em}.chapter{color:#ceefaf;font:15px/1.45 'DM Mono',monospace;text-transform:uppercase;flex:0 0 214px;border-right:1px solid #67947c}.chapter b{display:block;font:500 17px/1.4 'Inter Variable',sans-serif;color:white;text-transform:none}.rail{position:fixed;left:0;bottom:0;height:3px;background:#c9ef9f}";
      document.head.append(style);
    });
    const go = async (route: string, visible: string) => {
      await page.goto(origin + "#/" + route);
      await page.locator(visible).first().waitFor({ timeout: 90000 });
      await page.evaluate(() => {
        scrollTo(0, 0);
        return document.fonts.ready;
      });
    };
    const button = (name: string) => page.getByRole("button", { name, exact: true }).first();
    const click = async (name: string) => button(name).click({ timeout: 12000 });
    const apply = async (name: string) => {
      await click(name);
      await click("Apply in example");
    };
    const shot = async (time: number, focus?: Locator, source: Page = page) => {
      if (focus) await focus.scrollIntoViewIfNeeded();
      await source.evaluate(() => document.fonts.ready);
      const image = await source.screenshot({ type: "png", animations: "disabled" });
      const caption = textAt(time);
      console.log(time, titleAt(time));
      const file = "screen-" + String(time).padStart(3, "0") + ".png";
      await frame.evaluate(
        async ({ image, caption, time, chapter, stamp }) => {
          const screen = document.getElementById("pitch-screen") as HTMLImageElement;
          screen.src = "data:image/png;base64," + image;
          await screen.decode();
          for (const node of document.querySelectorAll(".sub,.rail")) node.remove();
          const line = document.createElement("div");
          line.className = "sub";
          const part = document.createElement("div");
          part.className = "chapter";
          part.textContent = "Headroom  /  " + stamp;
          const heading = document.createElement("b");
          heading.textContent = chapter;
          part.append(heading);
          const speech = document.createElement("div");
          speech.textContent = caption;
          line.append(part, speech);
          const progress = document.createElement("div");
          progress.className = "rail";
          progress.style.width = (time / 180) * 100 + "%";
          document.body.append(line, progress);
          await document.fonts.ready;
          if (speech.scrollHeight > 82 || screen.naturalWidth !== 1920)
            throw Error("Unexpected screen or caption dimensions");
        },
        { image: image.toString("base64"), caption, time, chapter: titleAt(time), stamp: timecode(time) },
      );
      await frame.screenshot({ path: out + "/" + file, animations: "disabled" });
      shots.push({ time, file });
    };
    const at = async (selector: string, top = 30) => {
      await page
        .locator(selector)
        .first()
        .evaluate(
          (el, padding) =>
            window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - padding)),
          top,
        );
    };
    await go("judges", ".payroll-toggle");
    await click("Desk A only");
    await shot(0);
    await at(".tour-editorial", 84);
    await shot(8);
    await click("Desks A + B");
    await shot(13);
    await go("judges/limit", ".tour-choice");
    await shot(16);
    await go("privacy-lab", ".pl-submit");
    await shot(21);
    await click("Verify privacy on BNB Chain");
    await at("#lab-results", 8);
    await shot(25);
    await page.getByText("630 of 630 permissions matched", { exact: true }).waitFor({ timeout: 105000 });
    await at("#lab-results", 8);
    await shot(29);
    assert(
      proof.advanceCheck?.supplier === "authorized" &&
        proof.advanceCheck.deskC === "denied" &&
        proof.vault === manifest.exampleVault,
    );
    await page.locator(".pl-jump").click();
    await page.locator(".signed-pair img").first().waitFor();
    await page
      .locator(".signed-pair img")
      .evaluateAll((els) => Promise.all(els.map((el) => (el as HTMLImageElement).decode())));
    await page.getByText("The live check returned this same reference.", { exact: true }).waitFor();
    await page.locator(".signed-pair").evaluate((el) => el.scrollIntoView({ block: "center" }));
    await shot(37);
    await go("demo", ".amount");
    await click("Replay from approval");
    await shot(45);
    await click("Review terms");
    await shot(49);
    await click("Apply in example");
    await shot(53);
    await apply("Review deposit");
    await click("Review request");
    await shot(58);
    await click("Apply in example");
    await apply("Review deposit");
    await click("Review request");
    await shot(62);
    await click("Apply in example");
    await apply("Review deposit");
    await apply("Review request");
    await apply("Process batch");
    await at(".amount", 245);
    await shot(67);
    await go("judges/payroll", ".payroll-toggle");
    await click("Desk A only");
    await shot(72);
    await click("Desks A + B");
    await shot(76);
    await go("judges/limit", ".tour-choice");
    await shot(82);
    await at(".tour-editorial", 90);
    await shot(91);
    await go("demo/desk", ".amount");
    await at(".amount", 238);
    await shot(101);
    await click("Compare with public record");
    await shot(106);
    await go("testnet/public/" + manifest.exampleVault, ".live-activity .timeline li");
    assert((await page.locator("a[href*='testnet.bscscan.com/tx/']").count()) >= 18);
    await at(".live-activity", 45);
    await shot(109);
    await go("judges/repayment", ".tour-sheet");
    await shot(119);
    await click("Add the missing 100");
    await shot(125);
    await click("Split payment");
    await shot(129);
    await click("Retry the split");
    await shot(139);
    await go("demo/short", ".amount");
    await apply("Review top-up");
    await apply("Review repayment");
    await click("View supplier proceeds");
    assert.equal(await page.locator(".amount b").innerText(), "1,000.00");
    await apply("Review withdrawal");
    await at(".amount", 235);
    await shot(142);
    await go("judges/limit", ".tour-choice");
    await shot(147);
    await click("1,000");
    await shot(151);
    await go("demo/fit", ".amount");
    await at(".amount", 220);
    await shot(154);
    await go("judges/proof", ".tour-cases");
    await at(".tour-cases", 12);
    await shot(157);
    await go("judges", ".tour-tabs");
    await shot(167);
    await go("privacy-lab", ".pl-submit");
    await shot(171);
    await go("", ".landscape");
    await page.locator(".landscape").evaluate((el) => (el as HTMLImageElement).decode());
    await shot(175);
    assert(cues.every(([time]) => shots.some((s) => s.time === time)));
    writeFileSync(out + "/sequence.json", JSON.stringify(shots));
  } finally {
    await browser.close();
    await server.close();
  }
}
if (!process.argv.includes("--encode-only")) await capture();
if (process.argv.includes("--capture-only")) process.exit(0);
const sequence: { time: number; file: string }[] = JSON.parse(readFileSync(out + "/sequence.json", "utf8"));
let playlist = "";
for (const [i, { time, file }] of sequence.entries()) {
  assert(/^screen-\d{3}\.png$/.test(file));
  const duration = (sequence[i + 1]?.time ?? 180) - time;
  assert(duration > 0 && Number.isInteger(duration));
  playlist += "file '" + file + "'\nduration " + duration + "\n";
}
playlist += "file '" + sequence.at(-1)?.file + "'\n";
writeFileSync(out + "/list.txt", playlist);
const voice = process.env.HEADROOM_NARRATION;
if (voice && !existsSync(voice)) throw Error("Narration missing");
const publish = process.argv.includes("--replace") && !!voice;
const movie = out + "/Headroom.mp4";
execFileSync(
  ffmpeg.path,
  [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    out + "/list.txt",
    // Leave room for the final AAC packet so the container ends with the 180 s picture.
    ...(voice
      ? ["-i", voice, "-af", "aresample=48000,apad,atrim=end_sample=8638464", "-c:a", "aac", "-b:a", "160k"]
      : ["-an"]),
    "-t",
    "180",
    "-vf",
    "fps=15",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "16",
    "-pix_fmt",
    "yuv420p",
    "-threads",
    "3",
    "-movflags",
    "+faststart",
    movie,
  ],
  { stdio: "inherit" },
);
const vtt =
  "WEBVTT\n\n" +
  cues.map(([s, t], i) => tick(s) + " --> " + tick(cues[i + 1]?.[0] ?? 180) + "\n" + t + "\n").join("\n");
writeFileSync(out + "/walkthrough.vtt", vtt);
if (publish) {
  copyFileSync(movie, "public/walkthrough.mp4");
  copyFileSync(movie, "submission/Headroom.mp4");
  writeFileSync("public/walkthrough.vtt", vtt);
  writeFileSync(
    "submission/Captions.md",
    "# Walkthrough captions\n\n| Start | Caption |\n| --- | --- |\n" +
      cues.map(([s, t]) => "| " + timecode(s) + " | " + t + " |").join("\n") +
      "\n",
  );
}
console.log("Encoded", movie, publish ? "and updated the narrated release" : "for review only");
