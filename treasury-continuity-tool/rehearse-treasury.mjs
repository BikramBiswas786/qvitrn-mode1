#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  blake2b256Hex,
  canonicalJson,
  deriveEphemeralEd25519,
  keccak256Hex,
  sha256Bytes,
  sha256Hex,
  shamirCombine2of3,
  shamirSplit2of3,
} from "./lib/crypto.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "..");
export const DEFAULT_OUT_DIR = resolve(HERE, "output");

function loadRequiredJson(filePath) {
  if (!existsSync(filePath)) throw new Error(`Required evidence file missing: ${filePath}`);
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function buildTreasuryReport(bundle) {
  const r = bundle.rehearsal;
  const lines = [
    "# Q-VITRN Treasury Continuity Rehearsal Report",
    "",
    `- **Schema Version:** \`${bundle.schemaVersion}\``,
    `- **Overall Status:** \`${bundle.status.toUpperCase()}\``,
    `- **Deterministic Zero-Network Rehearsal:** \`${bundle.deterministic}\` (ephemeral in-memory test keys only; zero secrets written to disk)`,
    `- **Network Scope:** Midnight Preview & Preprod testnets only (\`mainnet: false\`)`,
    "",
    "## 1. Shamir 2-of-3 Custody Split & Recovery",
    "",
    `- **Ephemeral Custody Commitment (SHA-256):** \`${r.shamir2of3.secretCommitmentSha256}\``,
    `- **1-of-3 Recovery Refused:** \`${r.shamir2of3.oneOfThreeRefused}\` (\`${r.shamir2of3.oneOfThreeError}\`)`,
    `- **All 2-of-3 Pairs Recovered Identically:** \`${r.shamir2of3.allTwoOfThreePairsRecovered}\` (pairs \`1+2\`, \`1+3\`, \`2+3\`)`,
    "",
    "## 2. Dead-Operator Continuity Digest Binding (Keel / `continuity-pin` Semantics)",
    "",
    `- **Primary Operator (Simulated Offline):** \`${r.deadOperatorContinuity.offlinePrimaryOperator}\``,
    `- **Successor Quorum Signers (2-of-3):** ${r.deadOperatorContinuity.successorQuorumSigners.map((s) => `\`${s}\``).join(", ")}`,
    `- **Continuity Descriptor BLAKE2b-256 (Cardano domain):** \`${r.deadOperatorContinuity.cardanoBlake2b256}\``,
    `- **Continuity Descriptor Keccak-256 (Midnight domain):** \`${r.deadOperatorContinuity.midnightKeccak256}\``,
    `- **2-of-3 Quorum Signatures Verified:** \`${r.deadOperatorContinuity.quorumSignaturesVerified}\``,
    "",
    "## 3. Governed `hybrid-7` Verifier-Key Rotation & Rollback Cross-Check",
    "",
    `- **Preprod \`hybrid-7\` Contract:** \`${r.hybrid7Governance.contract}\` (run \`${r.hybrid7Governance.runId}\`, block \`${r.hybrid7Governance.block}\`)`,
    `- **Steps Passed:** \`${r.hybrid7Governance.stepsPassed}/${r.hybrid7Governance.stepsTotal}\` (including \`one-key-refused\`, \`replace\`, \`verify-after\`, \`rollback\`, \`authority-rotation\`, \`empty-committee-contrast\`, \`client-follow\`)`,
    `- **Application State Hash Unchanged Across Rotation:** \`${r.hybrid7Governance.appHashUnchanged}\` (\`${r.hybrid7Governance.appHash}\`)`,
    `- **State Preserved Across Rollback:** \`${r.hybrid7Governance.stateAfterReplaceStillThere}\``,
    `- **Rotated Maintenance Authority:** \`${r.hybrid7Governance.authority.threshold}-of-${r.hybrid7Governance.authority.length}\` (counter \`${r.hybrid7Governance.authority.counter}\`)`,
    `- **Preprod Suite Cross-Check (\`evidence/preprod-suite.json\`):** run \`${r.preprodSuiteCrossCheck.runId}\`, \`${r.preprodSuiteCrossCheck.profilesPassed}/${r.preprodSuiteCrossCheck.profilesTotal}\` profiles passed, hybrid7 address matches: \`${r.preprodSuiteCrossCheck.hybrid7AddressMatches}\``,
    "",
    "## Honest Technical Limits",
    "",
    "- **Testnet Evidence & Ephemeral Keys Only:** This rehearsal uses disposable deterministic in-memory keys and never reads `/workspace/secrets/*` or writes private keys to disk.",
    "- **Cryptographic Boundary:** Compact proof is an elliptic-curve zk-SNARK; maintenance authority and registration use classical Ed25519; spend paths use Keccak-256 preimage; no on-chain ML-DSA (`mlDsaOnChain: false`, `endToEndPostQuantum: false`).",
    "- **Mainnet Gate:** Independent third-party security audit required before any mainnet deployment or production treasury funds.",
    "",
  ];
  return `${lines.join("\n")}\n`;
}

