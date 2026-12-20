#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { canonicalJson, sha256Hex } from "./lib/crypto.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_OUT_DIR = resolve(HERE, "output");

export const PREVIEW_INDEXER =
  process.env.MIDNIGHT_PREVIEW_INDEXER_URL || "https://indexer.preview.midnight.network/api/v4/graphql";

export const MIGRATION_CONTRACTS = [
  {
    id: "continuity-pin-preview",
    profile: "qvitrn-continuity-pin",
    network: "preview",
    address: "ac46d9329068d45b67796b50d09008302c86ce5455837f1dfb1ea8b3f34351c6",
    role: "Indexed Keel continuity bind (Preview)",
    expectedAuthority: { threshold: 1, committeeLength: 1, minCounter: 0 },
  },
  {
    id: "exit-1-preview",
    profile: "qvitrn-exit-1",
    network: "preview",
    address: "3f2287d297fd78526404362eefdc186b7805797a5b55f13b9e67e80b38f7afbd",
    role: "Curve-retired exit profile with Keel digest (Preview)",
    expectedAuthority: { threshold: 2, committeeLength: 3, minCounter: 1 },
  },
  {
    id: "intent-pin-preview",
    profile: "qvitrn-intent-pin",
    network: "preview",
    address: "a44783bae11db76350aa014b01c69838d4202491d20b91c117ffabed4bf30da8",
    role: "13-word packed intent store (Preview)",
    expectedAuthority: { threshold: 2, committeeLength: 3, minCounter: 2 },
  },
  {
    id: "mode1-preview",
    profile: "qvitrn-hybrid-3 (Mode 1)",
    network: "preview",
    address: "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c",
    role: "Frozen compatibility baseline referenced by unified receipt (Preview)",
    expectedAuthority: { threshold: 1, committeeLength: 1, minCounter: 1 },
  },
];

const QUERY =
  "query($a: HexEncoded!) { contract(address: $a) { address state maintenanceAuthority { threshold counter committee { kind } } } }";

async function queryContract(target, fetchImpl) {
  const response = await fetchImpl(PREVIEW_INDEXER, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { a: target.address } }),
  });
  if (!response.ok) throw new Error(`Indexer HTTP ${response.status} for ${target.id}`);
  const body = await response.json();
  if (Array.isArray(body.errors) && body.errors.length > 0) {
    throw new Error(`Indexer GraphQL error for ${target.id}: ${body.errors[0].message}`);
  }
  const contract = body.data?.contract;
  if (!contract?.state) throw new Error(`No contract state returned for ${target.id}`);

  const auth = contract.maintenanceAuthority ?? {};
  const committeeLength = Array.isArray(auth.committee) ? auth.committee.length : null;
  const threshold = typeof auth.threshold === "number" ? auth.threshold : null;
  const counter = typeof auth.counter === "number" ? auth.counter : null;
  const stateBuffer = Buffer.from(contract.state, "hex");
  const stateSha256 = sha256Hex(stateBuffer);
  const exp = target.expectedAuthority;
  const authorityMatches =
    threshold === exp.threshold &&
    committeeLength === exp.committeeLength &&
    typeof counter === "number" &&
    counter >= exp.minCounter;

  return {
    id: target.id,
    profile: target.profile,
    network: target.network,
    indexerUrl: PREVIEW_INDEXER,
    address: contract.address,
    role: target.role,
    stateBytes: stateBuffer.length,
    stateSha256,
    maintenanceAuthority: { threshold, committeeLength, counter },
    expectedAuthority: exp,
    authorityMatches,
    status: authorityMatches ? "pass" : "fail",
  };
}

