import { keccak_256 } from "@noble/hashes/sha3.js";
import { bytesToHex, concatBytes, hexToBytes } from "@noble/hashes/utils.js";

export function pad(text) {
  const raw = new TextEncoder().encode(text);
  if (raw.length > 32) throw new Error("pad overflow");
  const out = new Uint8Array(32);
  out.set(raw);
  return out;
}

export function wordOf(value) {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, BigInt(value), true);
  return keccak_256(out);
}

export function keyOf(contract, account, secret, domain = "qvitrn-hybrid-key3") {
  return keccak_256(concatBytes(pad(domain), contract, account, secret));
}

export function mode1IssueIntent(contract, account, amount, nextKey) {
  return keccak_256(concatBytes(
    pad("qvitrn-hybrid-3"),
    pad("midnight-preview"),
    contract,
    account,
    pad("qvitrn"),
    pad("fungible"),
    pad("state-0"),
    new Uint8Array(32),
    new Uint8Array(32),
    pad("issue"),
    wordOf(amount),
    pad("nonce-0"),
    nextKey,
  ));
}

export function midnightBound(firewallHash, digest) {
  const vault = new Uint8Array(32);
  const raw = typeof firewallHash === "string" ? hexToBytes(firewallHash.padEnd(64, "0").slice(0, 64)) : firewallHash;
  vault.set(raw.subarray(0, 32));
  const dig = typeof digest === "string" ? hexToBytes(digest) : digest;
  return keccak_256(concatBytes(vault, dig));
}

export function journalOf(bound, blockHash) {
  const b = typeof bound === "string" ? hexToBytes(bound) : bound;
  const h = typeof blockHash === "string" ? hexToBytes(blockHash) : blockHash;
  if (b.length !== 32 || h.length !== 32) throw new Error("journal input is not 32 bytes");
  return keccak_256(concatBytes(b, h));
}

export function receiptV1(fields) {
  const required = ["sourceChain", "bridgeBinding", "targetChain"];
  for (const key of required) if (!(key in fields)) throw new Error(`missing ${key}`);
  if (!fields.bridgeBinding.midnightBound) throw new Error("missing midnightBound");
  if (fields.targetChain.intentWord9Data !== fields.bridgeBinding.midnightBound) {
    throw new Error("Word 9 is not midnightBound");
  }
  return { schema: "receipt-v1", ...fields };
}

export { bytesToHex };
