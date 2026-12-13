import { test } from "node:test";
import assert from "node:assert/strict";
import { runChecks, EXPECTED } from "../src/math.js";
import { PROFILES } from "../src/profiles.js";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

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

const PUBLISHED = [
  "Mode 1 keyOf (Keccak-256): c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1",
  "Mode 2 keyOf (SHA-256):    8d050c138f0a1efbbcbdb993ad82ac343eafb95379bf095fa8d5b8f44b764f6b",
  "Mode 1 intent, issue 25: 9f89be7b2ded2fa22c6a7d2891141a77315828f4b1d10e30c72fe40df445b72a",
];
const here = (p) => new URL(p, import.meta.url).pathname;

test("copyable Node script prints the published vectors", () => {
  const r = spawnSync("node", [here("../examples/check.mjs")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.stdout.trim().split("\n"), PUBLISHED);
});

test("copyable Python script prints the published vectors", (t) => {
  const py = [here("../../.venv/bin/python"), "python3"].find((p) => p === "python3" || existsSync(p));
  const probe = spawnSync(py, ["-c", "from Crypto.Hash import keccak"], { encoding: "utf8" });
  if (probe.status !== 0) return t.skip("pycryptodome is not installed (pip install -r checker/requirements.txt in a venv)");
  const r = spawnSync(py, [here("../examples/check.py")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.stdout.trim().split("\n"), PUBLISHED);
});

test("scripts carry the test-values warning and no real-key words in labels", () => {
  const page = readFileSync(new URL("../src/index.html", import.meta.url), "utf8");
  assert.ok(page.includes("Use test values only. Never put a real wallet phrase or key in this script."));
  for (const f of ["check.mjs", "check.py"]) {
    const src = readFileSync(new URL("../examples/" + f, import.meta.url), "utf8");
    assert.ok(!/secret/i.test(src), f + " avoids the word secret");
    assert.ok(src.includes("test value"));
  }
});

test("the page has no form field besides the Advanced switch, the lookup box and guide search", () => {
  const page = readFileSync(new URL("../src/index.html", import.meta.url), "utf8");
  const fields = [...page.matchAll(/<(input|textarea|select)\b[^>]*>/g)].map((m) => m[0].match(/id="([^"]+)"/)?.[1]);
  assert.deepEqual(fields.sort(), ["advanced", "lookupInput", "search"]);
});
