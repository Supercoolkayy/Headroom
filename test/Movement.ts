import assert from "node:assert/strict";
import { it } from "node:test";
import { network } from "hardhat";
it("partial transfer, revert, unsolicited excess and a reentrant token callback", async () => {
  const { viem, provider, fhevm } = await network.create("local");
  await provider.request({ method: "evm_increaseTime", params: [3600] });
  const clients = await viem.getWalletClients();
  const [b, s, a, c, d] = clients.map((x) => x.account.address);
  const cash = await viem.deployContract("AdversarialCash");
  const end = Number((await (await viem.getPublicClient()).getBlock()).timestamp) + 900;
  const v = await viem.deployContract("Vault", [cash.address, [b, s, a, c, d], end, end + 1]);
  const contractAddress = v.address;
  const who = { account: clients[2].account };
  await cash.write.mint([a, 100n]);
  await cash.write.mint([v.address, 8n]);
  const face = await fhevm.helpers.encryptUint32({ value: 1, contractAddress, userAddress: b });
  await v.write.propose([face.externalEuint32, face.inputProof]);
  await v.write.confirm([await v.read.supplierFace()], { account: clients[1].account });
  await cash.write.setOperator([v.address, end], who);
  const x = await fhevm.helpers.encryptUint64({ value: 100n, contractAddress, userAddress: a });
  const balance = async () =>
    fhevm.helpers.decryptUint64({
      euint64: (await v.read.statements([a]))[1],
      contractAddress,
      userAddress: a,
    });
  await cash.write.mode([60n, false]);
  await v.write.deposit([x.externalEuint64, x.inputProof], who);
  assert.equal(await balance(), 60n);
  assert(await cash.read.callbackBlocked());
  await cash.write.mode([40n, true]);
  await assert.rejects(v.write.withdraw(who));
  assert.equal(await balance(), 60n);
  await cash.write.mode([40n, false]);
  await v.write.withdraw(who);
  assert.equal(await balance(), 20n);
  await v.write.withdraw(who);
  assert.equal(await balance(), 0n);
  assert.equal(
    await fhevm.cleartextDb.readUint64({ euint64: await cash.read.confidentialBalanceOf([v.address]) }),
    8n,
  );
});
