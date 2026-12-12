import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { pad, start, view, witness } from "./lib/circuit-session.mjs";
import { COMPACT_SKIP, hasCompact, skipUnless } from "./lib/tools.mjs";

const built = existsSync(new URL("../managed/approval7/contract/index.js", import.meta.url));
const skip = built ? false : skipUnless(hasCompact, COMPACT_SKIP);

if (!built && !skip) {
  const compiled = spawnSync(
    "compact",
    ["compile", "--skip-zk", "contracts/qvitrn-approval-7.compact", "managed/approval7"],
    { stdio: "inherit" },
  );
  assert.equal(compiled.status, 0);
}

const { Contract, pureCircuits, ledger } = skip
  ? { Contract: null, pureCircuits: { seatOf: () => null }, ledger: null }
  : await import("../managed/approval7/contract/index.js");

const s0 = pad("seat-0");
const s1 = pad("seat-1");
const s2 = pad("seat-2");
const outsider = pad("outsider");
const hashA = pad("key-hash-a");
const hashB = pad("key-hash-b");
const k0 = pureCircuits.seatOf(s0);
const k1 = pureCircuits.seatOf(s1);
const k2 = pureCircuits.seatOf(s2);

function witnesses(left, right) {
  return { leftSecret: witness(left), rightSecret: witness(right) };
}

function tagOf(ctx) {
  return Buffer.from(view(ledger, ctx).proofTag).toString("hex");
}

function seatsOf(ctx) {
  const book = view(ledger, ctx);
  return [book.seat0, book.seat1, book.seat2].map((seat) => Buffer.from(seat).toString("hex")).join();
}

async function boot() {
  return start(Contract, witnesses(s0, s1), [k0, k1, k2]);
}

test("the constructor fixes three distinct seats and refuses an empty or repeated seat", { skip }, async () => {
  const contract = new Contract(witnesses(s0, s1));
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad(""), k1, k2),
    /empty seat/,
  );
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), k0, k0, k2),
    /same seat/,
  );
  const { ctx } = await boot();
  const book = view(ledger, ctx);
  assert.equal(book.seatThreshold, 2n);
  assert.equal(book.seatCount, 3n);
  assert.equal(book.approvalCounter, 0n);
  assert.equal(tagOf(ctx), Buffer.from(pad("ec-snark")).toString("hex"));
  assert.equal(Buffer.from(book.seat0).toString("hex"), Buffer.from(k0).toString("hex"));
  assert.notEqual(Buffer.from(book.seat0).toString("hex"), Buffer.from(book.seat1).toString("hex"));
  assert.equal(typeof contract.circuits.enroll, "undefined");
  assert.equal(typeof contract.circuits.reset, "undefined");
});

test("one seat, a repeated seat, an outsider, and an empty hash are refused", { skip }, async () => {
  const { ctx } = await boot();
  const one = new Contract(witnesses(s0, s0));
  const stranger = new Contract(witnesses(s0, outsider));
  const blank = new Contract(witnesses(s0, s1));
  const swapped = new Contract(witnesses(s1, s0));
  await assert.rejects(() => one.circuits.approve(ctx, 0n, 0n, hashA, 0n), /same seat|auth/);
  await assert.rejects(() => stranger.circuits.approve(ctx, 0n, 1n, hashA, 0n), /auth/);
  await assert.rejects(() => blank.circuits.approve(ctx, 0n, 1n, pad(""), 0n), /empty hash/);
  await assert.rejects(() => swapped.circuits.approve(ctx, 0n, 1n, hashA, 0n), /auth/);
  await assert.rejects(() => blank.circuits.approve(ctx, 0n, 3n, hashA, 0n), /seat/);
  assert.equal(view(ledger, ctx).approvalCounter, 0n);
  assert.equal(tagOf(ctx), Buffer.from(pad("ec-snark")).toString("hex"));
});

test("each pair records a hash, leaves the seats fixed, and does not change the proof tag", { skip }, async () => {
  const session = await boot();
  let ctx = session.ctx;
  const before = tagOf(ctx);
  const fixed = seatsOf(ctx);
  const calls = [
    [s0, s1, 0n, 1n, hashA],
    [s2, s0, 2n, 0n, hashB],
    [s1, s2, 1n, 2n, pad("key-hash-c")],
  ];
  for (let i = 0; i < calls.length; i++) {
    const [left, right, leftSeat, rightSeat, hash] = calls[i];
    const caller = new Contract(witnesses(left, right));
    ctx = (await caller.circuits.approve(ctx, leftSeat, rightSeat, hash, BigInt(i))).context;
    const book = view(ledger, ctx);
    assert.equal(book.approvalCounter, BigInt(i + 1));
    assert.equal(Buffer.from(book.approvedHash).toString("hex"), Buffer.from(hash).toString("hex"));
    assert.equal(tagOf(ctx), before);
    assert.equal(seatsOf(ctx), fixed);
  }
  const replay = new Contract(witnesses(s0, s1));
  await assert.rejects(() => replay.circuits.approve(ctx, 0n, 1n, hashA, 0n), /replay/);
  await assert.rejects(() => replay.circuits.approve(ctx, 0n, 1n, hashA, 2n), /replay/);
  assert.equal(view(ledger, ctx).approvalCounter, 3n);
  assert.equal(seatsOf(ctx), fixed);
});
