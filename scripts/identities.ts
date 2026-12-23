import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import type { Hex } from "viem";
const path = ".secrets/chain97.json";
mkdirSync(".secrets", { recursive: true, mode: 0o700 });
if (!existsSync(path))
  writeFileSync(
    path,
    JSON.stringify({
      keys: Array.from({ length: 5 }, () => generatePrivateKey()),
      register: Array.from({ length: 3 }, () => "0x" + randomBytes(32).toString("hex")),
    }),
    { flag: "wx", mode: 0o600 },
  );
const data = JSON.parse(readFileSync(path, "utf8"));
export const roles = data.keys.map((k: Hex) => privateKeyToAccount(k)) as ReturnType<
  typeof privateKeyToAccount
>[];
export const register = data.register as Hex[];
if (import.meta.main)
  console.table(
    roles.map(({ address }, i) => ({ role: ["Buyer / deployer", "Supplier", "A", "B", "C"][i], address })),
  );
