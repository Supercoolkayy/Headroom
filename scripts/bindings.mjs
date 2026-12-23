import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
mkdirSync("src/generated", { recursive: true });
mkdirSync("public/contracts", { recursive: true });
for (const name of ["Probe", "Registry", "Vault"]) {
  const { abi } = JSON.parse(readFileSync("artifacts/contracts/" + name + ".sol/" + name + ".json", "utf8"));
  writeFileSync("public/contracts/" + name + ".json", JSON.stringify(abi));
  writeFileSync("public/contracts/" + name + ".sol", readFileSync("contracts/" + name + ".sol"));
  writeFileSync(
    "src/generated/" + name + ".ts",
    "export const " + name + "=" + JSON.stringify(abi) + " as const;\n",
  );
}
