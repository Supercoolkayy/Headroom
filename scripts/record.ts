import { chromium } from "@playwright/test";
import { preview } from "vite";
import { copyFileSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
const dir = "cache/record";
mkdirSync("submission", { recursive: true });
mkdirSync(dir, { recursive: true });
const server = await preview({ preview: { port: 48736 } });
const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
const frames: string[] = [];
const plan: string[] = [];
const captions: string[] = ["WEBVTT\n"];
const tick = (n: number) => new Date(n * 1000).toISOString().substring(11, 23);
try {
  let p = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: "reduce" });
  await p.goto("http://127.0.0.1:48736/#/demo");
  await p.getByText("Net advance").waitFor();
  await p.evaluate(() => document.fonts.ready);
  const role = async (i: number) => {
    await p.getByLabel("Switch view").selectOption(String(i));
  };
  const click = async (name: string) => p.getByRole("button", { name, exact: true }).click({ timeout: 8000 });
  const apply = async (name: string) => {
    await click(name);
    await click("Apply in example");
  };
  const shot = async (seconds: number, caption: string) => {
    const file = "still-" + plan.length + ".png";
    const start = frames.length;
    await p.evaluate(
      ({ caption, start }) => {
        const check = document.querySelector(".proof-check[open]");
        window.scrollTo(0, check ? Math.max(0, check.getBoundingClientRect().top + window.scrollY - 485) : 0);
        const e = document.createElement("div");
        e.id = "captions";
        Object.assign(e.style, {
          position: "fixed",
          bottom: "0",
          left: "0",
          width: "100%",
          height: "110px",
          padding: "15px 60px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "44px",
          color: "white",
          background: "#0b3425",
          fontSize: "25px",
          fontWeight: "500",
          zIndex: "1000",
        });
        const tag = document.createElement("span");
        tag.style.cssText = "color:#c2e5af;font:19px 'DM Mono',monospace;min-width:215px";
        tag.textContent =
          "HEADROOM  /  " +
          String(Math.floor(start / 60)).padStart(2, "0") +
          ":" +
          String(start % 60).padStart(2, "0");
        const line = document.createElement("span");
        line.style.width = "1260px";
        line.textContent = caption;
        e.append(tag, line);
        (document.querySelector("dialog[open]") || document.body).appendChild(e);
      },
      { caption, start },
    );
    await p.screenshot({ path: dir + "/" + file });
    await p.evaluate(() => document.getElementById("captions")?.remove());
    for (let j = 0; j < seconds; j++) frames.push("file '" + file + "'\nduration 1");
    captions.push(tick(start) + " --> " + tick(frames.length) + "\n" + caption + "\n");
    plan.push("| " + start + "–" + frames.length + " s | " + caption + " |");
  };
  await shot(
    8,
    "Alder needs cash before its invoice is due. Two funders can help without seeing each other’s share.",
  );
  await click("Guide");
  await click("Funding");
  await shot(7, "How does Headroom stop a third funder from buying more than remains?");
  await p.keyboard.press("Escape");
  await click("Replay from approval");
  await shot(
    10,
    "In this example, Fenwick approves a 10,000 invoice. Alder checks the encrypted amount before opening it to funders.",
  );
  await click("Review terms");
  await shot(
    7,
    "The funders agree on the order in advance. Each pays 98 today for 100 if the buyer pays in full.",
  );
  await click("Apply in example");
  await shot(
    8,
    "Each funding desk deposits 6,000. Submitting a request locks that desk’s funds until the batch closes.",
  );
  for (const i of [2, 3, 4]) {
    await apply("Review deposit");
    await click("Review request");
    await shot(
      i === 4 ? 6 : 8,
      i === 2
        ? "Desk A offers 5,880 today for a 6,000 share of the invoice."
        : i === 3
          ? "Desk B requests a 3,000 share. If the request fits, it will pay 2,940."
          : "Desk C asks for 2,000. It cannot see the other requests.",
    );
    await click("Apply in example");
  }
  await apply("Process batch");
  await shot(
    13,
    "Headroom checks each request against the encrypted balance. A and B both fit. Alder can withdraw 8,820 today and keeps a claim for 1,000.",
  );
  await click("See Desk C’s view");
  await shot(
    11,
    "C’s request must fit in full. It costs C nothing when it doesn’t fit, and the entire 6,000 deposit is available immediately.",
  );
  await click("Compare with public record");
  await shot(
    10,
    "The public record shows when the batch closed. The amounts and individual results stay private.",
  );
  await role(1);
  const deskPage = p;
  p = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: "reduce" });
  const report = JSON.parse(readFileSync("evidence/browser-wallet.json", "utf8"));
  const manifest = JSON.parse(readFileSync("dist/deployment.json", "utf8"));
  if (
    report.vault !== manifest.exampleVault ||
    !report.results.some((r: { probe?: string }) => r.probe === "denied")
  )
    throw Error("Repeat the signed browser check before recording.");
  const frame = readFileSync("evidence/browser-denial.png").toString("base64");
  await p.setContent(
    '<body style="margin:0"><img width="1920" height="1080" alt="Recorded testnet read denial" src="data:image/png;base64,' +
      frame +
      '"></body>',
  );
  await p.evaluate(() => document.images[0].decode());
  await shot(
    7,
    "On BNB testnet, the buyer decrypted the comparison result. A second wallet requested the same result and was denied.",
  );
  await p.goto("http://127.0.0.1:48736/#/testnet/public/" + manifest.exampleVault);
  await p.locator(".live-activity .timeline li").first().waitFor({ timeout: 90000 });
  await shot(
    7,
    "Here’s the first testnet vault. Each link opens a confirmed transaction on BscScan. The amounts stay encrypted.",
  );
  await p.close();
  p = deskPage;
  await apply("Review withdrawal");
  await click("Review as buyer");
  await shot(
    8,
    "Fenwick makes one payment for the whole invoice. The buyer cannot see how much each funder bought.",
  );
  await apply("Review deposit");
  await shot(
    7,
    "A partial payment would stay in Fenwick’s account in the vault. Here the full 10,000 is available.",
  );
  await apply("Review repayment");
  await shot(
    7,
    "The vault splits the payment. A receives 6,000, B receives 3,000 and Alder receives the last 1,000.",
  );
  await apply("Retry allocation");
  await shot(5, "Trying again leaves every balance unchanged.");
  await click("View supplier proceeds");
  await shot(
    8,
    "Alder withdrew 8,820 and can now take another 1,000. That brings the total to 9,820. Financing the invoice cost 180.",
  );
  await click("Try exact fit");
  await shot(
    10,
    "On a fresh invoice, only C’s request changes. This time C buys the remaining 1,000 for 980.",
  );
  const evidence = JSON.parse(readFileSync("evidence/local-cost.json", "utf8"));
  await shot(
    10,
    "Run pnpm model and pnpm test to check the results. Processing the batch locally used " +
      evidence.metrics.close.globalHCU.toLocaleString("en-US") +
      " HCU.",
  );
  await click("Compare with public record");
  await shot(
    8,
    "Addresses, timing and token wrapping can reveal clues. The buyer must register each invoice only once and pay it.",
  );
  await role(1);
  await shot(
    7,
    "Try the guided example. Switch roles to see who knows what, or choose “Replay from approval” to start again.",
  );
} finally {
  await browser.close();
  await server.close();
}
if (frames.length !== 180) throw Error("Wrong duration " + frames.length);
writeFileSync(dir + "/list.txt", [...frames, frames[179]].join("\n") + "\n");
writeFileSync(
  "submission/Captions.md",
  "# Guided example captions\n\n| Time | Caption |\n|---|---|\n" + plan.join("\n") + "\n",
);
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
    dir + "/list.txt",
    "-an",
    "-t",
    "180",
    "-vf",
    "fps=10",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "16",
    "-pix_fmt",
    "yuv420p",
    "-threads",
    "2",
    "-movflags",
    "+faststart",
    "submission/Headroom.mp4",
  ],
  { stdio: "inherit" },
);
copyFileSync("submission/Headroom.mp4", "public/walkthrough.mp4");
writeFileSync("public/walkthrough.vtt", captions.join("\n"));
console.log("Captured", plan.length, "screens. Check duration and dimensions in a video player.");
