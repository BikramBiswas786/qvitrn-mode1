import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { blake2b256Hex, canonicalJson, keccak256Hex } from "../lib/crypto.mjs";
import { runTreasuryRehearsal } from "../rehearse-treasury.mjs";
import { verifyBundleFile, verifyOutputDirectory } from "../verify-bundle.mjs";
import { runVerifyLive, TREASURY_CONTRACTS } from "../verify-live.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOL_ROOT = resolve(HERE, "..");

test("Keccak-256 and BLAKE2b-256 match standard test vectors", () => {
  assert.equal(keccak256Hex(""), "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470");
  assert.equal(blake2b256Hex(""), "0e5751c026e543b2e8ab2eb06099daa1d1e5df47778f7787faab45cdf12fe3a8");
});

test("Treasury rehearsal is deterministic, refuses 1-of-3, recovers 2-of-3, and verifies hybrid-7 rotation/rollback", () => {
  const dir = mkdtempSync(join(tmpdir(), "qvitrn-tc-"));
  try {
    const a = runTreasuryRehearsal({ outDir: dir });
    const b = runTreasuryRehearsal({ outDir: dir, writeFiles: false });
    assert.equal(a.bundle.status, "pass");
    assert.equal(a.bundle.manifestSha256, b.bundle.manifestSha256);
    assert.equal(canonicalJson(a.bundle), canonicalJson(b.bundle));
    assert.equal(a.bundle.rehearsal.shamir2of3.oneOfThreeRefused, true);
    assert.equal(a.bundle.rehearsal.shamir2of3.allTwoOfThreePairsRecovered, true);
    assert.equal(a.bundle.rehearsal.deadOperatorContinuity.quorumSignaturesVerified, true);
    assert.equal(a.bundle.rehearsal.hybrid7Governance.stepsPassed, 9);
    assert.equal(a.bundle.rehearsal.hybrid7Governance.appHashUnchanged, true);
    assert.equal(a.bundle.rehearsal.hybrid7Governance.stateAfterReplaceStillThere, true);
    assert.equal(verifyBundleFile(a.bundlePath).ok, true);

    // 1-byte tamper on Markdown report must fail verification.
    const report = readFileSync(a.reportPath, "utf8");
    writeFileSync(a.reportPath, `${report} `, "utf8");
    assert.equal(verifyBundleFile(a.bundlePath).ok, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Mocked live verification passes and CLI verify-bundle exits non-zero on 1-byte tamper", async () => {
  const dir = mkdtempSync(join(tmpdir(), "qvitrn-tc-live-"));
  try {
    const byAddress = new Map(TREASURY_CONTRACTS.map((c) => [c.address, c]));
    const mockFetch = async (_url, init) => {
      const { variables } = JSON.parse(init.body);
      const spec = byAddress.get(variables.a);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            contract: {
              address: spec.address,
              state: Buffer.from(`state-${spec.id}`).toString("hex"),
              maintenanceAuthority: {
                threshold: spec.expectedAuthority.threshold,
                counter: spec.expectedAuthority.minCounter,
                committee: Array.from({ length: spec.expectedAuthority.committeeLength }, () => ({ kind: "Ed25519" })),
              },
            },
          },
        }),
      };
    };

    const live = await runVerifyLive({ fetchImpl: mockFetch, outDir: dir, verifiedAtUtc: "2026-01-01T00:00:00.000Z" });
    runTreasuryRehearsal({ outDir: dir });
    const summary = verifyOutputDirectory(dir);
    assert.equal(summary.ok, true);
    assert.equal(summary.bundlesChecked, 2);

    const raw = readFileSync(live.bundlePath, "utf8");
    writeFileSync(live.bundlePath, raw.replace('"pass"', '"pasS"'), "utf8");
    const cli = spawnSync(process.execPath, [resolve(TOOL_ROOT, "verify-bundle.mjs"), live.bundlePath], {
      encoding: "utf8",
    });
    assert.notEqual(cli.status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Zero secret, banned-attribution, cross-tool import, or diary-date leakage", () => {
  const files = [];
  function walk(d) {
    for (const ent of readdirSync(d, { withFileTypes: true })) {
      if (ent.name === "output" || ent.name === "node_modules") continue;
      const full = join(d, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(?:mjs|json|md)$/.test(ent.name)) files.push(full);
    }
  }
  walk(TOOL_ROOT);

  const secretPat = /(?:wallet_seed|mnemonic|passphrase|private[_ -]?key|preimage)\s*[:=]\s*["'][0-9a-fA-F]{32,}/;
  const bannedBrand = new RegExp("\\b" + "gr" + "ok\\b", "i");
  const diaryDate = /\b(?:1[0-9]|2[0-9])\s+(?:Dec|December)\b/i;

  for (const f of files) {
    if (f.endsWith(".test.mjs")) continue;
    const text = readFileSync(f, "utf8");
    assert.equal(secretPat.test(text), false, `Secret pattern in ${f}`);
    assert.equal(bannedBrand.test(text), false, `Disallowed attribution in ${f}`);
    assert.equal(diaryDate.test(text), false, `Diary date in ${f}`);
    assert.equal(/migration-shield-tool|pq-compliance-tool|pilot-kit/.test(text), false, `Cross-tool reference in ${f}`);
  }
});
