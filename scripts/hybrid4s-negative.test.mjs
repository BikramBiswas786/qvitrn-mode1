import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { pad } from "./lib/circuit-session.mjs";

function ensure(contract, out) {
  if (existsSync(new URL(`../managed/${out}/contract/index.js`, import.meta.url))) return;
  const compiled = spawnSync("compact", ["compile", "--skip-zk", contract, `managed/${out}`], { stdio: "inherit" });
  if (compiled.status !== 0) throw new Error(`compact compile failed for ${contract}`);
}

ensure("contracts/qvitrn-hybrid-4s.compact", "hybrid4s");

const hybrid4s = await import("../managed/hybrid4s/contract/index.js");
const secret0 = pad("secret-0");
const wrong = pad("secret-wrong");
const contractId = pad("contract");
const account = hybrid4s.pureCircuits.accountOf(secret0);
const key = hybrid4s.pureCircuits.keyOf(contractId, account, secret0);

test("hybrid-4s accountOf is deterministic and different secrets differ", () => {
  assert.deepEqual(hybrid4s.pureCircuits.accountOf(secret0), account);
  assert.notDeepEqual(hybrid4s.pureCircuits.accountOf(wrong), account);
});

test("hybrid-4s keyOf binds contract, account, and secret", () => {
  assert.deepEqual(hybrid4s.pureCircuits.keyOf(contractId, account, secret0), key);
  assert.notDeepEqual(hybrid4s.pureCircuits.keyOf(pad("other"), account, secret0), key);
  assert.notDeepEqual(hybrid4s.pureCircuits.keyOf(contractId, account, wrong), key);
});

test("hybrid-4s source refuses a reused next key, an empty next key, and an overflow", () => {
  const source = new URL("../contracts/qvitrn-hybrid-4s.compact", import.meta.url);
  const text = readFileSync(source, "utf8");
  assert.match(text, /nextKeyPublic != current, "reused key"/);
  assert.match(text, /nextKeyPublic != pad\(32, ""\), "next key"/);
  assert.match(text, /held \+ amountPublic >= held, "overflow"/);
  assert.match(text, /keyOf\(here, accountPublic, pqSecret\(\)\) == current, "pq rejected"/);
});
