import assert from "node:assert/strict";
import test from "node:test";
import { custodyRehearsal } from "./custody.mjs";

test("two holder stores sign a local maintenance update and the result has no key", () => {
  const result = custodyRehearsal();
  assert.equal(result.local.keyManager, "pass");
  assert.equal(result.local.splitStores, "pass");
  assert.equal(result.local.restoreTwoHolders, "pass");
  assert.equal(result.local.refuseOneHolder, "pass");
  assert.equal(result.local.twoHolderMaintenanceSignature, "pass");
  assert.equal(result.onChain, "waiting on owner-named holders");
  assert.equal(result.status, "blocked");
  const text = JSON.stringify(result);
  assert.equal(/[0-9a-f]{32,}/i.test(text), false);
});
