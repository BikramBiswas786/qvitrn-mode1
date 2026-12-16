import { keccak_256 } from "@noble/hashes/sha3.js";
import { bytesToHex, concatBytes } from "@noble/hashes/utils.js";
import { writeFileSync } from "node:fs";

function pad(text) {
  const raw = new TextEncoder().encode(text);
  const out = new Uint8Array(32);
  out.set(raw);
  return out;
}
function wordOf(value) {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, BigInt(value), true);
  return keccak_256(out);
}
const contract = Uint8Array.from(Buffer.from("11".repeat(32), "hex"));
const secret = Uint8Array.from(Buffer.from("07".repeat(32), "hex"));
const blinding = Uint8Array.from(Buffer.from("09".repeat(32), "hex"));
const cm = keccak_256(concatBytes(pad("qvitrn-h8-cm"), contract, secret, wordOf(25), blinding));
const nf = keccak_256(concatBytes(pad("qvitrn-h8-nf"), secret, cm));
const other = keccak_256(concatBytes(pad("qvitrn-h8-cm"), Uint8Array.from(Buffer.from("22".repeat(32), "hex")), secret, wordOf(25), blinding));
const file = {
  profile: "qvitrn-hybrid-8",
  status: "source only",
  not: ["compiled", "deployed", "a replacement for Mode 1 f125cd8d"],
  domains: { commitment: "qvitrn-h8-cm", nullifier: "qvitrn-h8-nf" },
  midnightBound: "08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4",
  vectors: [
    { name: "commitment-25", hex: bytesToHex(cm) },
    { name: "nullifier", hex: bytesToHex(nf) },
    { name: "other-contract", hex: bytesToHex(other), refuses: "wrong contract" },
  ],
  refusals: ["double-spent nullifier", "reused secret with a stored nullifier", "wrong contract"],
};
writeFileSync(new URL("../checker/vectors-hybrid8.json", import.meta.url), JSON.stringify(file, null, 2) + "\n");
console.log(JSON.stringify({ cm: bytesToHex(cm), nf: bytesToHex(nf) }));
