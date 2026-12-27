import { build, preview } from "vite";
import { chromium } from "@playwright/test";
import { resolve } from "node:path";
import type { Address, Hex } from "viem";

// Only the public account, target and encrypted inputs cross this boundary.
// The test signer stays in the Node process. Nothing here enters the site build.
export async function browserInput(contract: Address, account: Address) {
  const outDir = "cache/live-input";
  await build({
    logLevel: "error",
    build: {
      outDir,
      copyPublicDir: false,
      rollupOptions: {
        input: resolve("src/webCrypto.ts"),
        preserveEntrySignatures: "strict",
        output: { entryFileNames: "crypto.js" },
      },
    },
  });
  const server = await preview({
    build: { outDir },
    preview: { host: "127.0.0.1", port: 4176, strictPort: true, open: false },
  });
  try {
    const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
    try {
      const page = await browser.newPage();
      await page.goto("http://127.0.0.1:4176/crypto.js");
      const result = await page.evaluate(
        async ({ contract, account }) => {
          if (!crossOriginIsolated) throw Error("Browser isolation required");
          const path = "/crypto.js";
          const { browserSession } = await import(path);
          const ctx = browserSession({
            account: { address: account, type: "json-rpc" },
            chain: { id: 97 },
            getChainId: async () => 97,
            getAddresses: async () => [account],
          });
          try {
            const start = performance.now();
            const { encryptedValues, inputProof } = await ctx.sdk.encrypt({
              contractAddress: contract,
              userAddress: account,
              values: [
                { type: "euint64", value: 4n },
                { type: "euint64", value: 7n },
              ],
            });
            return {
              handles: encryptedValues as [Hex, Hex],
              proof: inputProof as Hex,
              ms: Math.round(performance.now() - start),
            };
          } finally {
            ctx.sdk.dispose();
          }
        },
        { contract, account },
      );
      return { ...result, browser: browser.version() };
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}
