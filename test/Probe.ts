import assert from "node:assert/strict";
import { it } from "node:test";
import { network } from "hardhat";
it("compares two private amounts and denies the second wallet", async () => {
  const { viem, fhevm, provider } = await network.create("local");
  await provider.request({ method: "evm_increaseTime", params: [3600] });
  const [a, b] = await viem.getWalletClients();
  const probe = await viem.deployContract("Probe");
  const contractAddress = probe.address,
    userAddress = a.account.address;
  const enc = (value: bigint) => fhevm.helpers.encryptUint64({ contractAddress, userAddress, value });
  const left = await enc(4n),
    right = await enc(7n);
  await probe.write.compare([left.externalEuint64, right.externalEuint64, left.inputProof, right.inputProof]);
  const euint64 = await probe.read.minimum([userAddress]);
  const read = (userAddress: typeof contractAddress) =>
    fhevm.helpers.decryptUint64({ contractAddress, userAddress, euint64 });
  assert.equal(await read(userAddress), 4n);
  await assert.rejects(read(b.account.address), (e) => {
    return /notallowed|not allowed|unauthorized|notauthorized|not authorized|not entitled|denied/i.test(
      String(e),
    );
  });
});
