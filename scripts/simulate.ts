import { readFileSync, writeFileSync } from "node:fs";
import { encodeDeployData, decodeAbiParameters, parseAbiParameters } from "viem";
import { p, check } from "./preflight.ts";
import { roles } from "./identities.ts";
const { blockNumber, blockHash } = await check();
const { abi, bytecode } = JSON.parse(
  readFileSync("artifacts/contracts/test/SponsorCheck.sol/SponsorCheck.json", "utf8"),
);
const results = [];
for (const [label, amount] of [
  ["positive", 70n],
  ["zero", 0n],
  ["insufficient", 101n],
] as const) {
  const data = encodeDeployData({ abi, bytecode, args: [amount] });
  try {
    const response = await p.call({ data, account: roles[0].address, blockNumber, gas: 15000000n });
    if (!response.data) throw Error("No return data");
    const handles = decodeAbiParameters(parseAbiParameters("bytes32,bytes32"), response.data);
    results.push({ label, handles });
    console.log(label, "returned handles and passed ACL checks");
  } catch (e) {
    const reason = String(e)
      .split("\n")
      .filter((x) => /Details:|reverted|Error:/.test(x))
      .map((x) => x.slice(0, 160))
      .join(" ");
    console.log(label, reason);
    process.exitCode = 1;
  }
}
writeFileSync(
  "evidence/simulation.json",
  JSON.stringify(
    {
      method: "eth_call only, no transactions, no persisted state or decrypted amounts",
      chainId: 97,
      blockNumber: String(blockNumber),
      blockHash,
      results,
    },
    null,
    2,
  ) + "\n",
);
