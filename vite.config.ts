import { defineConfig } from "vite";
const headers = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
export default defineConfig({
  server: {
    headers,
    host: "127.0.0.1",
    fs: { deny: ["**/.env*", "**/.git/**", "**/.secrets/**", "**/.private/**", "**/scripts/**"] },
  },
  preview: { headers, host: "127.0.0.1", port: 48732, strictPort: true },
  worker: { format: "es" },
  build: { target: "esnext", sourcemap: false, chunkSizeWarningLimit: 1800 },
  optimizeDeps: { exclude: ["@zama-fhe/sdk", "@fhevm/sdk"] },
});
