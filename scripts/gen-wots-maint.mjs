#!/usr/bin/env node
// Generate a Lamport-Keccak one-time circuit at a chosen bit width.
// Not a committee. The ledger still checks Schnorr for VerifierKeyInsert.
// The Compact wrapper remains an elliptic-curve zk-SNARK.
import { writeFileSync } from "node:fs";

const bits = Number(process.argv[2] || "32");
const out = process.argv[3] || `contracts/qvitrn-wots-maint-${bits}.compact`;
const circuit = process.argv[4] || "maintain";
const domain = process.argv[5] || "qvitrn-wots-maint";
if (!Number.isInteger(bits) || bits < 1 || bits > 256 || bits % 8 !== 0) {
  throw new Error("bits must be a multiple of 8 between 8 and 256");
}
if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(circuit)) throw new Error("bad circuit name");
if (!/^[a-z0-9-]{1,31}$/.test(domain)) throw new Error("bad domain");

const lines = [];
lines.push("pragma language_version 0.29.0;");
lines.push("import CompactStandardLibrary;");
lines.push("");
lines.push(`// hash-approval-gate measurement, ${bits} bits.`);
lines.push("// Not the Midnight ledger committee. That committee is classical Schnorr.");
lines.push("// This circuit checks a Lamport-Keccak one-time relation and rotates the stored commitment.");
lines.push("// No Ed25519 verify. The Compact proof is still an elliptic-curve zk-SNARK.");
lines.push(`// ${bits} bits of the action digest. A colliding prefix is a different action.`);
lines.push("");
lines.push("export ledger pkCommit: Bytes<32>;");
lines.push("export ledger uses: Uint<64>;");
lines.push("export ledger lastAction: Bytes<32>;");
lines.push("");
lines.push("constructor(root: Bytes<32>) {");
lines.push('  assert(disclose(root) != default<Bytes<32>>, "empty root");');
lines.push("  pkCommit = disclose(root);");
lines.push("  uses = 0;");
lines.push("  lastAction = default<Bytes<32>>;");
lines.push("}");
lines.push("");
lines.push("export pure circuit actionDigest(action: Bytes<32>, nextCommit: Bytes<32>): Bytes<32> {");
lines.push(`  return keccak256<Vector<3, Bytes<32>>>([pad(32, "${domain}"), action, nextCommit]);`);
lines.push("}");
lines.push("");
const halves = [];
for (let i = 0; i < bits; i++) halves.push(`pk0[${i}]`, `pk1[${i}]`);
lines.push(`export pure circuit keyCommit(pk0: Vector<${bits}, Bytes<32>>, pk1: Vector<${bits}, Bytes<32>>): Bytes<32> {`);
lines.push(`  return keccak256<Vector<${bits * 2}, Bytes<32>>>([${halves.join(", ")}]);`);
lines.push("}");
lines.push("");
lines.push(`export circuit ${circuit}(`);
lines.push("  action: Bytes<32>,");
lines.push(`  pk0: Vector<${bits}, Bytes<32>>,`);
lines.push(`  pk1: Vector<${bits}, Bytes<32>>,`);
lines.push(`  sig: Vector<${bits}, Bytes<32>>,`);
lines.push("  nextCommit: Bytes<32>");
lines.push("): [] {");
lines.push("  const act = disclose(action);");
lines.push("  const nxt = disclose(nextCommit);");
lines.push('  assert(act != default<Bytes<32>>, "empty action");');
lines.push('  assert(nxt != default<Bytes<32>>, "empty next");');
lines.push('  assert(nxt != pkCommit, "reused key");');
lines.push("  const digest = actionDigest(act, nxt);");

const powers = [128, 64, 32, 16, 8, 4, 2, 1];
for (let i = 0; i < bits; i++) {
  const byte = Math.floor(i / 8);
  const bitInByte = 7 - (i % 8);
  const thresh = powers[i % 8];
  if (i % 8 === 0) {
    lines.push(`  const raw${byte} = digest[${byte}];`);
  }
  const prev = i % 8 === 0 ? `raw${byte}` : `x${byte}_${bitInByte + 1}`;
  lines.push(`  const bit${byte}_${bitInByte} = ${prev} >= ${thresh} ? 1 : 0;`);
  lines.push(`  const x${byte}_${bitInByte} = bit${byte}_${bitInByte} == 1 ? ${prev} - ${thresh} : ${prev};`);
}
lines.push('  assert(raw0 >= 0, "digest");');

for (let i = 0; i < bits; i++) {
  const byte = Math.floor(i / 8);
  const bitInByte = 7 - (i % 8);
  lines.push(`  const s${i} = disclose(sig[${i}]);`);
  lines.push(`  const a0_${i} = disclose(pk0[${i}]);`);
  lines.push(`  const a1_${i} = disclose(pk1[${i}]);`);
  lines.push(`  const chosen${i} = bit${byte}_${bitInByte} == 0 ? a0_${i} : a1_${i};`);
  lines.push(`  assert(keccak256<Bytes<32>>(s${i}) == chosen${i}, "bit${i}");`);
}

lines.push(`  const commit = keyCommit(pk0, pk1);`);
lines.push('  assert(commit == pkCommit, "commit");');
lines.push("  lastAction = act;");
lines.push("  pkCommit = nxt;");
lines.push("  const nuses = (uses + 1) as Uint<64>;");
lines.push("  uses = nuses;");
lines.push("}");
lines.push("");

writeFileSync(out, lines.join("\n"));
console.log(`wrote ${out} (${bits} bits, ${lines.length} lines)`);
