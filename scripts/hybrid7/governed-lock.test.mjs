import assert from "node:assert/strict";
import test from "node:test";
import { generateCommittee } from "../committee/keys.mjs";
import { assertHybrid7Lock, assertNotFrozen, assertReadback, HYBRID6 } from "./governed-lock.mjs";

test("a governed lock is three keys at threshold two", () => {
  const members = generateCommittee();
  assert.deepEqual(assertHybrid7Lock(members), { length: 3, threshold: 2, immutable: false });
});

test("one key, two keys, and an unlabeled empty committee are refused", () => {
  const members = generateCommittee();
  assert.throws(() => assertHybrid7Lock(members.slice(0, 1)), /three keys/);
  assert.throws(() => assertHybrid7Lock(members.slice(0, 2)), /three keys/);
  assert.throws(() => assertHybrid7Lock([]), /three keys/);
});

test("an immutable lock must be explicit and empty", () => {
  assert.deepEqual(assertHybrid7Lock([], { immutable: true }), { length: 0, threshold: 1, immutable: true });
  assert.throws(() => assertHybrid7Lock(generateCommittee(), { immutable: true }), /explicit empty committee/);
});

test("hybrid-6 and a readback mismatch are refused", () => {
  assert.throws(() => assertNotFrozen(HYBRID6), /frozen/);
  assert.throws(() => assertReadback({ length: 3, threshold: 2 }, { length: 1, threshold: 1 }), /mismatch/);
  assert.equal(assertReadback({ length: 3, threshold: 2, immutable: false }, { length: 3, threshold: 2 }), true);
});
