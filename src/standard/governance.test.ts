// L1 model. Not a circuit test.
import assert from "node:assert/strict";
import test from "node:test";
import { allowsOneKey, checkCommittee } from "./governance.ts";

test("mode A empty committee", () => {
  assert.deepEqual(checkCommittee(0, 1).mode, "A");
});
test("mode B two of two", () => {
  assert.equal(checkCommittee(2, 2).ok, true);
});
test("refuse length 1", () => {
  assert.equal(checkCommittee(1, 1).ok, false);
});
test("refuse threshold 0", () => {
  assert.equal(checkCommittee(2, 0).reason, "threshold-0");
});
test("refuse threshold above length", () => {
  assert.equal(checkCommittee(2, 3).reason, "threshold-above-length");
});
test("refuse threshold 1 with length 2", () => {
  assert.equal(checkCommittee(2, 1).reason, "threshold-1");
});
test("removed guard: one-key helper is not the check", () => {
  assert.equal(checkCommittee(1, 1).ok, false);
  assert.equal(allowsOneKey(1, 1), true);
});
