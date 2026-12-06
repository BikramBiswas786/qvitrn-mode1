import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX, add, addUnchecked, sub } from "./amount.ts";

// L1 model, not a circuit execution. The Compact Uint<64> cast is separate.

test("L1 model: 0+0", () => {
  assert.equal(add(0n, 0n), 0n);
});

test("L1 model: 0+1", () => {
  assert.equal(add(0n, 1n), 1n);
});

test("L1 model: 1+1", () => {
  assert.equal(add(1n, 1n), 2n);
});

test("L1 model: MAX+0", () => {
  assert.equal(add(MAX, 0n), MAX);
});

test("L1 model: MAX+1 throws", () => {
  assert.throws(() => add(MAX, 1n), /overflow/);
});

test("L1 model: (MAX-1)+1 ok", () => {
  assert.equal(add(MAX - 1n, 1n), MAX);
});

test("L1 model: 5-5", () => {
  assert.equal(sub(5n, 5n), 0n);
});

test("L1 model: 5-6 throws", () => {
  assert.throws(() => sub(5n, 6n), /underflow/);
});

test("L1 model: sub 0", () => {
  assert.equal(sub(5n, 0n), 5n);
  assert.equal(sub(0n, 0n), 0n);
});

test("L1 model: removed-guard addUnchecked(MAX,1n) is not add", () => {
  assert.throws(() => add(MAX, 1n), /overflow/);
  assert.doesNotThrow(() => addUnchecked(MAX, 1n));
  assert.equal(addUnchecked(MAX, 1n), 0n);
});

test("L1 model: refuse negative", () => {
  assert.throws(() => add(-1n, 0n), /negative/);
  assert.throws(() => add(0n, -1n), /negative/);
  assert.throws(() => sub(-1n, 0n), /negative/);
  assert.throws(() => sub(0n, -1n), /negative/);
  assert.throws(() => addUnchecked(-1n, 1n), /negative/);
});

test("L1 model: refuse non-bigint", () => {
  assert.throws(() => add(1 as never, 1n), /bigint/);
  assert.throws(() => add(1n, 1 as never), /bigint/);
  assert.throws(() => sub(1 as never, 0n), /bigint/);
  assert.throws(() => sub(1n, 0 as never), /bigint/);
  assert.throws(() => addUnchecked(MAX, 1 as never), /bigint/);
});

test("L1 model: refuse amount > MAX", () => {
  assert.throws(() => add(0n, MAX + 1n), /uint64/);
  assert.throws(() => add(MAX + 1n, 0n), /uint64/);
  assert.throws(() => sub(MAX, MAX + 1n), /uint64/);
  assert.throws(() => sub(MAX + 1n, 0n), /uint64/);
  assert.throws(() => addUnchecked(0n, MAX + 1n), /uint64/);
});

test("L1 model: both operands at MAX overflow; equal balances subtract", () => {
  assert.throws(() => add(MAX, MAX), /overflow/);
  assert.equal(add(0n, MAX), MAX);
  assert.equal(sub(MAX, MAX), 0n);
  assert.equal(addUnchecked(MAX, MAX), MAX - 1n);
});
