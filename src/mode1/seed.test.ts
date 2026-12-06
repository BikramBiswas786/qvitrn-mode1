import assert from "node:assert/strict";
import { test } from "node:test";
import { keccak_256 } from "@noble/hashes/sha3.js";
import {
  JOURNAL_STATUSES,
  accountFromAccountSeed,
  accountFromSecret0,
  accountSeed,
  applyChainCommitment,
  fakeProve,
  recoverWithoutSeed,
  secret0,
  secretN,
  writeJournal,
} from "./custody.ts";

const textEncoder = new TextEncoder();

function pad32(domain: string): Uint8Array {
  const out = new Uint8Array(32);
  out.set(textEncoder.encode(domain));
  return out;
}

function cat(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function indexLE(n: number): Uint8Array {
  const out = new Uint8Array(32);
  out[0] = n;
  return out;
}

const seed = Uint8Array.from(Buffer.alloc(32, 0x11));
const contractId = Uint8Array.from(Buffer.alloc(32, 0x22));
const slot = Uint8Array.from(Buffer.alloc(32, 0x33));
const fakeAccount = Uint8Array.from(Buffer.alloc(32, 0x44));

test("secret_0 has no account argument and does not change when a fake account is not an input", () => {
  assert.equal(secret0.length, 3);
  const left = secret0(seed, contractId, slot);
  const right = secret0(seed, contractId, slot);
  assert.deepEqual(left, right);
  const expected = keccak_256(cat([pad32("qvitrn-secret-0"), seed, contractId, slot]));
  assert.deepEqual(left, expected);
  const mixed = keccak_256(cat([pad32("qvitrn-secret-0"), seed, contractId, slot, fakeAccount]));
  assert.notDeepEqual(left, mixed);
  assert.equal(left.length, 32);
});

test("account derived from secret_0 is stable", () => {
  const secret = secret0(seed, contractId, slot);
  const derivedSeed = accountSeed(secret);
  const account = accountFromSecret0(secret);
  assert.deepEqual(derivedSeed, keccak_256(cat([pad32("qvitrn-account-seed4"), secret])));
  assert.deepEqual(account, accountFromAccountSeed(derivedSeed));
  assert.deepEqual(account, keccak_256(cat([pad32("qvitrn-account4"), derivedSeed])));
  assert.deepEqual(accountFromSecret0(secret), accountFromSecret0(secret0(seed, contractId, slot)));
  assert.equal(account.length, 32);
});

test("secret_1 differs from secret_0, and secret_n for n=1 and n=2 differ", () => {
  const secret = secret0(seed, contractId, slot);
  const account = accountFromSecret0(secret);
  const secret1 = secretN(seed, contractId, account, 1);
  const secret2 = secretN(seed, contractId, account, 2);
  assert.notDeepEqual(secret1, secret);
  assert.notDeepEqual(secret1, secret2);
  assert.deepEqual(
    secret1,
    keccak_256(cat([pad32("qvitrn-secret-n"), seed, contractId, account, indexLE(1)])),
  );
  assert.deepEqual(
    secret2,
    keccak_256(cat([pad32("qvitrn-secret-n"), seed, contractId, account, indexLE(2)])),
  );
  assert.throws(() => secretN(seed, contractId, account, 0), /n >= 1/);
});

test("journal writes preparing before a fake prove and reuses n until the chain shows next", () => {
  assert.deepEqual(JOURNAL_STATUSES, ["preparing", "proving", "confirmed", "failed"]);
  const n = 1;
  const preparing = writeJournal("preparing", n);
  assert.equal(preparing.status, "preparing");
  assert.equal(preparing.n, n);
  const step = fakeProve(n);
  assert.equal(step.preparing.status, "preparing");
  assert.equal(step.proving.status, "proving");
  assert.equal(step.proving.n, step.preparing.n);
  const current = "11".repeat(32);
  const next = "22".repeat(32);
  const held = applyChainCommitment(step.proving, current, current, next);
  assert.equal(held.n, n);
  assert.equal(held.status, "proving");
  assert.equal(JSON.stringify(held).includes(current), false);
  const advanced = applyChainCommitment(step.proving, `0x${next}`, current, next);
  assert.equal(advanced.status, "confirmed");
  assert.equal(advanced.n, n + 1);
  const failed = applyChainCommitment(step.proving, "33".repeat(32), current, next);
  assert.equal(failed.status, "failed");
  assert.equal(failed.n, n);
});

test("losing current and next with no seed is irrecoverable", () => {
  assert.equal(recoverWithoutSeed.length, 0);
  assert.deepEqual(recoverWithoutSeed(), { ok: false, reason: "irrecoverable" });
});
