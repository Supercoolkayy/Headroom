import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 120000,
  use: {
    actionTimeout: 12000,
    channel: process.platform === "win32" ? "chrome" : undefined,
    baseURL: "http://127.0.0.1:48734",
    viewport: { width: 1440, height: 960 },
    trace: "off",
  },
});
