import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { runGenerateComplianceReceipt } from "../generate-receipt.mjs";
import { canonicalJson } from "../lib/crypto.mjs";
import { verifyBundleFile, verifyOutputDirectory } from "../verify-bundle.mjs";
import { COMPLIANCE_CONTRACTS, runVerifyLive } from "../verify-live.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const TOOL_ROOT = resolve(HERE, "..");

test("Compliance receipt generator is deterministic and verifies register vs spend separation", () => {
  const dir = mkdtempSync(join(tmpdir(), "qvitrn-pqc-"));
  try {
    const a = runGenerateComplianceReceipt({ outDir: dir });
    const b = runGenerateComplianceReceipt({ outDir: dir, writeFiles: false });
    assert.equal(a.bundle.status, "pass");
    assert.equal(a.bundle.manifestSha256, b.bundle.manifestSha256);
    assert.equal(canonicalJson(a.bundle), canonicalJson(b.bundle));
    assert.equal(a.bundle.compliance.preprodSuite.profilesPassed, 6);
    assert.equal(a.bundle.compliance.assetProfiles.length, 3);
    for (const profile of a.bundle.compliance.assetProfiles) {
      assert.equal(profile.registerUsesEd25519, true);
      assert.equal(profile.spendPathSeparationVerified, true);
    }
    assert.equal(a.bundle.compliance.regulatoryMapping.nistCnsa20.onChainMlDsaPresent, false);
    assert.equal(a.bundle.compliance.regulatoryMapping.euDora.tamperEvidentSha256Manifest, true);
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
  const dir = mkdtempSync(join(tmpdir(), "qvitrn-pqc-live-"));
  try {
    const byAddress = new Map(COMPLIANCE_CONTRACTS.map((c) => [c.address, c]));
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
    runGenerateComplianceReceipt({ outDir: dir });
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
    assert.equal(/migration-shield-tool|treasury-continuity-tool|pilot-kit/.test(text), false, `Cross-tool reference in ${f}`);
  }
});