export function runTreasuryRehearsal(options = {}) {
  const repoRoot = options.repoRoot ? resolve(options.repoRoot) : REPO_ROOT;
  const outDir = options.outDir ? resolve(options.outDir) : DEFAULT_OUT_DIR;
  const writeFiles = options.writeFiles !== false;

  const hybrid7Path = resolve(repoRoot, "evidence/preprod-hybrid7.json");
  const suitePath = resolve(repoRoot, "evidence/preprod-suite.json");
  const hybrid7 = loadRequiredJson(hybrid7Path);
  const suite = loadRequiredJson(suitePath);

  /* 1. Ephemeral in-memory Shamir 2-of-3 split & recovery */
  const ephemeralSecret = sha256Bytes("qvitrn-treasury-rehearsal-custody-secret-v1");
  const ephemeralSlope = sha256Bytes("qvitrn-treasury-rehearsal-custody-slope-v1");
  const secretCommitmentSha256 = sha256Hex(ephemeralSecret);
  const shares = shamirSplit2of3(ephemeralSecret, ephemeralSlope);

  let oneOfThreeRefused = false;
  let oneOfThreeError = "";
  try {
    shamirCombine2of3([shares[0]]);
  } catch (err) {
    oneOfThreeRefused = true;
    oneOfThreeError = err.message;
  }
  if (!oneOfThreeRefused) throw new Error("1-of-3 Shamir recovery must fail");

  const pairChecks = [
    ["1+2", [shares[0], shares[1]]],
    ["1+3", [shares[0], shares[2]]],
    ["2+3", [shares[1], shares[2]]],
  ].map(([pair, subset]) => {
    const recovered = shamirCombine2of3(subset);
    const matches = Buffer.compare(recovered, ephemeralSecret) === 0;
    return { pair, recoveredCommitmentSha256: sha256Hex(recovered), matches };
  });
  const allTwoOfThreePairsRecovered = pairChecks.every((p) => p.matches);
  if (!allTwoOfThreePairsRecovered) throw new Error("2-of-3 Shamir recovery failed");

  /* 2. Dead-operator continuity digest binding (Keel / continuity-pin semantics) */
  const op1 = deriveEphemeralEd25519("treasury-operator-1-primary-offline");
  const op2 = deriveEphemeralEd25519("treasury-operator-2-successor-a");
  const op3 = deriveEphemeralEd25519("treasury-operator-3-successor-b");

  const continuityDescriptor = canonicalJson({
    policy: "qvitrn-treasury-continuity-v1",
    quorum: "2-of-3",
    offlinePrimaryOperatorPubKey: op1.publicKeyHex,
    successorCommitteePubKeys: [op2.publicKeyHex, op3.publicKeyHex],
    custodyCommitmentSha256: secretCommitmentSha256,
    targetHybrid7Contract: hybrid7.address,
  });
  const cardanoBlake2b256 = blake2b256Hex(continuityDescriptor);
  const midnightKeccak256 = keccak256Hex(continuityDescriptor);

  const sig2 = op2.sign(midnightKeccak256);
  const sig3 = op3.sign(midnightKeccak256);
  const quorumSignaturesVerified =
    op2.verify(midnightKeccak256, sig2) &&
    op3.verify(midnightKeccak256, sig3) &&
    !op1.verify(midnightKeccak256, sig2);

  if (!quorumSignaturesVerified) throw new Error("Successor 2-of-3 quorum signature verification failed");

  /* 3. Cross-check governed hybrid-7 verifier rotation & rollback evidence */
  const steps = Array.isArray(hybrid7.steps) ? hybrid7.steps : [];
  const stepByName = new Map(steps.map((s) => [s.name, s]));
  const requiredStepNames = [
    "baseline",
    "variant-build",
    "one-key-refused",
    "replace",
    "verify-after",
    "rollback",
    "authority-rotation",
    "empty-committee-contrast",
    "client-follow",
  ];
  for (const name of requiredStepNames) {
    const st = stepByName.get(name);
    if (!st || st.status !== "pass") {
      throw new Error(`hybrid-7 evidence missing passing step '${name}'`);
    }
  }
  const baseline = stepByName.get("baseline");
  const verifyAfter = stepByName.get("verify-after");
  const rollback = stepByName.get("rollback");
  const authorityRotation = stepByName.get("authority-rotation");

  const appHashUnchanged =
    baseline.appHash === verifyAfter.appHash && verifyAfter.unchanged === true;
  if (!appHashUnchanged || rollback.stateAfterReplaceStillThere !== true) {
    throw new Error("hybrid-7 rotation/rollback state invariance check failed");
  }

  const suiteProfiles = Array.isArray(suite.profiles) ? suite.profiles : [];
  const suiteProfilesPassed = suiteProfiles.filter((p) => p.status === "pass" && p.indexed === true).length;
  const hybrid7AddressMatches = suite.hybrid7 === hybrid7.address;
  if (!hybrid7AddressMatches || suiteProfilesPassed !== suiteProfiles.length) {
    throw new Error("preprod-suite.json cross-check failed");
  }

  const baseBundle = {
    schemaVersion: "qvitrn-treasury-continuity-rehearsal-v1",
    deterministic: true,
    readOnly: true,
    ephemeralKeysOnly: true,
    status: "pass",
    claims: {
      networkScope: "midnight-preview-and-preprod-testnet-only",
      proofSystem: "elliptic-curve zk-SNARK",
      signatureScheme: "classical Ed25519 maintenance committee + Keccak-256 preimage spend",
      mlDsaOnChain: false,
      endToEndPostQuantum: false,
      mainnet: false,
      auditGateRequiredBeforeMainnet: true,
    },
    rehearsal: {
      shamir2of3: {
        threshold: 2,
        totalShares: 3,
        secretCommitmentSha256,
        shareCommitmentsSha256: shares.map((s) => ({ x: s.x, sha256: sha256Hex(s.y) })),
        oneOfThreeRefused,
        oneOfThreeError,
        pairChecks,
        allTwoOfThreePairsRecovered,
      },
      deadOperatorContinuity: {
        offlinePrimaryOperator: op1.label,
        successorQuorumSigners: [op2.label, op3.label],
        cardanoBlake2b256,
        midnightKeccak256,
        quorumSignaturesVerified,
      },
      hybrid7Governance: {
        contract: hybrid7.address,
        network: hybrid7.network,
        runId: hybrid7.run,
        block: hybrid7.block,
        stepsTotal: steps.length,
        stepsPassed: steps.filter((s) => s.status === "pass").length,
        oneKeyRefusedVerified: stepByName.get("one-key-refused").status === "pass",
        replaceTx: stepByName.get("replace").tx,
        rollbackTx: rollback.tx,
        authorityRotationTx: authorityRotation.tx,
        appHash: baseline.appHash,
        appHashUnchanged,
        stateAfterReplaceStillThere: rollback.stateAfterReplaceStillThere,
        authority: {
          threshold: authorityRotation.threshold,
          length: authorityRotation.length,
          counter: authorityRotation.counter,
        },
      },
      preprodSuiteCrossCheck: {
        runId: suite.run,
        profilesTotal: suiteProfiles.length,
        profilesPassed: suiteProfilesPassed,
        hybrid7AddressMatches,
      },
    },
  };

  const reportMarkdown = buildTreasuryReport(baseBundle);
  const manifest = {
    algorithm: "sha256",
    reportFile: "treasury-rehearsal-report.md",
    reportSha256: sha256Hex(reportMarkdown),
    sources: [
      { file: "evidence/preprod-hybrid7.json", sha256: sha256Hex(readFileSync(hybrid7Path)) },
      { file: "evidence/preprod-suite.json", sha256: sha256Hex(readFileSync(suitePath)) },
    ],
  };

  const bundleWithoutRootHash = { ...baseBundle, manifest };
  const manifestSha256 = sha256Hex(canonicalJson(bundleWithoutRootHash));
  const finalBundle = { ...bundleWithoutRootHash, manifestSha256 };

  const bundlePath = join(outDir, "treasury-rehearsal-bundle.json");
  const reportPath = join(outDir, "treasury-rehearsal-report.md");

  if (writeFiles) {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(bundlePath, `${JSON.stringify(finalBundle, null, 2)}\n`, "utf8");
    writeFileSync(reportPath, reportMarkdown, "utf8");
  }

  return { bundle: finalBundle, bundlePath, reportPath };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  let outDir = DEFAULT_OUT_DIR;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--out-dir" && args[i + 1]) {
      outDir = resolve(args[i + 1]);
      i += 1;
    }
  }
  const { bundle, bundlePath, reportPath } = runTreasuryRehearsal({ outDir });
  console.log(
    JSON.stringify(
      {
        status: bundle.status,
        oneOfThreeRefused: bundle.rehearsal.shamir2of3.oneOfThreeRefused,
        allTwoOfThreePairsRecovered: bundle.rehearsal.shamir2of3.allTwoOfThreePairsRecovered,
        quorumSignaturesVerified: bundle.rehearsal.deadOperatorContinuity.quorumSignaturesVerified,
        hybrid7StepsPassed: `${bundle.rehearsal.hybrid7Governance.stepsPassed}/${bundle.rehearsal.hybrid7Governance.stepsTotal}`,
        appHashUnchanged: bundle.rehearsal.hybrid7Governance.appHashUnchanged,
        manifestSha256: bundle.manifestSha256,
        bundlePath,
        reportPath,
      },
      null,
      2
    )
  );
}
