import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { COMPACT_SKIP, hasCompact, skipUnless } from "./lib/tools.mjs";

const source = readFileSync(new URL("../contracts/qvitrn-approval-7.compact", import.meta.url), "utf8");
const hybrid7 = readFileSync(new URL("../contracts/qvitrn-hybrid-7.compact", import.meta.url), "utf8");

test("approval-7 is a side-module registry and does not switch the proof system", () => {
  assert.match(source, /Approval registry. Side module, not the maintenance committee/);
  assert.match(source, /No authority over verifier keys/);
  assert.match(source, /The proof system is unchanged/);
  assert.match(source, /This module is deployed on Preview/);
  assert.match(source, /Not post-quantum upgrade governance/);
  assert.match(source, /side note in MIP #462 does not change that proposal/);
  assert.doesNotMatch(source, /Experimental approval registry/);
  assert.match(source, /constructor\(seat0In/);
  assert.match(source, /seatThreshold = 2/);
  assert.match(source, /seatCount = 3/);
  assert.match(source, /export circuit approve/);
  assert.match(source, /keccak256/);
  assert.match(source, /proofTag = pad\(32, "ec-snark"\)/);
  assert.equal(source.split("proofTag =").length - 1, 1);
  assert.doesNotMatch(source, /export circuit enroll/);
  assert.doesNotMatch(source, /export circuit replace/);
  assert.doesNotMatch(source, /export circuit reset/);
  assert.doesNotMatch(source, /ed25519Verify/);
  assert.doesNotMatch(source, /mlDsa65Verify\(/);
  assert.doesNotMatch(source, /VerifierKeyInsert/);
  assert.equal(source.split("seat0 =").length - 1, 1);
  assert.equal(source.split("seat1 =").length - 1, 1);
  assert.equal(source.split("seat2 =").length - 1, 1);
});

test("hybrid-7 and the rehearsal records are not this module", () => {
  assert.doesNotMatch(hybrid7, /export ledger seat0/);
  assert.doesNotMatch(hybrid7, /export circuit approve/);
  assert.doesNotMatch(hybrid7, /qvitrn-approval-7/);
  assert.doesNotMatch(hybrid7, /mlDsa65Verify\(/);
});

test("the compiler rejects a proof-system switch", { skip: skipUnless(hasCompact, COMPACT_SKIP) }, () => {
  const dir = mkdtempSync(join(tmpdir(), "qvitrn-probe-"));
  const src = join(dir, "probe.compact");
  writeFileSync(
    src,
    `pragma language_version 0.29.0;\nimport CompactStandardLibrary;\nexport circuit switchProof(message: Bytes<32>, sig: Bytes<32>, pk: Bytes<32>): [] {\n  assert(mlDsa65Verify(message, sig, pk), "pq");\n}\n`,
  );
  const compiled = spawnSync("compact", ["compile", "--skip-zk", src, join(dir, "out")], { encoding: "utf8" });
  assert.notEqual(compiled.status, 0);
  const text = `${compiled.stdout}\n${compiled.stderr}`;
  assert.match(text, /mlDsa65Verify/);
});