function buildLiveReport(bundle) {
  const lines = [
    "# Q-VITRN Migration Shield — Live Read-Only Contract Verification Report",
    "",
    `- **Schema Version:** \`${bundle.schemaVersion}\``,
    `- **Verified At (UTC):** \`${bundle.verifiedAtUtc}\``,
    `- **Overall Status:** \`${bundle.status.toUpperCase()}\``,
    `- **Network Scope:** Midnight Preview testnet only (\`mainnet: false\`)`,
    "",
    "| Contract ID | Address | Authority | State Bytes | State SHA-256 (prefix) | Status |",
    "| --- | --- | --- | ---: | --- | --- |",
  ];
  for (const c of bundle.contracts) {
    const auth = `${c.maintenanceAuthority.threshold}-of-${c.maintenanceAuthority.committeeLength} (counter ${c.maintenanceAuthority.counter})`;
    lines.push(
      `| \`${c.id}\` | \`${c.address.slice(0, 12)}…\` | ${auth} | ${c.stateBytes} | \`${c.stateSha256.slice(0, 16)}…\` | **${c.status}** |`
    );
  }
  lines.push(
    "",
    "## Technical Limits",
    "",
    "- Read-only indexer attestation; not a trustless light client or bridge.",
    "- Elliptic-curve zk-SNARK; classical Ed25519; no on-chain ML-DSA; no on-chain Mithril verifier in Compact 0.37.0; not mainnet.",
    ""
  );
  return `${lines.join("\n")}\n`;
}

export async function runVerifyLive(options = {}) {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const outDir = options.outDir ? resolve(options.outDir) : DEFAULT_OUT_DIR;
  const verifiedAtUtc = options.verifiedAtUtc ?? new Date().toISOString();

  const contracts = [];
  for (const target of MIGRATION_CONTRACTS) {
    contracts.push(await queryContract(target, fetchImpl));
  }

  const baseBundle = {
    schemaVersion: "qvitrn-migration-shield-live-v1",
    verifiedAtUtc,
    readOnly: true,
    status: contracts.every((c) => c.status === "pass") ? "pass" : "fail",
    claims: {
      networkScope: "midnight-preview-testnet-only",
      proofSystem: "elliptic-curve zk-SNARK",
      signatureScheme: "classical Ed25519 + Keccak-256 preimage",
      onChainMithrilVerifier: false,
      mlDsaOnChain: false,
      endToEndPostQuantum: false,
      mainnet: false,
      auditGateRequiredBeforeMainnet: true,
    },
    contracts,
  };

  const reportMarkdown = buildLiveReport(baseBundle);
  const manifest = {
    algorithm: "sha256",
    reportFile: "migration-live-report.md",
    reportSha256: sha256Hex(reportMarkdown),
    contracts: Object.fromEntries(
      contracts.map((c) => [
        c.id,
        { address: c.address, stateSha256: c.stateSha256, recordSha256: sha256Hex(canonicalJson(c)) },
      ])
    ),
  };

  const bundleWithoutRootHash = { ...baseBundle, manifest };
  const manifestSha256 = sha256Hex(canonicalJson(bundleWithoutRootHash));
  const finalBundle = { ...bundleWithoutRootHash, manifestSha256 };

  mkdirSync(outDir, { recursive: true });
  const bundlePath = join(outDir, "migration-live-bundle.json");
  const reportPath = join(outDir, "migration-live-report.md");
  writeFileSync(bundlePath, `${JSON.stringify(finalBundle, null, 2)}\n`, "utf8");
  writeFileSync(reportPath, reportMarkdown, "utf8");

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
  const { bundle, bundlePath, reportPath } = await runVerifyLive({ outDir });
  console.log(
    JSON.stringify(
      {
        status: bundle.status,
        verifiedAtUtc: bundle.verifiedAtUtc,
        contractsChecked: bundle.contracts.length,
        contractsPassed: bundle.contracts.filter((c) => c.status === "pass").length,
        manifestSha256: bundle.manifestSha256,
        bundlePath,
        reportPath,
      },
      null,
      2
    )
  );
  if (bundle.status !== "pass") process.exit(1);
}
