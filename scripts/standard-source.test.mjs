import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const standard = readFileSync(new URL("../contracts/qvitrn-standard.compact", import.meta.url), "utf8");
const other = readFileSync(new URL("../contracts/qvitrn-standard-b.compact", import.meta.url), "utf8");

test("the standard has Hybrid-7 circuits and its own domain", () => {
  assert.match(standard, /qvitrn-standard-key/);
  assert.match(standard, /qvitrn-standard-reg/);
  assert.match(standard, /pad\(32, "qvitrn-standard"\)/);
  assert.match(standard, /qvitrn-standard-exit/);
  assert.match(standard, /export circuit exit\(/);
  assert.match(standard, /export circuit spend\(/);
  assert.match(standard, /export ledger exitReceipt/);
  assert.doesNotMatch(standard, /qvitrn-hybrid-key7/);
  assert.doesNotMatch(standard, /qvitrn-hybrid-key9/);
});

test("standard-b is the other checker, not a second token", () => {
  assert.match(other, /qvitrn-standard-b/);
  assert.equal(other.match(/export circuit /g).length, 3);
  assert.match(other, /qvitrn-standard-key/);
});

test("the standard deploy gate refuses empty and one-key", () => {
  const dir = mkdtempSync(join(tmpdir(), "std-"));
  const run = (file) => spawnSync(process.execPath, ["scripts/standard-deploy-gate.mjs", file], { encoding: "utf8" });
  const missing = spawnSync(process.execPath, ["scripts/standard-deploy-gate.mjs"], { encoding: "utf8" });
  writeFileSync(join(dir, "one.json"), JSON.stringify({ length: 1, threshold: 1 }));
  writeFileSync(join(dir, "two.json"), JSON.stringify({ length: 3, threshold: 2 }));
  assert.equal(missing.status, 2);
  assert.equal(run(join(dir, "one.json")).status, 2);
  assert.equal(run(join(dir, "two.json")).status, 0);
});
