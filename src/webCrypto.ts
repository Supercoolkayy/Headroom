import { web } from "@zama-fhe/sdk/web";
import { session } from "./crypto.ts";
import { type WalletClient, parseAbi, type Address } from "viem";
import { publicReader, token } from "./chain.ts";
export function browserSession(wallet: WalletClient) {
  return session(publicReader(), wallet, web({ timeout: 120000 }));
}
export async function checkEncryption(wallet: WalletClient, account: Address) {
  const p = publicReader();
  if ((await p.getChainId()) !== 97 || (await wallet.getChainId()) !== 97) throw Error("Wrong network");
  const start = performance.now();
  const ctx = browserSession(wallet);
  try {
    const { encryptedValues, inputProof } = await ctx.sdk.encrypt({
      contractAddress: token,
      userAddress: account,
      values: [
        { type: "euint64", value: 1n },
        { type: "euint64", value: 2n },
      ],
    });
    const duration = Math.round(performance.now() - start);
    const abi = parseAbi(["function confidentialTransfer(address,bytes32,bytes) returns(bytes32)"]);
    for (const h of encryptedValues)
      await p.simulateContract({
        address: token,
        account,
        abi,
        functionName: "confidentialTransfer",
        args: [account, h, inputProof],
      });
    return duration;
  } finally {
    ctx.sdk.dispose();
  }
}
