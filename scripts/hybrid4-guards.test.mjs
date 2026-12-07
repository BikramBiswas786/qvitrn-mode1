// Source guard checks for contracts/qvitrn-hybrid-4.compact (profile hybrid-4s).
// These are not a Compact proof and not a Preview transaction.
// A check fails when its assert line is removed from the source text.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const SRC = new URL("../contracts/qvitrn-hybrid-4.compact", import.meta.url);

const GUARDS = [
  'assert(accountOf(pqSecret()) == accountPublic, "account id")',
  'assert(keyOf(here, accountPublic, pqSecret()) == keyPublic, "pq rejected")',
  'assert(nextKeyPublic != pad(32, ""), "next key")',
  'assert(nextKeyPublic != current, "reused key")',
  'assert(held + amountPublic >= held, "overflow")',
  'assert(amountPublic <= held, "balance")',
];

function present(source) {
  return GUARDS.every((line) => source.includes(line));
}

const source = readFileSync(SRC, "utf8");

test("hybrid-4s source contains the Option S and spend guards", () => {
  assert.equal(source.includes("qvitrn-hybrid-4s"), true);
  assert.equal(present(source), true);
});

test("removed guard: deleting the account-id assert fails the check", () => {
  const stripped = source.replace(GUARDS[0], "");
  assert.equal(present(stripped), false);
});

test("removed guard: deleting the reused-key assert fails the check", () => {
  const stripped = source.replace('assert(nextKeyPublic != current, "reused key");', "");
  assert.equal(present(stripped), false);
});

test("removed guard: deleting the overflow assert fails the check", () => {
  const line = 'assert(held + amountPublic >= held, "overflow");';
  assert.equal(source.includes(line), true);
  const stripped = source.split(line).join("");
  assert.equal(stripped.includes(line), false);
  assert.equal(present(stripped), false);
});

test("hybrid-3 historical file is not this profile", () => {
  const historical = readFileSync(new URL("../contracts/qvitrn-hybrid-3.compact", import.meta.url), "utf8");
  assert.equal(historical.includes("qvitrn-account-seed4"), false);
  assert.equal(historical.includes("qvitrn-hybrid-key3"), true);
});
