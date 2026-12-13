// Public test vectors for Q-VITRN, recomputed from their published inputs.
// Every input here is a published dummy value (contract 0x11..11, account "account-a", secret 0x07..07).
// Mode 1 and the Keccak profiles hash with Keccak-256. Mode 2 hashes with SHA-256 (Compact persistentHash).
import { keccak_256 } from "@noble/hashes/sha3.js";
import { sha256 } from "@noble/hashes/sha2.js";

export const EXPECTED = {
  mode1Commitment: "c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1",
  wordOf25: "545bd83f11ea144bbad616cbd6b3b7bdc1bce29111f4d03e2c9b894750ed57ea",
  mode1Intent25: "9f89be7b2ded2fa22c6a7d2891141a77315828f4b1d10e30c72fe40df445b72a",
  mode2Commitment: "8d050c138f0a1efbbcbdb993ad82ac343eafb95379bf095fa8d5b8f44b764f6b",
};

export const MODE1_DOMAIN = "qvitrn-hybrid-key3";
export const MODE2_DOMAIN = "qvitrn-rev-key3";
export const GRADE2_DOMAIN = "qvitrn-g2-key";

export function pad32(text) {
  const out = new Uint8Array(32);
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > 32) throw new Error("text longer than 32 bytes: " + text);
  out.set(bytes);
  return out;
}
export const fill = (byte) => new Uint8Array(32).fill(byte);
export const zero = () => new Uint8Array(32);
export const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
export function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

// keyOf = H(domain ‖ contract ‖ account ‖ secret), each field 32 bytes.
export function keyOfBytes(hash, domain, contract, account, secret) {
  return hash(concat(pad32(domain), contract, account, secret));
}
export const mode1KeyOf = (c, a, s, domain = MODE1_DOMAIN) => hex(keyOfBytes(keccak_256, domain, c, a, s));
export const mode2KeyOf = (c, a, s) => hex(keyOfBytes(sha256, MODE2_DOMAIN, c, a, s));

// wordOf(n) = Keccak-256 of n as 8 bytes, little-endian.
export function wordOf(n) {
  const le = new Uint8Array(8);
  let v = BigInt(n);
  for (let i = 0; i < 8; i++) { le[i] = Number(v & 0xffn); v >>= 8n; }
  return keccak_256(le);
}

// The 13-word Mode 1 intent for the published "issue 25" vector.
export function mode1IssueIntent({ contract, account, amount, nextKey }) {
  return hex(keccak_256(concat(
    pad32("qvitrn-hybrid-3"), pad32("midnight-preview"), contract, account,
    pad32("qvitrn"), pad32("fungible"), pad32("state-0"), zero(), zero(),
    pad32("issue"), wordOf(amount), pad32("nonce-0"), nextKey,
  )));
}

// Contract rule (qvitrn-hybrid-3.compact): the next key must be non-empty and differ from the current commitment.
export const nextKeyAllowed = (next, current) => next !== "00".repeat(32) && next !== current;

export function runChecks() {
  const contract = fill(0x11);
  const account = pad32("account-a");
  const secret = fill(0x07);
  const k1 = mode1KeyOf(contract, account, secret);
  const w = hex(wordOf(25));
  const intent = mode1IssueIntent({ contract, account, amount: 25, nextKey: fill(0x22) });
  const k2 = mode2KeyOf(contract, account, secret);
  return {
    vectors: [
      { id: "mode1Commitment", title: "Mode 1 keyOf (Keccak-256, domain qvitrn-hybrid-key3)", expected: EXPECTED.mode1Commitment, got: k1 },
      { id: "wordOf25", title: "wordOf(25) (Keccak-256 of 25 as 8 bytes, little-endian)", expected: EXPECTED.wordOf25, got: w },
      { id: "mode1Intent25", title: "Mode 1 intent, issue 25 (13 words, Keccak-256)", expected: EXPECTED.mode1Intent25, got: intent },
      { id: "mode2Commitment", title: "Mode 2 keyOf (SHA-256, domain qvitrn-rev-key3)", expected: EXPECTED.mode2Commitment, got: k2 },
    ],
    refusals: [
      { title: "An empty next key is refused", pass: !nextKeyAllowed("00".repeat(32), k1) },
      { title: "Reusing the current commitment as the next key is refused", pass: !nextKeyAllowed(k1, k1) },
      { title: "Another contract gives another commitment", pass: mode1KeyOf(fill(0x22), account, secret) !== k1 },
      { title: "Another account gives another commitment", pass: mode1KeyOf(contract, pad32("account-user"), secret) !== k1 },
      { title: "Another profile's domain (Grade 2) gives another commitment", pass: mode1KeyOf(contract, account, secret, GRADE2_DOMAIN) !== k1 },
      { title: "A Mode 1 commitment never opens Mode 2", pass: k2 !== k1 },
    ],
  };
}
