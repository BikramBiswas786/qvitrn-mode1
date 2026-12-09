import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { assertAuthorityLocked, authorityAllowsMint, authorityOf, isLocked, issueGate } from "./authority.mjs";

const ADDR = "ab12".repeat(16);
const reply = (authority) => async () => ({ json: async () => ({ data: { contract: authority === undefined ? null : { maintenanceAuthority: authority } } }) });
const oneKey = { threshold: 1, counter: 1, committee: [{ kind: "schnorr", key: "00".repeat(33) }] };
const locked = { threshold: 1, counter: 2, committee: [] }; // what Grade 2 8d15ef41 shows

test("only an empty maintenance committee counts as locked", () => {
  assert.equal(isLocked(locked), true);
  assert.equal(isLocked(oneKey), false);
  assert.equal(isLocked(null), false);
  assert.equal(assertAuthorityLocked(locked), true);
  assert.throws(() => assertAuthorityLocked(oneKey, "f125cd8d…"), /committee of length 1/);
  assert.throws(() => assertAuthorityLocked(null), /no maintenance authority/);
});

test("authorityOf reads the committee from the indexer response", async () => {
  assert.deepEqual(await authorityOf("https://indexer.preview.midnight.network/x", ADDR, reply(locked)), locked);
  assert.equal(await authorityOf("https://x", ADDR, reply(undefined)), null);
});

test("a mint is refused on a one-key or a 2-of-2 committee, and allowed on an empty or a governed committee", async () => {
  const governed = { threshold: 2, counter: 1, committee: [{}, {}, {}] };
  const twoOfTwo = { threshold: 2, counter: 1, committee: [{}, {}] };
  assert.equal(authorityAllowsMint(locked), true);
  assert.equal(authorityAllowsMint(governed), true);
  assert.equal(authorityAllowsMint(oneKey), false);
  assert.equal(authorityAllowsMint(twoOfTwo), false);
  for (const op of ["issue", "nft-mint", "sft-mint", "data-set"]) {
    await assert.rejects(issueGate(op, "https://x", ADDR, reply(oneKey)), /length 1.*Not issuing/);
    assert.equal(await issueGate(op, "https://x", ADDR, reply(locked)), true);
    assert.equal(await issueGate(op, "https://x", ADDR, reply(governed)), true);
  }
  await assert.rejects(issueGate("issue", "https://x", ADDR, reply(null)), /Not issuing/);
  assert.equal(await issueGate("transfer", "https://x", ADDR, reply(oneKey)), true);
  assert.equal(await issueGate("nft-move", "https://x", ADDR, reply(oneKey)), true);
});

test("the wiring: mode1 gates issue before any secret is stored or proved; the tester run locks before issue", () => {
  const mode1 = readFileSync(new URL("./mode1.mjs", import.meta.url), "utf8");
  const spend = mode1.slice(mode1.indexOf("export async function spendAccount"));
  const at = (needle) => spend.indexOf(needle);
  assert.ok(at("issueGate(op") > 0);
  assert.ok(at("issueGate(op") < at("prepareSpendCustody"), "gate must come before custody");
  assert.ok(at("prepareSpendCustody") < at("submitWithRetry"), "custody before proving");
  const run = readFileSync(new URL("./tester-run.mjs", import.meta.url), "utf8");
  const order = ["resumeOrDeploy(", "lockAuthority(", "assertAuthorityLocked(", "registerAccount(", "spendAccount("].map((n) => run.indexOf(n));
  assert.ok(order.every((v) => v > 0), "all steps present");
  assert.deepEqual([...order].sort((a, b) => a - b), order, "deploy, lock, assert, register, then spend/issue");
});
