// standard deploy gate.
// Refuses an empty committee and a one-key committee.
// Opens only for length >= 3 and threshold >= 2.
// Committee keys stay classical. This gate does not claim a post-quantum maintenance signature.
// Usage: node scripts/standard-deploy-gate.mjs [committee.json]
// committee.json: { "length": 3, "threshold": 2 }
import { readFileSync } from "node:fs";

const path = process.argv[2];
if (!path) {
  console.error("standard deploy: REFUSED");
  console.error("No committee snapshot. Pass a JSON file with length and threshold.");
  console.error("Required before any creating operation: length >= 3 and threshold >= 2.");
  console.error("An empty committee cannot take a later verifier. A one-key committee is one broken key.");
  console.error("Committee keys are classical. Compact 0.37.0 has no post-quantum maintenance signature.");
  process.exit(2);
}

let snap;
try {
  snap = JSON.parse(readFileSync(path, "utf8"));
} catch (err) {
  console.error("standard deploy: REFUSED");
  console.error("Committee snapshot is not JSON:", err.message);
  process.exit(2);
}

const length = Number(snap.length);
const threshold = Number(snap.threshold);
if (!Number.isInteger(length) || !Number.isInteger(threshold) || length < 3 || threshold < 2 || threshold > length) {
  console.error("standard deploy: REFUSED");
  console.error(`length ${length} threshold ${threshold} is not a governed lock.`);
  console.error("Need length >= 3 and threshold >= 2, and threshold <= length.");
  process.exit(2);
}

console.error("standard deploy: gate open");
console.error(`committee length ${length} threshold ${threshold}`);
console.error("Set that committee before any issue, nft-mint, sft-mint, or data-set.");
console.error("Committee keys are classical. This is not an external audit and not mainnet.");
process.exit(0);
