import { test } from "node:test";
import assert from "node:assert/strict";
import { runChecks, EXPECTED } from "../src/math.js";
import { PROFILES } from "../src/profiles.js";
import { readFileSync } from "node:fs";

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

test("evidence index records the two tester lookups", () => {
  const idx = JSON.parse(readFileSync(new URL("../content/evidence-index.json", import.meta.url), "utf8")).index;
  const mode1 = "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c";
  const issue = idx["0064fea128f190aa0a90b61a323eed3f1b8538604cf7a63eb881916bae0c2c1e3c"];
  assert.equal(issue.hash, "f956fff2225abdb2949af7e7b17abb0ada9818aa93a0e29dd7e01a0005cf8012");
  assert.equal(issue.height, 395627);
  assert.deepEqual(issue.actions.map((a) => [a.address, a.entryPoint]), [[mode1, "spend"]]);
  const reg = Object.values(idx).find((r) => r.hash === "3a295c3d8a398e432a706bcb6aa805253c9280bb211734dfcaa88f1f9f15b5fb");
  assert.ok(reg, "3a295c3d is in the evidence index");
  assert.equal(reg.height, 395563);
  assert.deepEqual(reg.actions.map((a) => [a.address, a.entryPoint]), [[mode1, "register"]]);
});
