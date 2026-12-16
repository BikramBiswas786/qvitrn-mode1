import assert from "node:assert/strict";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { bytesToHex, concatBytes } from "@noble/hashes/utils.js";

function pad(text) {
  const out = new Uint8Array(32);
  out.set(new TextEncoder().encode(text));
  return out;
}
function wordOf(value) {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, BigInt(value), true);
  return keccak_256(out);
}
function keyOf(contract, account, secret) {
  return keccak_256(concatBytes(pad("qvitrn-hybrid-key3"), contract, account, secret));
}
function midnightBound(firewall, digest) {
  const vault = new Uint8Array(32);
  vault.set(firewall.subarray(0, 32));
  return keccak_256(concatBytes(vault, digest));
}

const contract = Uint8Array.from(Buffer.from("11".repeat(32), "hex"));
const account = pad("account-a");
const secret = Uint8Array.from(Buffer.from("07".repeat(32), "hex"));
const direct = keyOf(contract, account, secret);
const again = keccak_256(concatBytes(pad("qvitrn-hybrid-key3"), contract, account, secret));
assert.equal(bytesToHex(direct), bytesToHex(again));
assert.equal(bytesToHex(direct), "c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1");

const firewall = Uint8Array.from(Buffer.from("6a952eb45a1c2ed0fccabaf78b1cd9fbbf77f6c07c3cd2101eb3e201", "hex"));
const digest = Uint8Array.from(Buffer.from("faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f", "hex"));
assert.equal(
  bytesToHex(midnightBound(firewall, digest)),
  "08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4",
);

let mismatches = 0;
for (let i = 0; i < 1000; i += 1) {
  const flipped = new Uint8Array(secret);
  flipped[i % 32] ^= 1 << (i % 8);
  if (bytesToHex(keyOf(contract, account, flipped)) === bytesToHex(direct)) mismatches += 1;
}
assert.equal(mismatches, 0);
console.log(JSON.stringify({ ok: true, samples: 1000, mismatches, bound: "08a36527" }));
