import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { assertVerifyingKey } from "./committee/keys.mjs";

const body = JSON.parse(readFileSync(new URL("../evidence/exit1-committee-public.json", import.meta.url), "utf8"));

test("the published exit-1 committee is three verifying keys and no signing key", () => {
  assert.equal(body.threshold, 2);
  assert.equal(body.members.length, 3);
  const text = JSON.stringify(body);
  assert.doesNotMatch(text, /signingKey|seed|preimage/);
  const seen = new Set();
  for (const member of body.members) {
    assertVerifyingKey(member.verifyingKey);
    assert.equal(seen.has(member.verifyingKey.value), false);
    seen.add(member.verifyingKey.value);
  }
});
