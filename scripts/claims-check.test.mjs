import assert from "node:assert/strict";
import test from "node:test";
import { claimsProblems, rehearsalStatus } from "./claims-check.mjs";

test("the gated phrase is absent while the rehearsal is not pass", () => {
  assert.notEqual(rehearsalStatus(), "pass");
  assert.deepEqual(claimsProblems(), []);
});
