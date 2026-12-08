import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { allowedMaintenance, lockName, recordProblems, spendBlock } from "./maintenance-record.mjs";

const key = { op: "spend", sha256: "ab".repeat(32) };

test("lock names do not reuse Mode 1 or Mode 2", () => {
  assert.equal(lockName(0, 1), "immutable lock");
  assert.equal(lockName(3, 2), "governed lock");
  assert.equal(lockName(4, 3), "governed lock");
  assert.equal(lockName(2, 2), "not an allowed maintenance state");
  assert.equal(lockName(1, 1), "one-key committee");
  assert.equal(lockName(1, 2), "not an allowed maintenance state");
  assert.equal(allowedMaintenance(0, 1), true);
  assert.equal(allowedMaintenance(3, 2), true);
  assert.equal(allowedMaintenance(1, 1), false);
  assert.equal(allowedMaintenance(2, 2), false);
  assert.equal(spendBlock(0, 1), null);
  assert.equal(spendBlock(3, 2), null);
  assert.equal(spendBlock(1, 1), null);
  assert.equal(spendBlock(2, 2), "not an allowed maintenance state");
  assert.equal(spendBlock(undefined, undefined), "unknown");
});

test("a record without length, threshold, counter, or verifier hashes is rejected", () => {
  assert.deepEqual(recordProblems(null), ["missing maintenance record"]);
  assert.ok(recordProblems({ length: 0, threshold: 1 }).includes("missing counter"));
  assert.ok(recordProblems({ length: 0, threshold: 1, counter: 1, verifierKeys: [] }).includes("missing verifierKeys"));
  assert.ok(recordProblems({ length: 0, threshold: 1, counter: 1, verifierKeys: [{ op: "spend" }] }).includes("verifier key missing op or sha256"));
  assert.deepEqual(recordProblems({ length: 0, threshold: 1, counter: 1, lock: "immutable lock", verifierKeys: [key] }), []);
  assert.ok(recordProblems({ length: 1, threshold: 1, counter: 1, lock: "immutable lock", verifierKeys: [key] }).some((p) => p.includes("lock label")));
});

test("the checked-in maintenance file covers every evidence contract", () => {
  const { runs } = JSON.parse(readFileSync(new URL("../evidence/runs.json", import.meta.url), "utf8"));
  const file = JSON.parse(readFileSync(new URL("../evidence/maintenance.json", import.meta.url), "utf8"));
  const addresses = [...new Set(runs.map((run) => run.contract).filter(Boolean))];
  for (const address of addresses) {
    const problems = recordProblems(file.contracts?.[address]);
    assert.deepEqual(problems, [], `${address.slice(0, 8)} ${problems.join("; ")}`);
  }
});
