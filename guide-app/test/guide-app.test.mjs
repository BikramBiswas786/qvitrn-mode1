import { test } from "node:test";
import assert from "node:assert/strict";
import { runChecks, EXPECTED } from "../src/math.js";
import { PROFILES } from "../src/profiles.js";

test("published vectors recompute", () => {
  const { vectors, refusals } = runChecks();
  for (const v of vectors) assert.equal(v.got, v.expected, v.title);
  assert.ok(EXPECTED.mode2Commitment.startsWith("8d050c13") && EXPECTED.mode2Commitment.endsWith("4f6b"));
  for (const r of refusals) assert.ok(r.pass, r.title);
});

test("profile table matches the guide's signature column", () => {
  const yes = PROFILES.filter((p) => p.ed25519 === "yes").map((p) => p.id).sort();
  assert.deepEqual(yes, ["grade2", "hybrid4", "hybrid4s", "hybrid5", "hybrid6", "hybrid7", "hybrid7b", "mode1", "mode2", "nftauth1"]);
  const word = PROFILES.filter((p) => p.ed25519 === "word").map((p) => p.id).sort();
  assert.deepEqual(word, ["nft1", "sftet1", "token1"]);
  const none = PROFILES.filter((p) => p.ed25519 === "none").map((p) => p.id).sort();
  assert.deepEqual(none, ["approval7", "fungible1", "governance1"]);
  for (const p of PROFILES) assert.equal(p.hash, p.id === "mode2" ? "SHA-256" : "Keccak-256", p.id);
});
