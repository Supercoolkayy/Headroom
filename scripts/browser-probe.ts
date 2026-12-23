import { build, preview } from "vite";
import { chromium } from "@playwright/test";
import { roles } from "./identities.ts";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
// Production Vite build of the actual browser integration, isolated from the shipped app.
await build({
  build: {
    outDir: "cache/browser",
    rollupOptions: {
      input: resolve("src/webCrypto.ts"),
      preserveEntrySignatures: "strict",
      output: { entryFileNames: "probe.js" },
    },
  },
});
const server = await preview({ build: { outDir: "cache/browser" }, preview: { port: 4175, open: false } });
const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
try {
  const page = await browser.newPage();
  page.on("requestfailed", (r) => console.log("Failed:", new URL(r.url()).origin, r.failure()?.errorText));
  page.on("pageerror", (e) => console.log("Page error", e.name, e.message.slice(0, 180)));
  page.on("console", (e) => {
    if (e.type() === "error") console.log(e.text().slice(0, 170));
  });
  let workers = 0;
  page.on("worker", () => {
    workers++;
  });
  await page.route("**/favicon.ico", (route) => route.fulfill({ status: 204 }));
  await page.goto("http://127.0.0.1:4175/probe.js");
  const result = await page.evaluate(async (address) => {
    try {
      const path = "/probe.js";
      const { checkEncryption } = await import(path);
      // Only the public address is used. No signing method or private key enters Chromium.
      const ms = await checkEncryption(
        {
          account: { address, type: "json-rpc" },
          chain: { id: 97 },
          getChainId: async () => 97,
          getAddresses: async () => [address],
        },
        address,
      );
      return { ms, isolated: crossOriginIsolated };
    } catch (e) {
      const messages = [];
      let error = e;
      for (let n = 0; error instanceof Error && n < 5; n++) {
        messages.push(error.message.slice(0, 170));
        error = error.cause;
      }
      return { messages };
    }
  }, roles[0].address);
  console.log(result, workers);
  if (result.ms)
    writeFileSync(
      "evidence/browser-probe.json",
      JSON.stringify(
        {
          method: "2 SDK euint64 inputs + 2 sponsor eth_call transfers, no writes",
          chainId: 97,
          utc: new Date().toISOString(),
          browser: browser.version(),
          workers,
          ...result,
        },
        null,
        2,
      ) + "\n",
    );
  else process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
