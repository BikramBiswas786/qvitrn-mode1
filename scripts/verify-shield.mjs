#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const keel = process.env.KEEL_ROOT || resolve(root, "../receipt-escrow");
const steps = [];

function run(name, command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: "utf8" });
  const ok = result.status === 0;
  steps.push({ name, ok, status: result.status });
  const tail = `${result.stdout || ""}${result.stderr || ""}`.trim().split("\n").slice(-6).join("\n");
  console.log(`\n# ${name}: ${ok ? "ok" : "FAIL"}`);
  if (tail) console.log(tail);
  return ok;
}

let failed = 0;
if (!run("z3", "python3", ["formal/ratchet_invariants.py"], root)) failed += 1;
if (!run("sdk", "node", ["packages/quantum-shield-sdk/test.mjs"], root)) failed += 1;
if (!run("fuzz", "node", ["fuzz/diff-fuzzer.mjs"], root)) failed += 1;
if (existsSync(resolve(keel, "off-chain/scripts/ggm/ggm-chaos.test.mjs"))) {
  if (!run("ggm", "node", ["scripts/ggm/ggm-chaos.test.mjs"], resolve(keel, "off-chain"))) failed += 1;
  if (!run("threshold", "node", ["scripts/threshold/threshold-refusals.test.mjs"], resolve(keel, "off-chain"))) failed += 1;
  if (!run("wots-fuzz", "node", ["wots-fuzz.mjs"], resolve(keel, "fuzz"))) failed += 1;
}
if (process.env.SKIP_EVIDENCE !== "1") {
  if (!run("check-evidence", "npm", ["run", "check-evidence"], root)) failed += 1;
}
console.log(JSON.stringify({ ok: failed === 0, failed, steps }, null, 2));
process.exit(failed === 0 ? 0 : 1);