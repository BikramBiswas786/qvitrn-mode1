import test from "node:test";
import assert from "node:assert/strict";
import { armSubmit, createJournal, markSubmitted, observe, planDeploy } from "./deploy-journal.mjs";

const ADDRESS = "a".repeat(64);

test("before submit, a rerun uses the saved address and does not allocate another", () => {
  const planned = planDeploy(createJournal(), ADDRESS);
  assert.equal(planned.action, "save-then-submit");
  const again = planDeploy(planned.journal, "b".repeat(64));
  assert.equal(again.action, "submit-planned");
  assert.equal(again.journal.address, ADDRESS);
  assert.equal(again.journal.submissions, 0);
});

test("after submit is armed but the tx id is not saved, retry stops for the operator", () => {
  const planned = planDeploy(createJournal(), ADDRESS).journal;
  const armed = armSubmit(planned);
  const crashed = observe(armed, "absent");
  assert.equal(crashed.action, "operator");
  assert.equal(planDeploy(crashed.journal, "b".repeat(64)).action, "operator");
  assert.equal(crashed.journal.submissions, 0);
  assert.equal(crashed.journal.address, ADDRESS);
});

test("a saved tx is never deployed again across timeout, delay, and confirmation", () => {
  let journal = markSubmitted(armSubmit(planDeploy(createJournal(), ADDRESS).journal), "tx-1");
  assert.equal(journal.submissions, 1);
  journal = observe(journal, "timeout").journal;
  assert.equal(planDeploy(journal, "b".repeat(64)).action, "wait");
  journal = observe(journal, "pending").journal;
  const confirmed = observe(journal, "confirmed");
  assert.equal(confirmed.action, "reuse");
  assert.equal(planDeploy(confirmed.journal, "b".repeat(64)).action, "reuse");
  assert.equal(confirmed.journal.address, ADDRESS);
  assert.equal(confirmed.journal.tx, "tx-1");
});

test("an already submitted tx that the indexer has not shown is not replaced", () => {
  const journal = markSubmitted(armSubmit(planDeploy(createJournal(), ADDRESS).journal), "tx-1");
  const missing = observe(journal, "absent");
  assert.equal(missing.action, "operator");
  assert.equal(missing.journal.address, ADDRESS);
  assert.equal(missing.journal.submissions, 1);
});
