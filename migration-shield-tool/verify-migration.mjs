#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { blake2b256Hex, canonicalJson, keccak256Hex, sha256Hex } from "./lib/crypto.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "..");
export const DEFAULT_OUT_DIR = resolve(HERE, "output");

function loadRequiredJson(filePath) {
  if (!existsSync(filePath)) {
    throw new Error(`Required evidence file missing: ${filePath}`);
  }
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function buildMigrationReport(bundle) {
  const m = bundle.migration;
  const lines = [
    "# Q-VITRN Migration Shield — Cross-Chain Continuity & Mithril Verification Report",
    "",
    `- **Schema Version:** \`${bundle.schemaVersion}\``,
    `- **Overall Status:** \`${bundle.status.toUpperCase()}\``,
    `- **Network Scope:** Cardano Preprod & Midnight Preview testnets only (\`mainnet: false\`)`,
    "",
    "## Digest & Binding Verification",
    "",
    `- **Keel Digest (consistent across 5 evidence artifacts):** \`${m.keelDigest}\``,
    `- **Midnight Bound (\`keccak256(pad32(firewall) || keelDigest)\`):** \`${m.midnightBound}\` (recomputed match: \`${m.recomputedMidnightBoundMatch}\`)`,
    `- **13-Word Packed Intent Hash:** \`${m.intentHash}\` (recomputed match: \`${m.recomputedIntentHashMatch}\`)`,
    `- **Continuity-Pin (Preview):** \`${m.continuityPin.contract}\` (bind block \`${m.continuityPin.bindBlock}\`) ↔ Cardano Preprod settlement \`${m.continuityPin.cardanoSettlementTx}\``,
    `- **Exit-1 (Preview):** \`${m.exit1.contract}\` (block \`${m.exit1.block}\`, committee \`${m.exit1.committeeThreshold}-of-${m.exit1.committeeLength}\`)`,
    `- **Intent-Pin (Preview):** \`${m.intentPinContract}\` (block \`${m.intentPinBlock}\`)`,
    `- **Dual Hash Binding (Keel descriptor):** BLAKE2b-256 \`${m.keelDualHash.cardanoBlake2b256.slice(0, 16)}…\` | Keccak-256 \`${m.keelDualHash.midnightKeccak256.slice(0, 16)}…\``,
    "",
    "## Mithril Finality & Certificate Consistency (Cardano Preprod)",
    "",
    `- **Recovery Transaction:** \`${m.mithril.recoverTx}\` (block \`${m.mithril.blockNumber}\`, slot \`${m.mithril.slotNumber}\`)`,
    `- **Latest Mithril Depth:** \`${m.mithril.latestDepth}\` blocks (Cardano \`k = ${m.mithril.cardanoK}\`, depth >= k: \`${m.mithril.latestDepthMeetsK}\`, verified: \`${m.mithril.latestVerified}\`)`,
    `- **Prior Mithril Depth:** \`${m.mithril.priorDepth}\` blocks (depth >= k: \`${m.mithril.priorDepthMeetsK}\`, verified: \`${m.mithril.priorVerified}\`)`,
    `- **Genesis Verification Key Match:** \`${m.mithril.genesisKeyMatches}\``,
    "",
    "## Honest Technical Limits",
    "",
    "- **No on-chain Mithril or RISC Zero verifier in Compact 0.37.0:** Midnight contracts cannot verify a Mithril certificate or external SNARK proof on-chain.",
    "- **Indexer-attested Cardano check:** Cardano Preprod observations are verified via Mithril aggregator certificates and Koios indexer reads, not a trustless light client inside Midnight.",
    "- **Not a bridge:** Storing a continuity digest on Midnight does not move or unlock ADA on Cardano.",
    "- **Classical / elliptic-curve boundary:** Compact proof is an elliptic-curve zk-SNARK; classical Ed25519; no on-chain ML-DSA verification; not end-to-end post-quantum; not mainnet.",
    "- **Mainnet Gate:** Independent third-party security audit required before any mainnet deployment or production funds.",
    "",
  ];
  return `${lines.join("\n")}\n`;
}

export function runVerifyMigration(options = {}) {
  const evidenceDir = options.evidenceDir ?? resolve(REPO_ROOT, "evidence");
  const outDir = options.outDir ? resolve(options.outDir) : DEFAULT_OUT_DIR;
  const writeFiles = options.writeFiles !== false;

  const files = {
    keelFlow: resolve(evidenceDir, "keel-qvitrn-flow.json"),
    mithrilLatest: resolve(evidenceDir, "mithril-light-latest.json"),
    mithrilPreprod: resolve(evidenceDir, "mithril-light-preprod.json"),
    exit1: resolve(evidenceDir, "exit1-preview.json"),
    unified: resolve(evidenceDir, "unified-crosschain-receipt.json"),
    threeGaps: resolve(evidenceDir, "three-gaps-preview.json"),
  };

  const keelFlow = loadRequiredJson(files.keelFlow);
  const mithrilLatest = loadRequiredJson(files.mithrilLatest);
  const mithrilPreprod = loadRequiredJson(files.mithrilPreprod);
  const exit1 = loadRequiredJson(files.exit1);
  const unified = loadRequiredJson(files.unified);
  const threeGaps = loadRequiredJson(files.threeGaps);

  const keelDigest = unified.sourceChain.keelDigest;
  const keelDigestMatches =
    mithrilLatest.keelDigest === keelDigest &&
    mithrilPreprod.keelDigest === keelDigest &&
    exit1.keelDigest === keelDigest &&
    threeGaps.continuity.digest === keelDigest;

  if (!keelDigestMatches) {
    throw new Error("Keel digest mismatch across migration evidence artifacts");
  }

  const fwBytes = Buffer.from(unified.sourceChain.firewall, "hex");
  const kdBytes = Buffer.from(keelDigest, "hex");
  const pad32Fw = Buffer.concat([fwBytes, Buffer.alloc(32 - fwBytes.length)]);
  const recomputedMidnightBound = keccak256Hex(Buffer.concat([pad32Fw, kdBytes]));
  const midnightBound = unified.bridgeBinding.midnightBound;
  const recomputedMidnightBoundMatch =
    recomputedMidnightBound === midnightBound &&
    mithrilLatest.midnightBound === midnightBound &&
    mithrilPreprod.midnightBound === midnightBound &&
    unified.targetChain.intentWord9Data === midnightBound &&
    threeGaps.continuity.bound === midnightBound;

  if (!recomputedMidnightBoundMatch) {
    throw new Error("Recomputed midnightBound does not match recorded evidence");
  }

  const packedWords = Buffer.concat(
    unified.targetChain.words.map((w) => Buffer.from(w.hex, "hex"))
  );
  const recomputedIntentHash = keccak256Hex(packedWords);
  const recomputedIntentHashMatch = recomputedIntentHash === unified.targetChain.intentHash;
  if (!recomputedIntentHashMatch) {
    throw new Error("Recomputed 13-word intentHash does not match unified-crosschain-receipt.json");
  }

  const recoverTx = unified.sourceChain.recover;
  const mithrilRecoverMatch =
    mithrilLatest.recover_tx === recoverTx && mithrilPreprod.recover_tx === recoverTx;
  const genesisKeyMatches =
    mithrilLatest.genesis_verification_key === mithrilPreprod.genesis_verification_key;
  const latestDepthMeetsK = mithrilLatest.depth >= mithrilLatest.cardano_k;
  const priorDepthMeetsK = mithrilPreprod.depth >= mithrilPreprod.cardano_k;
  const mithrilAllValid =
    mithrilRecoverMatch &&
    genesisKeyMatches &&
    mithrilLatest.verified === true &&
    mithrilPreprod.verified === true &&
    latestDepthMeetsK &&
    priorDepthMeetsK;

  if (!mithrilAllValid) {
    throw new Error("Mithril certificate verification checks failed");
  }

  const continuity = threeGaps.continuity;
  const continuityChecksPass =
    continuity.boundMatch === true &&
    continuity.digestMatch === true &&
    continuity.spentMatch === true &&
    continuity.contract.startsWith("ac46d932") &&
    continuity.spentTx.startsWith("d35a603d");

  if (!continuityChecksPass) {
    throw new Error("continuity-pin <-> Cardano Preprod settlement check failed");
  }

  const cardanoBlake2b256 = blake2b256Hex(keelFlow.descriptor);
  const midnightKeccak256 = keccak256Hex(keelFlow.descriptor);

  const localEvidence = Object.entries(files).map(([key, filePath]) => ({
    key,
    file: `evidence/${filePath.split("/").pop()}`,
    sha256: sha256Hex(readFileSync(filePath)),
  }));

  const baseBundle = {
    schemaVersion: "qvitrn-migration-shield-bundle-v1",
    deterministic: true,
    readOnly: true,
    status: "pass",
    claims: {
      networkScope: "cardano-preprod-and-midnight-preview-testnet-only",
      proofSystem: "elliptic-curve zk-SNARK",
      signatureScheme: "classical Ed25519 + Keccak-256 preimage",
      onChainMithrilVerifier: false,
      onChainRiscZeroVerifier: false,
      compactCompilerLimit: "Compact 0.37.0 has no on-chain Mithril or RISC Zero verifier",
      mlDsaOnChain: false,
      endToEndPostQuantum: false,
      mainnet: false,
      auditGateRequiredBeforeMainnet: true,
    },
    migration: {
      keelDigest,
      keelDigestMatches,
      midnightBound,
      recomputedMidnightBoundMatch,
      intentHash: unified.targetChain.intentHash,
      recomputedIntentHashMatch,
      intentPinContract: unified.targetChain.postedSeparately.contract,
      intentPinBlock: unified.targetChain.postedSeparately.block,
      continuityPin: {
        contract: continuity.contract,
        deployBlock: continuity.blocks.deploy,
        bindBlock: continuity.blocks.bind,
        bindTx: continuity.bindTx,
        cardanoSettlementTx: continuity.spentTx,
        allMatchesVerified: continuityChecksPass,
      },
      exit1: {
        contract: exit1.contract,
        block: exit1.block,
        bindBlock: exit1.bindBlock,
        committeeThreshold: exit1.committee.threshold,
        committeeLength: exit1.committee.length,
        keelDigest: exit1.keelDigest,
      },
      mithril: {
        aggregator: mithrilLatest.aggregator,
        recoverTx,
        blockNumber: mithrilLatest.block_number,
        slotNumber: mithrilLatest.slot_number,
        cardanoK: mithrilLatest.cardano_k,
        latestCertificateHash: mithrilLatest.certificate_hash,
        latestDepth: mithrilLatest.depth,
        latestDepthMeetsK,
        latestVerified: mithrilLatest.verified,
        priorCertificateHash: mithrilPreprod.certificate_hash,
        priorDepth: mithrilPreprod.depth,
        priorDepthMeetsK,
        priorVerified: mithrilPreprod.verified,
        genesisKeyMatches,
      },
      keelDualHash: {
        descriptorSha256: sha256Hex(keelFlow.descriptor),
        cardanoBlake2b256,
        midnightKeccak256,
        continuityAddress: keelFlow.continuityAddress,
        confirmedTx: keelFlow.tx,
      },
    },
  };

  const reportMarkdown = buildMigrationReport(baseBundle);
  const reportSha256 = sha256Hex(reportMarkdown);

  const manifest = {
    algorithm: "sha256",
    reportFile: "migration-shield-report.md",
    reportSha256,
    localEvidence,
  };

  const bundleWithoutRootHash = { ...baseBundle, manifest };
  const manifestSha256 = sha256Hex(canonicalJson(bundleWithoutRootHash));
  const finalBundle = { ...bundleWithoutRootHash, manifestSha256 };

  const bundlePath = join(outDir, "migration-shield-bundle.json");
  const reportPath = join(outDir, "migration-shield-report.md");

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
  const { bundle, bundlePath, reportPath } = runVerifyMigration({ outDir });
  console.log(
    JSON.stringify(
      {
        status: bundle.status,
        keelDigest: bundle.migration.keelDigest,
        midnightBound: bundle.migration.midnightBound,
        recomputedMidnightBoundMatch: bundle.migration.recomputedMidnightBoundMatch,
        recomputedIntentHashMatch: bundle.migration.recomputedIntentHashMatch,
        mithrilLatestDepth: bundle.migration.mithril.latestDepth,
        continuityPinContract: bundle.migration.continuityPin.contract,
        manifestSha256: bundle.manifestSha256,
        bundlePath,
        reportPath,
      },
      null,
      2
    )
  );
}
