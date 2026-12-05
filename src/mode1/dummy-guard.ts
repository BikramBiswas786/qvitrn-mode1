import { Buffer } from "node:buffer";
// Refuses secrets that anyone could guess. A one-time preimage that is public
// (the 0x07…07 worked-example vector, an all-zero or counter value, a short
// repeating pattern) gives no ownership at all, so it must never back a real
// account or spend. Inputs are hex strings or bytes; values are never printed.

const KNOWN_PUBLIC = new Set([
  // keyOf worked-example vector in SETUP.md / keyof.mjs: secret 0x07 * 32.
  "07".repeat(32),
  // Contract id placeholder in the same vector: 0x11 * 32.
  "11".repeat(32),
]);

function toBytes(value: string | Uint8Array): Uint8Array {
  if (value instanceof Uint8Array) return value;
  if (typeof value !== "string") throw new TypeError("secret must be hex or bytes");
  const hex = value.replace(/^0x/i, "").toLowerCase();
  if (!/^[0-9a-f]*$/.test(hex) || hex.length % 2) throw new TypeError("secret must be hex");
  return Uint8Array.from(Buffer.from(hex, "hex"));
}

/** Returns a reason string if the secret is a dummy / guessable value, else null. */
export function dummyReason(value: string | Uint8Array): string | null {
  const b = toBytes(value);
  if (b.length !== 32) return "not 32 bytes";
  const hex = Buffer.from(b).toString("hex");
  if (KNOWN_PUBLIC.has(hex)) return "published test vector";
  for (const period of [1, 2, 4, 8, 16]) {
    let repeats = true;
    for (let i = period; i < b.length; i += 1) {
      if (b[i] !== b[i - period]) { repeats = false; break; }
    }
    if (repeats) return `repeating ${period}-byte pattern`;
  }
  let zeros = 0;
  for (const x of b) if (x === 0) zeros += 1;
  if (zeros >= 24) return "mostly zero bytes (small integer)";
  let up = true;
  let down = true;
  for (let i = 1; i < b.length; i += 1) {
    if (b[i] !== ((b[i - 1] + 1) & 0xff)) up = false;
    if (b[i] !== ((b[i - 1] - 1) & 0xff)) down = false;
  }
  if (up || down) return "counting sequence";
  if (new Set(b).size < 12) return "too few distinct bytes";
  return null;
}

/** Throws if the secret is a dummy. `label` names the field, never the value. */
export function assertRealSecret<T extends string | Uint8Array>(value: T, label = "secret"): T {
  const reason = dummyReason(value);
  if (reason) {
    throw new Error(`refusing ${label}: ${reason}. A public or guessable preimage gives no ownership. nothing was submitted`);
  }
  return value;
}
