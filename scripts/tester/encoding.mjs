// Mode 1 (qvitrn-hybrid-3) byte encodings, computed with the Compact runtime.
// Kept apart from mode1.mjs so the vector test runs without compiled contract assets.
import * as runtime from "@midnight-ntwrk/compact-runtime";

export const pad = (text) => {
  const out = new Uint8Array(32);
  out.set(new TextEncoder().encode(text));
  return out;
};
const bytes = new runtime.CompactTypeBytes(32);
const four = new runtime.CompactTypeVector(4, bytes);
const thirteen = new runtime.CompactTypeVector(13, bytes);
const u64 = new runtime.CompactTypeUnsignedInteger(18446744073709551615n, 8);
export const CHAIN = pad("midnight-preview");
export const ASSET = pad("qvitrn");
export const FUNGIBLE = pad("fungible");

export const keyOf = (contractId, account, secret) =>
  Buffer.from(runtime.keccak256(four, [pad("qvitrn-hybrid-key3"), contractId, account, secret]));
export const registerMessage = (contractId, account, keyHash) =>
  runtime.keccak256(four, [pad("qvitrn-hybrid-reg3"), contractId, account, keyHash]);
export const intentOf = ({ contractId, account, tokenId, previous, recipient, data, op, amount, nonce, nextKey }) =>
  runtime.keccak256(thirteen, [
    pad("qvitrn-hybrid-3"), CHAIN, contractId, account, ASSET, tokenId, previous, recipient, data, op,
    runtime.keccak256(u64, amount), nonce, nextKey,
  ]);

