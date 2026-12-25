import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const hybrid9 = readFileSync(new URL("../contracts/qvitrn-hybrid-9.compact", import.meta.url), "utf8");
const token1 = readFileSync(new URL("../contracts/qvitrn-token-1.compact", import.meta.url), "utf8");

test("hybrid-9 rotates on spend and does not reuse hybrid-6 domains", () => {
  assert.match(hybrid9, /qvitrn-hybrid-key9/);
  assert.match(hybrid9, /qvitrn-hybrid-reg9/);
  assert.match(hybrid9, /pad\(32, "qvitrn-hybrid-9"\)/);
  assert.doesNotMatch(hybrid9, /qvitrn-hybrid-key6/);
  assert.doesNotMatch(hybrid9, /58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df/);
  assert.match(hybrid9, /keyOf\(here, accountPublic, nextSecret\(\)\) == nextKeyPublic/);
  assert.match(hybrid9, /ed25519Verify<32>\(intent, sig, pk\)/);
  assert.match(hybrid9, /keyHash\.insert\(accountPublic, disclose\(nextKeyPublic\)\)/);
  assert.match(hybrid9, /recipientPublic != accountPublic, "same account"/);
  assert.match(hybrid9, /export circuit exit\(/);
  assert.match(hybrid9, /qvitrn-hybrid-exit9/);
  assert.match(hybrid9, /export ledger exitReceipt/);
  assert.match(hybrid9, /export ledger accountExit/);
});

test("token-1 still does not rotate: nextSecret is declared and never called", () => {
  assert.match(token1, /witness nextSecret\(\)/);
  const calls = token1.replace(/witness nextSecret\(\)/, "witness UNUSED");
  assert.doesNotMatch(calls, /nextSecret\(\)/);
});

test("hybrid-9 deploy gate refuses empty and one-key, opens for 2-of-3", () => {
  const dir = mkdtempSync(join(tmpdir(), "h9-"));
  const empty = join(dir, "empty.json");
  const one = join(dir, "one.json");
  const two = join(dir, "two.json");
  writeFileSync(empty, JSON.stringify({ length: 0, threshold: 1 }));
  writeFileSync(one, JSON.stringify({ length: 1, threshold: 1 }));
  writeFileSync(two, JSON.stringify({ length: 3, threshold: 2 }));
  const run = (file) => spawnSync(process.execPath, ["scripts/hybrid9-deploy-gate.mjs", file], { encoding: "utf8" });
  const missing = spawnSync(process.execPath, ["scripts/hybrid9-deploy-gate.mjs"], { encoding: "utf8" });
  assert.equal(missing.status, 2);
  assert.equal(run(empty).status, 2);
  assert.equal(run(one).status, 2);
  assert.equal(run(two).status, 0);
});
