import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { diffPins } from "./dependency-pins.mjs";
import { PYCRYPTODOME_SKIP, hasPycryptodome, skipUnless } from "./lib/tools.mjs";
import { collectLogAndArtifactFiles, scanText, scanTracked } from "./secret-scan.mjs";

const SHAPED = "00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff";

test("the asset-namespace checker matches the compiled fungible profile", { skip: skipUnless(hasPycryptodome, PYCRYPTODOME_SKIP) }, () => {
  const python = spawnSync("python3", ["checker/check-asset-namespace.py"], { encoding: "utf8" });
  assert.equal(python.status, 0, python.stderr);
  const key = spawnSync("python3", ["checker/check-keyof.py"], { encoding: "utf8" });
  assert.equal(key.status, 0, key.stderr);
});

test("secret scan rejects an assigned seed and pins match the manifest", () => {
  assert.ok(scanText("x", 'wallet_seed="' + SHAPED + '"').length > 0);
  assert.deepEqual(scanText("x", "public tx ab".repeat(20)), []);
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const pins = JSON.parse(readFileSync(new URL("../supply/pins.json", import.meta.url), "utf8"));
  assert.deepEqual(diffPins(pkg, pins), []);
});

test("secret scan rejects a secret-shaped string in a workflow log and an artifact", () => {
  const log = [
    "##[group]Run secrets preflight",
    'wallet_seed="' + SHAPED + '"',
    "QVITRN_WALLET_SEED is set",
  ].join("\n");
  assert.ok(scanText("runner/workflow.log", log).some((problem) => problem.includes("secret assignment")));
  const artifact = '{"network":"preview","seed":"' + SHAPED + '"}\n';
  assert.ok(scanText("artifact/wallet.json", artifact).some((problem) => problem.includes("seed field")));
  const publicArtifact = '{"tx":"' + "ab".repeat(32) + '","indexerHash":"' + "cd".repeat(32) + '"}\n';
  assert.deepEqual(scanText("evidence/runs.json", publicArtifact), []);
});

test("secret scan reads workflow logs and artifact files, and skips dependency trees", () => {
  const dir = mkdtempSync(join(tmpdir(), "qvitrn-scan-"));
  try {
    const log = join(dir, "workflow.log");
    const artifact = join(dir, "wallet.json");
    const publicJson = join(dir, "result.json");
    const nested = join(dir, "node_modules");
    mkdirSync(nested);
    writeFileSync(log, 'wallet_seed="' + SHAPED + '"\n');
    writeFileSync(artifact, '{"seed":"' + SHAPED + '"}\n');
    writeFileSync(publicJson, '{"tx":"' + "ab".repeat(32) + '"}\n');
    writeFileSync(join(nested, "wallet.json"), '{"seed":"' + SHAPED + '"}\n');
    const problems = scanTracked([log, artifact, publicJson]);
    assert.ok(problems.some((problem) => problem.startsWith(log + ":")));
    assert.ok(problems.some((problem) => problem.startsWith(artifact + ":")));
    assert.equal(problems.some((problem) => problem.startsWith(publicJson + ":")), false);
    const found = collectLogAndArtifactFiles(dir);
    assert.ok(found.includes(log));
    assert.ok(found.includes(artifact));
    assert.equal(found.some((file) => file.includes("node_modules")), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
