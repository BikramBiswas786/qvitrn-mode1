import test from "node:test";
import assert from "node:assert/strict";
import { operationalStatus, statusFromRepo } from "./status.mjs";

test("the repository has no audit closure and no pilot signature", () => {
  const status = statusFromRepo();
  assert.equal(status.production, "NOT READY");
  assert.equal(status.institutionalPilot, "NOT READY");
  assert.ok(status.blockers.length >= 2);
});

test("the gate would open only for a real signed closure, which this repository does not contain", () => {
  const open = operationalStatus({
    audit: { signed: true, criticalOpen: 0, highOpen: 0 },
    pilot: { signed: true, reproducible: true },
  });
  assert.equal(open.production, "READY");
  assert.equal(open.institutionalPilot, "READY");
  const high = operationalStatus({
    audit: { signed: true, criticalOpen: 0, highOpen: 1 },
    pilot: { signed: true, reproducible: true },
  });
  assert.equal(high.production, "NOT READY");
});
