// Seed-only account chain for hybrid-5. Pure functions. No disk and no key material.
// Same concatenation Keccak-256 as Compact keccak256 over Bytes<32>.
// secret_n for n >= 1. n is 32-byte little endian.
// The vector in the test is a fake seed (0x11), not a live preimage.
import { keccak_256 } from "@noble/hashes/sha3.js";

const textEncoder = new TextEncoder();

export function pad32(text) {
  if (typeof text !== "string") throw new Error("pad32 expects a string");
  const raw = textEncoder.encode(text);
  if (raw.length > 32) throw new Error("domain does not fit in 32 bytes");
  const out = new Uint8Array(32);
  out.set(raw);
  return out;
}

export function encodeIndex(n) {
  const index = typeof n === "bigint" ? n : BigInt(n);
  if ((typeof n === "number" && !Number.isSafeInteger(n)) || index < 0n || index >= 1n << 256n) {
    throw new Error("bad n");
  }
  const out = new Uint8Array(32);
  let rest = index;
  for (let i = 0; i < 32; i += 1) {
    out[i] = Number(rest & 0xffn);
    rest >>= 8n;
  }
  return out;
}

function cat(parts) {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function digest(parts) {
  return keccak_256(cat(parts));
}

export function secretN(seed, contractId, account, n) {
  const index = typeof n === "bigint" ? n : BigInt(n);
  if (index < 1n) throw new Error("secret_n is for n >= 1");
  return digest([pad32("qvitrn-secret-n"), seed, contractId, account, encodeIndex(index)]);
}

export function keyOf(contractId, account, secret) {
  return digest([pad32("qvitrn-hybrid-key5"), contractId, account, secret]);
}

export function accountOf(secret0) {
  const derived = digest([pad32("qvitrn-account-seed4"), secret0]);
  return digest([pad32("qvitrn-account4"), derived]);
}

/**
 * Scan n = 1..max. `commitmentOf(n)` returns the public key hash for that index.
 * Returns the matching n, or null. The preimage is not returned.
 */
export function scanForward(max, liveCommitment, commitmentOf) {
  const live = String(liveCommitment).toLowerCase().replace(/^0x/, "");
  for (let n = 1; n <= max; n += 1) {
    if (String(commitmentOf(n)).toLowerCase() === live) return n;
  }
  return null;
}

const SECRET_FIELD = /secret|seed|preimage|signing|private|passphrase|\bopen\b/i;

export function publicRecord(value) {
  if (Array.isArray(value)) return value.map(publicRecord);
  if (!value || typeof value !== "object") return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (SECRET_FIELD.test(key)) continue;
    out[key] = publicRecord(item);
  }
  return out;
}
