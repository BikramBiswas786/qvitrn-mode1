import assert from "node:assert/strict";
import test from "node:test";
import { validateBatch, validateRecord } from "./evidence-schema.mjs";

const good = {
  tx: "00ab", contract: "f125cd8d", entryPoint: "spend", block: 1, hash: "aa",
  profile: "qvitrn-token-1", verifierVersion: "0.37.0", evidenceLevel: "L4", kind: "live", nonce: 1, account: "a",
};

test("accepts a live record", () => {
  assert.equal(validateRecord(good).ok, true);
});
test("rejects a missing profile", () => {
  const row = { ...good, profile: "" };
  assert.equal(validateRecord(row).ok, false);
});
test("rejects keygen claimed as a proof", () => {
  assert.ok(validateRecord({ ...good, kind: "keygen", claim: "proof" }).errors.includes("compile-is-not-proof"));
});
test("rejects a secret field", () => {
  assert.ok(validateRecord({ ...good, preimage: "11" }).errors.includes("secret-field"));
});
test("rejects a duplicate nonce", () => {
  assert.ok(validateBatch([good, { ...good }]).errors.includes("duplicate-nonce"));
});
test("rejects the wrong contract", () => {
  assert.ok(validateRecord(good, "aaaaaaaa").errors.includes("wrong-contract"));
});
