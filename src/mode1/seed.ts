import { keccak_256 } from "@noble/hashes/sha3.js";

/**
 * L1 seed chain. Pure functions only: no disk, no passphrase, no transaction.
 *
 * Keccak-256 is the same hash Compact's keccak256 uses over a vector of
 * Bytes<32>: the 32-byte fields are concatenated and hashed. It is not
 * NIST SHA3-256. Receipts in custody.ts stay on SHA-256; that path is separate.
 *
 * secret_0 = keccak256([pad(32, "qvitrn-secret-0"), seed, contractId, slot])
 * secret_n = keccak256([pad(32, "qvitrn-secret-n"), seed, contractId, account, n]) for n >= 1
 * accountSeed = keccak256([pad(32, "qvitrn-account-seed4"), secret0])
 * account = keccak256([pad(32, "qvitrn-account4"), accountSeed])
 *
 * n is a 32-byte little-endian integer. secret_0 does not take an account id.
 */

const textEncoder = new TextEncoder();

function pad32(domain: string): Uint8Array {
  const raw = textEncoder.encode(domain);
  if (raw.length > 32) throw new Error("domain does not fit in 32 bytes");
  const out = new Uint8Array(32);
  out.set(raw);
  return out;
}

function bytes32(label: string, value: Uint8Array): Uint8Array {
  if (!(value instanceof Uint8Array) || value.length !== 32) throw new Error(`${label} must be 32 bytes`);
  return value;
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

function digest(parts: readonly Uint8Array[]): Uint8Array {
  return keccak_256(cat(parts));
}

/** 32-byte little-endian encoding of n. n = 1 is byte 0x01 followed by zeros. */
export function encodeIndex(n: number | bigint): Uint8Array {
  const index = typeof n === "bigint" ? n : BigInt(n);
  if (typeof n === "number" && !Number.isSafeInteger(n)) throw new Error("bad n");
  if (index < 0n || index >= 1n << 256n) throw new Error("bad n");
  const out = new Uint8Array(32);
  let rest = index;
  for (let i = 0; i < 32; i += 1) {
    out[i] = Number(rest & 0xffn);
    rest >>= 8n;
  }
  return out;
}

/** secret_0. The signature has no account argument. */
export function secret0(seed: Uint8Array, contractId: Uint8Array, slot: Uint8Array): Uint8Array {
  return digest([
    pad32("qvitrn-secret-0"),
    bytes32("seed", seed),
    bytes32("contractId", contractId),
    bytes32("slot", slot),
  ]);
}

/** secret_n for n >= 1. n is mixed in as 32-byte little-endian, after the account id. */
export function secretN(seed: Uint8Array, contractId: Uint8Array, account: Uint8Array, n: number | bigint): Uint8Array {
  const index = typeof n === "bigint" ? n : BigInt(n);
  if (index < 1n) throw new Error("secret_n is for n >= 1; secret_0 does not take an account");
  return digest([
    pad32("qvitrn-secret-n"),
    bytes32("seed", seed),
    bytes32("contractId", contractId),
    bytes32("account", account),
    encodeIndex(index),
  ]);
}

export function accountSeed(secret0Bytes: Uint8Array): Uint8Array {
  return digest([pad32("qvitrn-account-seed4"), bytes32("secret0", secret0Bytes)]);
}

export function accountFromAccountSeed(derived: Uint8Array): Uint8Array {
  return digest([pad32("qvitrn-account4"), bytes32("accountSeed", derived)]);
}

/** account id derived from secret_0: accountSeed, then the account domain. */
export function accountFromSecret0(secret0Bytes: Uint8Array): Uint8Array {
  return accountFromAccountSeed(accountSeed(secret0Bytes));
}

export const secret_0 = secret0;
export const secret_n = secretN;

export const JOURNAL_STATUSES = ["preparing", "proving", "confirmed", "failed"] as const;
export type JournalStatus = (typeof JOURNAL_STATUSES)[number];

/** In-memory index only. Never holds a seed, secret, or commitment. */
export type Journal = {
  status: JournalStatus;
  n: number;
};

function isStatus(value: string): value is JournalStatus {
  return (JOURNAL_STATUSES as readonly string[]).includes(value);
}

/** Record a journal status. Does not touch disk. */
export function writeJournal(status: JournalStatus, n: number): Journal {
  if (!isStatus(status)) throw new Error("bad journal status");
  if (!Number.isSafeInteger(n) || n < 0) throw new Error("bad journal index");
  return { status, n };
}

/**
 * Fake prove. writeJournal(preparing) runs before the proving status.
 * Nothing is broadcast and no secret is written.
 */
export function fakeProve(n: number): { preparing: Journal; proving: Journal } {
  const preparing = writeJournal("preparing", n);
  const proving = writeJournal("proving", preparing.n);
  return { preparing, proving };
}

function normCommitment(value: string): string {
  return value.trim().toLowerCase().replace(/^0x/, "");
}

/**
 * If chainCommitment still equals current, reuse n.
 * If it equals next, advance n and mark confirmed.
 * Commitments are compared, never stored.
 */
export function applyChainCommitment(journal: Journal, chainCommitment: string, current: string, next: string): Journal {
  if (normCommitment(chainCommitment) === normCommitment(current)) {
    return writeJournal(journal.status, journal.n);
  }
  if (normCommitment(chainCommitment) === normCommitment(next)) {
    return writeJournal("confirmed", journal.n + 1);
  }
  return writeJournal("failed", journal.n);
}

/**
 * Both live copies are gone and there is no seed to rebuild the chain.
 * This is not an issuer restore. An issuer who can restore a lost secret is an admin key.
 */
export function recoverWithoutSeed(): { ok: false; reason: "irrecoverable" } {
  return { ok: false, reason: "irrecoverable" };
}
