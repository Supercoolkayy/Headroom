import { strict as assert } from "node:assert";
import { before, describe, it } from "node:test";
import { network } from "hardhat";
import { writeFileSync, mkdirSync } from "node:fs";
import { toHex, zeroHash, zeroAddress, type Hex } from "viem";
import { U, Book, randomCases, CAP } from "../src/model.ts";

// biome-ignore lint/correctness/usePlaywrightValidDescribeCallback: node:test supports asynchronous suites.
describe("Headroom • encrypted vault", async () => {
  const { viem, fhevm, provider } = await network.create("local");
  const client = await viem.getPublicClient();
  const wallets = await viem.getWalletClients();
  const people = wallets.map((w) => w.account.address);
  const who = (i: number) => ({ account: wallets[i].account });
  const addTime = async (n: number) => {
    await provider.request({ method: "evm_increaseTime", params: [n] });
    await provider.request({ method: "evm_mine" });
  };
  await addTime(3600);
  const token = await viem.deployContract("LocalCash");
  const registry = await viem.deployContract("Registry", [token.address]);
  const times = async () => Number((await client.getBlock()).timestamp);
  let serial = 0;
  const metrics: Record<string, unknown> = {};
  async function cost(label: string, hash: Hex) {
    const { gasUsed, status } = await client.getTransactionReceipt({ hash });
    assert.equal(status, "success");
    const { globalHCU, maxHCUDepth } = await fhevm.computeTransactionHCU(hash);
    metrics[label] = { gas: Number(gasUsed), globalHCU, maxHCUDepth };
    console.log(label, metrics[label]);
    assert(globalHCU <= 20000000 && maxHCUDepth <= 5000000);
  }
  async function create() {
    const key = toHex(++serial, { size: 32 }),
      t = await times();
    const args = [key, people[1], [people[2], people[3], people[4]], t + 900, t + 1200] as const;
    await registry.write.create(args);
    const address = await registry.read.vaults([BigInt(serial - 1)]);
    const v = await viem.getContractAt("Vault", address);
    const input = (i: number, value: bigint, contractAddress = address) => ({
      contractAddress,
      userAddress: people[i],
      value,
    });
    async function lots(i: number, value: bigint, contractAddress = address) {
      const { externalEuint32, inputProof } = await fhevm.helpers.encryptUint32(
        input(i, value, contractAddress),
      );
      return [externalEuint32, inputProof] as const;
    }
    async function cash(i: number, value: bigint) {
      const { externalEuint64, inputProof } = await fhevm.helpers.encryptUint64(input(i, value));
      return [externalEuint64, inputProof] as const;
    }
    const read = async (i: number, h: Hex, contractAddress = address) =>
      h === zeroHash
        ? 0n
        : fhevm.helpers.decryptUint64({ euint64: h, userAddress: people[i], contractAddress });
    const statement = (i: number) => v.read.statements([people[i]]);
    const check = async (i: number, slot: number, expected: bigint) =>
      assert.equal(await read(i, (await statement(i))[slot]), expected, "role " + i + " slot " + slot);
    const approve = async (i: number) => token.write.setOperator([address, (await times()) + 5000], who(i));
    const deposit = async (i: number, value: bigint) => {
      await approve(i);
      return v.write.deposit(await cash(i, value), who(i));
    };
    const request = async (i: number, value: bigint) => v.write.request(await lots(i, value), who(i));
    const open = async (value = 100n) => {
      await v.write.propose(await lots(0, value));
      await v.write.confirm([await v.read.supplierFace()], who(1));
    };
    return { address, v, args, lots, cash, read, statement, check, approve, deposit, request, open };
  }
  before(async () => {
    for (const i of [0, 2, 3, 4]) await token.write.mint([people[i], 2000000n * U]);
  });
  it("matches the reference, credits only real cash, retries and drains to zero", async () => {
    const { address, v, open, read, statement, deposit, request, check } = await create();
    await open();
    assert.equal(await read(1, await v.read.supplierFace()), 10000n * U);
    const model = new Book(100n);
    model.open();
    const balances = async () => {
      for (let i = 0; i < 5; i++) {
        await check(i, 1, model.cash[i]);
        await check(i, 2, model.withdrawn[i]);
        if (model.stage === "closed") {
          await check(i, 6, model.claim[i]);
          await check(i, 7, model.credited[i]);
        }
      }
    };
    const wallet = async (i: number) =>
      read(i, await token.read.confidentialBalanceOf([people[i]]), token.address);
    const start = await wallet(2);
    const actions = [];
    for (const i of [4, 3, 2]) {
      const h = await deposit(i, 6000n * U);
      if (i === 4) await cost("deposit", h);
      model.deposit(i, 6000n * U);
      await check(i, 0, 6000n * U);
      const qty = [0n, 0n, 60n, 30n, 20n][i];
      const orderHash = await request(i, qty);
      model.order(i, qty);
      const receipt = await client.getTransactionReceipt({ hash: orderHash });
      actions.push(
        receipt.logs
          .filter((l) => l.address.toLowerCase() === address.toLowerCase())
          .map((l) => [l.topics[0], l.data]),
      );
      await assert.rejects(v.write.withdraw(who(i)));
      assert.equal(await v.read.advance(), zeroHash);
    }
    assert.equal(start - (await wallet(2)), 6000n * U);
    assert.deepEqual(actions[0], actions[2]);
    await cost("close", await v.write.close(who(6)));
    model.close();
    await balances();
    assert.equal(await read(1, await v.read.advance()), 8820n * U);
    await assert.rejects(v.write.close());
    await assert.rejects(v.write.cancel());
    await assert.rejects(v.write.settle());
    await cost("withdraw", await v.write.withdraw(who(1)));
    model.withdraw(1);
    await v.write.withdraw(who(4));
    model.withdraw(4);
    await deposit(0, 9900n * U);
    model.deposit(0, 9900n * U);
    await addTime(1250);
    await cost("settle", await v.write.settle(who(6)));
    model.settle();
    await balances();
    assert.equal(await read(0, await v.read.payment()), 0n);
    await deposit(0, 125n * U);
    model.deposit(0, 125n * U);
    for (let n = 0; n < 2; n++) {
      await v.write.settle();
      model.settle();
      await balances();
      assert.equal(await read(1, await v.read.payment()), 1n);
    }
    for (let i = 0; i < 5; i++) {
      await v.write.withdraw(who(i));
      model.withdraw(i);
      await check(i, 1, 0n);
    }
    await v.write.withdraw(who(1));
    await balances();
    assert.equal((await wallet(2)) - start, 120n * U);
    assert.equal(
      await fhevm.cleartextDb.readUint64({ euint64: await token.read.confidentialBalanceOf([address]) }),
      0n,
    );
    assert.equal((await statement(4))[6].length, 66);
    mkdirSync("evidence", { recursive: true });
    writeFileSync(
      "evidence/local-cost.json",
      JSON.stringify({ chain: 31337, kind: "Hardhat FHEVM cleartext plugin", metrics }, null, 2) + "\n",
    );
  });
  it("rejects duplicate keys under changed terms, wrong roles, token, clocks, caller and contract bindings, malformed proofs and replay", async () => {
    const { args, v, lots, approve, cash } = await create();
    const key = toHex(998, { size: 32 });
    await assert.rejects(registry.write.create([args[0], people[5], args[2], args[3] + 1, args[4]]));
    await assert.rejects(registry.write.create([key, people[1], args[2], args[3], args[4]], who(5)));
    for (const a of [people[0], people[2], zeroAddress])
      await assert.rejects(registry.write.create([key, a, args[2], args[3], args[4]]));
    await assert.rejects(registry.write.create([key, people[1], args[2], args[4], args[3]]));
    await assert.rejects(viem.deployContract("Registry", [people[4]]));
    const bad = await lots(1, 50n);
    await assert.rejects(v.write.propose(bad));
    await assert.rejects(v.write.propose(bad, who(1)));
    await assert.rejects(v.write.propose(await lots(0, 50n, registry.address)));
    const good = await lots(0, 100n);
    await assert.rejects(v.write.propose([good[0], "0x01"]));
    await assert.rejects(v.write.propose([good[0], "0x"]));
    await v.write.propose(good);
    await assert.rejects(v.write.propose(good));
    await assert.rejects(v.write.confirm([zeroHash], who(1)));
    await v.write.confirm([await v.read.supplierFace()], who(1));
    await assert.rejects(v.write.withdraw(who(5)));
    const proof = await cash(2, 1n);
    await assert.rejects(v.write.deposit(proof, who(2)));
    await approve(2);
    await v.write.deposit(proof, who(2));
    await assert.rejects(v.write.deposit(proof, who(2)));
    await token.write.setOperator([v.address, 0], who(2));
    await assert.rejects(v.write.deposit(await cash(2, 2n), who(2)));
    await v.write.cancel(who(1));
    await v.write.withdraw(who(2));
  });
  it("isolates every role and historical handles, including aggregate and unauthenticated access", async () => {
    const { v, open, read, deposit, request, statement, check } = await create();
    await open();
    const outputs: [number, Hex][] = [
      [0, await v.read.buyerFace()],
      [1, await v.read.supplierFace()],
    ];
    for (let i = 2; i < 5; i++) {
      await deposit(i, 6000n * U);
      outputs.push([i, (await statement(i))[1]]);
      await request(i, [0n, 0n, 60n, 30n, 10n][i]);
    }
    await v.write.close();
    await check(4, 6, 1000n * U);
    await check(4, 5, 980n * U);
    outputs.push([1, await v.read.advance()], [1, (await statement(1))[6]]);
    for (const i of [2, 3, 4]) for (const j of [3, 5, 6]) outputs.push([i, (await statement(i))[j]]);
    for (const [owner, h] of outputs) {
      assert.notEqual(h, zeroHash);
      await read(owner, h);
      for (let i = 0; i < 6; i++)
        if (i !== owner)
          await assert.rejects(
            read(i, h),
            /notallowed|not allowed|unauthorized|notauthorized|not authorized|not entitled|denied/i,
          );
    }
    await assert.rejects(fhevm.helpers.decryptPublicUint64({ euint64: outputs[0][1] }));
  });
  it("fails closed for oversized inputs, stale approvals and late or missing desks", async () => {
    const { v, args, open, deposit, request, check, lots } = await create();
    await open(4294967295n);
    await deposit(2, 2n ** 64n - 1n);
    await check(2, 0, 0n);
    await deposit(2, CAP);
    await check(2, 0, 0n);
    await deposit(2, 100n * U);
    await request(2, 4294967295n);
    await assert.rejects(request(2, 1n));
    await assert.rejects(deposit(2, U));
    await assert.rejects(v.write.close());
    await assert.rejects(v.write.cancel());
    const late = await lots(3, 1n);
    await provider.request({ method: "evm_setNextBlockTimestamp", params: [args[3]] });
    await provider.request({ method: "evm_mine" });
    await assert.rejects(v.write.request(late, who(3)));
    await v.write.close(who(5));
    await check(2, 1, 100n * U);
    await check(2, 6, 0n);
    await check(1, 6, 0n);
  });
  for (const [n, sample] of [
    ...randomCases(12),
    { face: 100n, orders: [] as bigint[], funds: [0n, 0n, 0n] },
    { face: 100n, orders: [60n, 30n, 11n], funds: [6000n * U, 6000n * U, 6000n * U] },
    { face: 1n, orders: [1n, 1n, 0n], funds: [97n * U, 98n * U, 0n] },
  ].entries()) {
    it("differential allocation " + (n + 1), async () => {
      const { face, orders, funds } = sample;
      const { v, open, deposit, request, check } = await create();
      const book = new Book(face);
      book.open();
      await open(face);
      for (const i of [3, 4, 2]) {
        const q = orders[i - 2];
        if (q === undefined) continue;
        const amount = funds[i - 2];
        await deposit(i, amount);
        book.deposit(i, amount);
        await request(i, q);
        book.order(i, q);
      }
      await addTime(1000);
      book.close(true);
      await v.write.close(who(5));
      for (const i of [1, 2, 3, 4]) {
        await check(i, 1, book.cash[i]);
        await check(i, 6, book.claim[i]);
        if (i !== 1) await check(i, 5, book.debit[i]);
      }
    });
  }
});
