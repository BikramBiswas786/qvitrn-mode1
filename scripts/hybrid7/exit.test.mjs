import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { exitRecord } from "./exit.mjs";

test("an exit pass requires the fungible balance to be zero", () => {
  const burned = exitRecord({
    address: "ab".repeat(32),
    deployTx: "cd".repeat(32),
    exitTx: "ef".repeat(32),
    balanceAfter: "1",
    receiptId: "11".repeat(32),
  });
  assert.equal(burned.status, "fail");
  const done = exitRecord({
    address: "ab".repeat(32),
    deployTx: "cd".repeat(32),
    exitTx: "ef".repeat(32),
    balanceAfter: "0",
    receiptId: "11".repeat(32),
  });
  assert.equal(done.status, "pass");
  assert.match(done.note, /No other contract can read it until Midnight confirms that feature/);
  assert.equal(done.secrets, "none");
});

test("hybrid-7 keeps the exit receipt on this contract", () => {
  const src = readFileSync(new URL("../../contracts/qvitrn-hybrid-7.compact", import.meta.url), "utf8");
  assert.match(src, /export circuit exit\(/);
  assert.match(src, /exitReceipt\.insert/);
  assert.match(src, /not confirmed/);
});
