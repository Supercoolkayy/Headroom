import { test } from "node:test";
import assert from "node:assert/strict";
import { SessionFence } from "../src/identity.ts";
import { readFileSync } from "node:fs";
import { Vault } from "../src/generated/Vault.ts";
test("late private read cannot repopulate state after hide, reset or return", async () => {
  const gate = new SessionFence();
  for (const reason of ["hide", "disconnect", "switch", "expiry", "network", "back"]) {
    const ticket = gate.ticket();
    let shown: bigint | undefined;
    const pending = Promise.resolve(42n).then((value) => {
      if (ticket.current()) shown = value;
    });
    if (reason === "hide") gate.hide();
    else gate.reset();
    await pending;
    assert.equal(shown, undefined);
    assert.equal(ticket.sameAccount(), reason === "hide");
    assert(gate.ticket().current());
  }
});
test("business ABI carries handles, no clear amounts or allocation events", () => {
  for (const item of Vault) {
    if (item.type === "event") for (const x of item.inputs) assert.equal(x.type, "address");
    if (item.type === "function" && item.stateMutability === "nonpayable") {
      for (const x of item.inputs) assert(["bytes", "bytes32"].includes(x.type));
      assert.equal(item.outputs.length, 0);
    }
  }
  const source = readFileSync("contracts/Vault.sol", "utf8");
  assert(!source.includes("makePubliclyDecryptable"));
  assert(!/event (Paid|Filled|Rejected)/.test(source));
});
