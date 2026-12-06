import assert from "node:assert/strict";
import { test } from "node:test";
import { DEPLOY_LABEL, labelProblems, labelRun } from "../evidence-labels.mjs";
import { verifyRunsFile } from "../evidence-verify.mjs";

const ADDR = "c".repeat(64);
const locked = { threshold: 1, counter: 2, committee: [] };
const oneKey = { threshold: 1, counter: 1, committee: [{ kind: "schnorr" }] };
const chain = { "02": { hash: "h2", block: { height: 11 }, contractActions: [{ address: ADDR }] } };
const lookup = async (id) => chain[id] ?? null;
const entry = { op: "deploy", account: "t1", tx: "02", indexerHash: "h2", block: 11 };
const ONE = { feeWallets: 1, token: "fungible", fundedBy: "fees paid by one fee wallet", accounts: ["holder", "recipient"] };
const file = (run) => ({ network: "preview", runs: [{ contract: ADDR, entries: [entry], ...ONE, ...run }] });

test("labelRun: conforming true only after committee length 0 is read back", () => {
  const run = labelRun({ contract: ADDR, entries: [], ...ONE }, locked);
  assert.equal(run.deploy, DEPLOY_LABEL);
  assert.equal(run.conforming, true);
  assert.equal("nonConformingReason" in run, false);
  assert.deepEqual(labelProblems(run), []);
});

test("labelRun: not read, not visible, or length > 0 is conforming false with a reason", () => {
  for (const [authority, expected] of [[null, /not yet confirmed/], [oneKey, /length 1.*expected 0/], [{ committee: undefined }, /not yet confirmed/]]) {
    const run = labelRun({ contract: ADDR, entries: [], ...ONE }, authority);
    assert.equal(run.deploy, "tester, non-canonical");
    assert.equal(run.conforming, false);
    assert.match(run.nonConformingReason, expected);
    assert.deepEqual(labelProblems(run), []);
  }
  // a run that was false and is then locked flips to true and loses the reason
  const run = labelRun({ contract: ADDR, entries: [], ...ONE }, null);
  labelRun(run, locked);
  assert.equal(run.conforming, true);
  assert.equal("nonConformingReason" in run, false);
});

test("check-evidence accepts conforming true only when the indexer still shows length 0", async () => {
  const run = labelRun({}, locked);
  assert.equal((await verifyRunsFile(file(run), lookup, async () => locked)).ok, true);
  const stale = await verifyRunsFile(file(run), lookup, async () => oneKey);
  assert.equal(stale.ok, false);
  assert.match(stale.problems.join(), /marked conforming but the indexer shows committee length 1/);
  const unknown = await verifyRunsFile(file(run), lookup, async () => null);
  assert.match(unknown.problems.join(), /length unknown/);
});

test("check-evidence accepts conforming false with a reason, and rejects missing or inconsistent labels", async () => {
  const falseRun = labelRun({}, oneKey);
  assert.equal((await verifyRunsFile(file(falseRun), lookup, async () => oneKey)).ok, true);
  const noReason = await verifyRunsFile(file({ deploy: DEPLOY_LABEL, conforming: false }), lookup);
  assert.match(noReason.problems.join(), /needs a "nonConformingReason"/);
  const blank = await verifyRunsFile(file({ deploy: DEPLOY_LABEL, conforming: false, nonConformingReason: "  " }), lookup);
  assert.equal(blank.ok, false);
  const noLabel = await verifyRunsFile(file({}), lookup);
  assert.match(noLabel.problems.join(), /"deploy" must be "tester, non-canonical"/);
  assert.match(noLabel.problems.join(), /"conforming" must be true or false/);
  const wrongLabel = await verifyRunsFile(file({ deploy: "canonical", conforming: true }), lookup);
  assert.match(wrongLabel.problems.join(), /"deploy" must be/);
  const notBool = await verifyRunsFile(file({ deploy: DEPLOY_LABEL, conforming: "yes" }), lookup);
  assert.match(notBool.problems.join(), /true or false/);
  const both = await verifyRunsFile(file({ deploy: DEPLOY_LABEL, conforming: true, nonConformingReason: "x" }), lookup);
  assert.match(both.problems.join(), /must not carry/);
});

test("check-evidence rejects a tester record that is not one fee wallet and one fungible token", async () => {
  const run = labelRun({ ...ONE }, locked);
  assert.deepEqual(labelProblems(run), []);
  const dropped = await verifyRunsFile(file({ feeWallets: undefined }), lookup);
  assert.match(dropped.problems.join(), /"feeWallets" must be 1/);
  const two = await verifyRunsFile(file({ feeWallets: 2 }), lookup);
  assert.match(two.problems.join(), /"feeWallets" must be 1/);
  const otherToken = await verifyRunsFile(file({ token: "nft" }), lookup);
  assert.match(otherToken.problems.join(), /"token" must be "fungible"/);
  const twoWallets = await verifyRunsFile(file({ wallets: [{ name: "a" }, { name: "b" }] }), lookup);
  assert.match(twoWallets.problems.join(), /more than one fee wallet/);
});

test("an issue recorded on a non-conforming run is a problem", async () => {
  const run = labelRun({ entries: [{ ...entry, op: "issue" }], ...ONE }, oneKey);
  const result = await verifyRunsFile({ network: "preview", runs: [{ contract: ADDR, ...run }] }, lookup);
  assert.match(result.problems.join(), /issue was recorded on a non-conforming run/);
});
