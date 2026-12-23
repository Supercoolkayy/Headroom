import fhevm from "@fhevm/hardhat-plugin-v3";
import viem from "@nomicfoundation/hardhat-viem";
import nodeTest from "@nomicfoundation/hardhat-node-test-runner";
import verify from "@nomicfoundation/hardhat-verify";
import { defineConfig, configVariable } from "hardhat/config";
import { createRequire } from "node:module";
const compiler = {
  version: "0.8.30",
  path: createRequire(import.meta.url).resolve("solc/soljson.js"),
  settings: { optimizer: { enabled: true, runs: 200 }, viaIR: true, evmVersion: "cancun" },
};
export default defineConfig({
  plugins: [viem, nodeTest, verify, fhevm],
  solidity: { profiles: { default: compiler, production: compiler } },
  networks: {
    local: { type: "edr-simulated", chainType: "l1", chainId: 31337 },
    bscTestnet: {
      type: "http",
      chainId: 97,
      url: process.env.BSC_RPC_URL ?? "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
    },
  },
  verify: { etherscan: { apiKey: configVariable("ETHERSCAN_API_KEY") } },
});
