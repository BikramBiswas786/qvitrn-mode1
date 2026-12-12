import { keccak_256 } from "@noble/hashes/sha3.js";

export const RECEIPT_LABEL = "qvitrn-receipt-v1";
export const FIELD_ORDER = [
  "protocol",
  "profile",
  "version",
  "chain",
  "contract",
  "issuer",
  "family",
  "asset",
  "collection",
  "object",
  "schema",
  "holder",
  "state",
  "nonce",
  "verifier",
];

const CHECKS = [
  ["protocol", "protocol"],
  ["profile", "profile"],
  ["version", "version"],
  ["chain", "chain"],
  ["contract", "contract"],
  ["verifier", "verifier"],
  ["family", "family"],
  ["issuer", "issuer"],
  ["state", "stale"],
  ["nonce", "replay"],
];

export function pad32(text) {
  const raw = new TextEncoder().encode(text);
  if (raw.length > 32) throw new Error("pad overflow");
  const out = new Uint8Array(32);
  out.set(raw);
  return out;
}

export function wordOf(value) {
  const number = typeof value === "bigint" ? value : BigInt(value);
  if (number < 0n || number > 0xffffffffffffffffn) throw new Error("uint64");
  const raw = new Uint8Array(8);
  let rest = number;
  for (let i = 0; i < 8; i++) {
    raw[i] = Number(rest & 255n);
    rest >>= 8n;
  }
  return keccak_256(raw);
}

export function encode(value) {
  if (value instanceof Uint8Array) {
    if (value.length !== 32) throw new Error("width");
    return value;
  }
  if (typeof value === "bigint" || typeof value === "number") return wordOf(value);
  if (typeof value === "string") return pad32(value);
  if (value && Object.hasOwn(value, "word")) return wordOf(value.word);
  if (value && Object.hasOwn(value, "text")) return pad32(value.text);
  throw new Error("field");
}

export function canonical(receipt) {
  return FIELD_ORDER.map((name) => {
    if (!Object.hasOwn(receipt, name)) throw new Error(name);
    const bytes = encode(receipt[name]);
    if (bytes.length !== 32) throw new Error(name);
    return bytes;
  });
}

export function serialize(receipt) {
  const parts = [pad32(RECEIPT_LABEL), ...canonical(receipt)];
  if (parts.length !== 16) throw new Error("receipt width");
  const out = new Uint8Array(16 * 32);
  parts.forEach((part, index) => out.set(part, index * 32));
  return out;
}

export function receiptHash(receipt) {
  return keccak_256(serialize(receipt));
}

export function refusal(receipt, bound) {
  for (const [field, word] of CHECKS) {
    if (Buffer.compare(encode(receipt[field]), encode(bound[field])) !== 0) return word;
  }
  return "";
}
