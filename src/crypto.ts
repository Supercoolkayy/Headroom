import { MemoryStorage, ZamaSDK } from "@zama-fhe/sdk";
import { createConfig } from "@zama-fhe/sdk/viem";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import type { Address, Hex, PublicClient, WalletClient } from "viem";
export function session(
  publicClient: PublicClient,
  walletClient: WalletClient,
  relayer: Parameters<typeof createConfig>[0]["relayers"][number],
) {
  const config = createConfig({
    publicClient,
    walletClient,
    chains: [bscTestnet],
    relayers: { 97: relayer },
    storage: new MemoryStorage(),
    permitTTL: 1,
    telemetry: "off",
  });
  const sdk = new ZamaSDK(config);
  const encrypt = async (
    contractAddress: Address,
    userAddress: Address,
    value: bigint,
    type: "euint32" | "euint64",
  ) => {
    const result = await sdk.encrypt({ contractAddress, userAddress, values: [{ type, value }] });
    return [result.encryptedValues[0], result.inputProof] as const;
  };
  const decrypt = async (contractAddress: Address, handles: Hex[]) => {
    if (!(await sdk.permits.hasPermit([contractAddress]))) await sdk.permits.grantPermit([contractAddress]);
    const values = await sdk.decryption.decryptValues(
      handles.map((encryptedValue) => ({ contractAddress, encryptedValue })),
    );
    return handles.map((h) => {
      const value = values[h] ?? values[h.toLowerCase() as Hex];
      if (typeof value !== "number" && typeof value !== "bigint") throw Error("Incomplete private result");
      return BigInt(value);
    });
  };
  return { encrypt, decrypt, sdk };
}
