import { readFileSync } from "node:fs";

const source = readFileSync("contracts/qvitrn-hybrid-4.compact", "utf8");
const refuses =
  source.includes("Do not deploy until") &&
  source.includes("Curve25519Point");

if (!refuses) {
  console.error("hybrid-4 deploy gate: source no longer states the encoding limit. Stop and re-review before any deploy.");
  process.exit(1);
}

console.error("hybrid-4 deploy: REFUSED");
console.error("Label: key-bytes draft, superseded. This exit code 2 is permanent.");
console.error("Compact 0.37.0 cannot check that a Curve25519Point equals a caller-supplied Bytes<32>.");
console.error("A probe of pk.x and pk.bytes fails: expected structure type, received Curve25519Point.");
console.error("Account id is keccak256(domain, contract, pkEncoded). The signature is checked against pk.");
console.error("Those two inputs are not bound, so this profile stays off Preview.");
console.error("Compact serialize rejects Curve25519Point: serialization is not yet supported for that curve type.");
console.error("Use the deployed profiles instead: Mode 1 f125cd8d, Mode 2 7e676d25, Grade 2 8d15ef41, hybrid-4s ca9d320d and 36b1f29b.");
process.exit(2);
