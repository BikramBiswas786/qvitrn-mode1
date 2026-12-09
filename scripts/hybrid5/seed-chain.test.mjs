import test from "node:test";
import assert from "node:assert/strict";
import { accountOf, keyOf, pad32, publicRecord, scanForward, secretN } from "./seed-chain.mjs";

const seed = new Uint8Array(32).fill(0x11);
const contractId = new Uint8Array(32).fill(0x22);
const account = new Uint8Array(32).fill(0x44);
const hex = (bytes) => Buffer.from(bytes).toString("hex");

test("secret_1 matches the Compact runtime vector for a fake seed", () => {
  assert.equal(hex(secretN(seed, contractId, account, 1)), "4e6262b0a2f45671dc12c43075f152c78696f8dba8cf8a6e0e465592868593ea");
  assert.notDeepEqual(secretN(seed, contractId, account, 1), secretN(seed, contractId, account, 2));
  assert.throws(() => secretN(seed, contractId, account, 0), /n >= 1/);
  assert.throws(() => pad32(undefined), /string/);
});

test("scan forward finds the current commitment and does not return a preimage", () => {
  const live = hex(keyOf(contractId, account, secretN(seed, contractId, account, 4)));
  const found = scanForward(8, live, (n) => hex(keyOf(contractId, account, secretN(seed, contractId, account, n))));
  assert.equal(found, 4);
  assert.equal(scanForward(3, live, (n) => hex(keyOf(contractId, account, secretN(seed, contractId, account, n)))), null);
  const record = publicRecord({ tx: "ab".repeat(32), open: hex(seed), index: found });
  assert.deepEqual(record, { tx: "ab".repeat(32), index: 4 });
  assert.equal(JSON.stringify(record).includes(hex(seed)), false);
});

test("accountOf is stable", () => {
  assert.deepEqual(accountOf(seed), accountOf(new Uint8Array(32).fill(0x11)));
  assert.notDeepEqual(accountOf(seed), accountOf(new Uint8Array(32).fill(0x12)));
});
