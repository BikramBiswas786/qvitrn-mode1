import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { rehearsalProblems } from "./check-rehearsal.mjs";

test("a record that carries a seed field is refused", () => {
  const problems = rehearsalProblems({ status: "blocked", secrets: "none", seed: "nope" });
  assert.ok(problems.some((problem) => problem.includes("forbidden field seed")));
});

test("a blocked record with no secrets is accepted", () => {
  assert.deepEqual(rehearsalProblems({ status: "blocked", secrets: "none" }), []);
});

test("a pass record without the node codes is refused", () => {
  const problems = rehearsalProblems({ status: "pass", secrets: "none", steps: [], balances: [], provenance: {} });
  assert.ok(problems.some((problem) => problem.includes("136")));
  assert.ok(problems.some((problem) => problem.includes("134")));
  assert.ok(problems.some((problem) => problem.includes("client-side")));
});

test("the committed rehearsal record is acceptable and matches the preserved hash", () => {
  const bytes = readFileSync(new URL("../evidence/rehearsal.json", import.meta.url));
  const record = JSON.parse(bytes.toString("utf8"));
  assert.deepEqual(rehearsalProblems(record), []);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), "0df66c023910d3cbfbe84283e486e2928e85c315842208ac2a11e9110de12769");
  const copy = readFileSync(new URL("../evidence/rehearsal-run15.json", import.meta.url));
  assert.equal(createHash("sha256").update(copy).digest("hex"), "0df66c023910d3cbfbe84283e486e2928e85c315842208ac2a11e9110de12769");
});
