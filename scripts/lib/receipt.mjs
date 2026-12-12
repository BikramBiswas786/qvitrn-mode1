import { keccak_256 } from "@noble/hashes/sha3.js";
import { pad } from "./circuit-session.mjs";

export function receiptOf(parts) {
  const all = [pad("qvitrn-receipt-v1"), pad("qvitrn"), ...parts];
  if (all.length !== 16 || all.some((part) => part.length !== 32)) throw new Error("receipt width");
  const out = new Uint8Array(16 * 32);
  all.forEach((part, index) => out.set(part, index * 32));
  return keccak_256(out);
}
