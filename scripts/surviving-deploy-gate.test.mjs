import assert from "node:assert/strict";
import test from "node:test";
import { generateCommittee } from "./committee/keys.mjs";
import { HYBRID6 } from "./hybrid7/governed-lock.mjs";
import { assertSurvivingDeploy } from "./surviving-deploy-gate.mjs";

test("exit-1 and hybrid-7 require a 2-of-3 handoff", () => {
  const members = generateCommittee();
  for (const profile of ["exit-1", "hybrid-7", "token-1"]) {
    assert.deepEqual(assertSurvivingDeploy({ profile, members }), { length: 3, threshold: 2, immutable: false });
  }
});

test("a surviving profile refuses one key, an immutable lock, and a frozen address", () => {
  const members = generateCommittee();
  assert.throws(() => assertSurvivingDeploy({ profile: "exit-1", members: members.slice(0, 1) }), /three keys/);
  assert.throws(() => assertSurvivingDeploy({ profile: "exit-1", members, locked: true }), /immutable lock/);
  assert.throws(() => assertSurvivingDeploy({ profile: "hybrid-7", address: HYBRID6, members }), /frozen/);
  assert.throws(() => assertSurvivingDeploy({ profile: "mode-1", members }), /not a surviving profile/);
});

test("hybrid-6 deploys only as an explicit locked empty committee", () => {
  assert.throws(() => assertSurvivingDeploy({ profile: "hybrid-6", members: generateCommittee() }), /cannot take a new verifier/);
  assert.deepEqual(assertSurvivingDeploy({ profile: "hybrid-6", locked: true, members: [] }), {
    length: 0,
    threshold: 1,
    immutable: true,
  });
});
