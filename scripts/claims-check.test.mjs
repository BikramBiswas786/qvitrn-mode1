import assert from "node:assert/strict";
import test from "node:test";
import { claimsProblems } from "./claims-check.mjs";

test("the claims check finds no blocked gated phrase", () => {
  assert.deepEqual(claimsProblems(), []);
});
