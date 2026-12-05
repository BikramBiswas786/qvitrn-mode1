import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { dummyReason, assertRealSecret } from "./dummy-guard.ts";

test("the published 0x07 vector is refused", () => {
  assert.equal(dummyReason("07".repeat(32)), "published test vector");
  assert.equal(dummyReason("0x" + "07".repeat(32)), "published test vector");
  assert.throws(() => assertRealSecret("07".repeat(32), "keys.secret"), /refusing keys\.secret: published test vector/);
});

test("repeated bytes and short patterns are refused", () => {
  for (const byte of ["00", "01", "ff", "aa", "42"]) assert.match(dummyReason(byte.repeat(32)), /pattern|vector/);
  assert.match(dummyReason("dead".repeat(16)), /repeating 2-byte/);
  assert.match(dummyReason("deadbeef".repeat(8)), /repeating 4-byte/);
  assert.match(dummyReason("0123456789abcdef".repeat(4)), /repeating 8-byte/);
});

test("small integers and counters are refused", () => {
  assert.match(dummyReason("00".repeat(31) + "01"), /mostly zero/);
  assert.match(dummyReason("00".repeat(31) + "02"), /mostly zero/);
  const counting = Buffer.from(Array.from({ length: 32 }, (_, i) => i)).toString("hex");
  assert.equal(dummyReason(counting), "counting sequence");
});

test("wrong length is refused", () => {
  assert.equal(dummyReason("ab".repeat(31)), "not 32 bytes");
});

test("random 32-byte secrets pass", () => {
  for (let i = 0; i < 2000; i += 1) {
    const s = randomBytes(32);
    assert.equal(dummyReason(s), null);
    assert.equal(assertRealSecret(s.toString("hex")), s.toString("hex"));
  }
});

test("the error never contains the value", () => {
  const value = "07".repeat(32);
  try {
    assertRealSecret(value, "x");
    assert.fail("should throw");
  } catch (error) {
    assert.ok(!String(error.message).includes(value));
  }
});
