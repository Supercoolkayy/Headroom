import { chromium } from "@playwright/test";
import { preview } from "vite";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
const dir = "cache/record";
mkdirSync("submission", { recursive: true });
mkdirSync(dir, { recursive: true });
const server = await preview({ preview: { port: 48736 } });
const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
const frames: string[] = [];
const plan: string[] = [];
try {
  let p = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: "reduce" });
  await p.goto("http://127.0.0.1:48736");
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
        window.scrollTo(0, 0);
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
          background: "#103a32",
          fontSize: "25px",
          fontWeight: "500",
          zIndex: "1000",
        });
        const tag = document.createElement("span");
        tag.style.cssText = "color:#b5dec9;font:19px 'DM Mono',monospace;min-width:215px";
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
    plan.push("| " + start + "–" + frames.length + " s | " + caption + " |");
  };
  await shot(8, "Can a third funder buy too much if no one can see what the first two bought?");
  await shot(
    7,
    "One buyer-approved invoice. Three independent desks. The supplier sees just the combined financing statement.",
  );
  await click("Replay from approval");
  await shot(
    10,
    "Fenwick approves 10,000. Alder checks the proposed face before opening funding. This walkthrough uses sample data.",
  );
  await click("Review terms");
  await shot(
    7,
    "The desks agree on priority before funding. Each pays 98 for a claim of 100, payable only if the buyer pays.",
  );
  await click("Apply in example");
  await shot(8, "Each desk prefunds its purchase. An order locks that desk’s credit until the batch closes.");
  for (const i of [2, 3, 4]) {
    await apply("Review deposit");
    await click("Review request");
    await shot(
      i === 4 ? 6 : 8,
      i === 2
        ? "Desk A requests 6,000. A full purchase would use 5,880."
        : i === 3
          ? "Desk B requests another 3,000. Its purchase costs 2,940."
          : "Desk C requests 2,000. It cannot inspect the other requests.",
    );
    await click("Apply in example");
  }
  await apply("Process batch");
  await shot(
    13,
    "A and B receive their full claims. Alder can withdraw 8,820 today. The remaining 1,000 depends on repayment.",
  );
  await role(4);
  await shot(
    11,
    "C receives no allocation. The purchase costs zero. Its 6,000 can be withdrawn without waiting for the buyer.",
  );
  await click("Compare with public record");
  await shot(
    10,
    "An observer sees that the batch ran. This sample record has no fabricated transactions or block numbers.",
  );
  await role(1);
  const deskPage = p;
  p = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: "reduce" });
  await p.goto("http://127.0.0.1:48736/#/testnet");
  await p.getByText("Local permission tests").click({ timeout: 15000 });
  await shot(
    7,
    "The local contract tests also ask a second wallet to decrypt a protected output. The local permission check rejects it.",
  );
  await p.getByText("Local permission tests").click();
  await p.getByText("BNB testnet simulation").click();
  await shot(
    7,
    "A BSC node ran 45 calls across 13 temporary blocks. A funded deployment and signed testnet reads remain outstanding.",
  );
  await p.close();
  p = deskPage;
  await apply("Review withdrawal");
  await role(0);
  await shot(8, "One buyer funds the face value. The buyer cannot inspect what each desk bought.");
  await apply("Review deposit");
  await shot(7, "A short deposit would stay with the buyer. Here the full 10,000 is available.");
  await apply("Review repayment");
  await shot(
    7,
    "The vault credits 6,000 to A, 3,000 to B and 1,000 to Alder. No claim becomes cash before full funding.",
  );
  await apply("Retry allocation");
  await shot(5, "A second settlement changes no balances.");
  await role(1);
  await shot(
    8,
    "Alder withdrew 8,820 and can now take 1,000 more. Total proceeds are 9,820 after the 180 financing cost.",
  );
  await click("Try exact fit");
  await shot(10, "A fresh payable changes only C’s request. This time 1,000 fits exactly and costs 980.");
  const evidence = JSON.parse(readFileSync("evidence/local-cost.json", "utf8"));
  await shot(
    10,
    "Rerun pnpm model and pnpm test. The local three-desk close measured " +
      evidence.metrics.close.globalHCU.toLocaleString("en-US") +
      " HCU.",
  );
  await click("Compare with public record");
  await shot(
    8,
    "Addresses, timing and public wraps can reveal clues. The buyer must register each payable honestly and pay it.",
  );
  await role(1);
  await shot(
    7,
    "Open the guided example and switch views. Choose Replay from approval to run the whole process yourself.",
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
console.log("Captured", plan.length, "screens. Check duration and dimensions in a video player.");
