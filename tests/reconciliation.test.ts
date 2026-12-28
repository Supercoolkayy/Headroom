import { test } from "node:test";
import assert from "node:assert/strict";
import { concatHex, createPublicClient, custom, toHex, toFunctionSelector, type Address } from "viem";
import { bscTestnet } from "viem/chains";
import { privateRead, type Terms } from "../src/bookchain.ts";

// Exercise the actual viem request encoding offline. Each block returns a
// different sentinel handle, so an unpinned read cannot pass by coincidence.
const address = (n: number): Address => toHex(n, { size: 20 });
const t = {
  address: address(10),
  people: [address(1), address(2), address(3), address(4), address(5)],
  phase: 3,
} as const satisfies Pick<Terms, "address" | "people" | "phase">;
const statements = toFunctionSelector("statements(address)");

function fixture() {
  const tags: string[] = [];
  const client = createPublicClient({
    chain: bscTestnet,
    transport: custom({
      async request({ method, params }) {
        assert.equal(method, "eth_call");
        const [{ data }, tag] = params;
        tags.push(tag);
        const marker = toHex(tag === "latest" ? 9 : 1, { size: 32 });
        return data.startsWith(statements) ? concatHex(Array(8).fill(marker)) : marker;
      },
    }),
  });
  const reader = {
    async decrypt(_contract: Address, handles: string[]) {
      return handles.map((h) => BigInt(h));
    },
  };
  return { client, tags, reader };
}

test("historical statements, payment, advance and balance all use one explicit archive block", async () => {
  for (const [role, expectedCalls] of [4, 4, 2, 2, 2].entries()) {
    const { client, tags, reader } = fixture();
    const result = await privateRead(client, t, role, reader, 42n);
    assert.deepEqual(tags, Array(expectedCalls).fill("0x2a"));
    assert.equal(result.cash, 1n);
    assert.equal(result.wallet, role === 1 ? undefined : 1n);
    if (role <= 1) assert.equal(result.paid, true);
    if (role === 1) assert.equal(result.advance, 1n);
  }
});

test("current browser reads still use latest and subsequent activity cannot change historical results", async () => {
  const { client, tags, reader } = fixture();
  const before = await privateRead(client, t, 2, reader, 42n);
  const current = await privateRead(client, t, 2, reader);
  const after = await privateRead(client, t, 2, reader, 42n);
  assert.deepEqual(tags, ["0x2a", "0x2a", "latest", "latest", "0x2a", "0x2a"]);
  assert.deepEqual(after, before);
  assert.equal(current.wallet, 9n);
  assert.equal(after.wallet, 1n);
});
