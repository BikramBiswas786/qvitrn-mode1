#!/usr/bin/env node
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { canonicalJson, sha256Hex } from "./lib/crypto.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_OUT_DIR = resolve(HERE, "output");

export const PREPROD_INDEXER =
  process.env.MIDNIGHT_PREPROD_INDEXER_URL || "https://indexer.preprod.shielded.tools/api/v4/graphql";

export const COMPLIANCE_CONTRACTS = [
  {
    id: "token-1-preprod",
    profile: "qvitrn-token-1",
    network: "preprod",
    address: "b1a55cdbff20953288bc3cb927b28a61e2c4d734233f019cffc98496301028df",
    role: "Fungible token profile (Preprod)",
    expectedAuthority: { threshold: 1, committeeLength: 1, minCounter: 0 },
  },
  {
    id: "nft-1-preprod",
    profile: "qvitrn-nft-1",
    network: "preprod",
    address: "eafe1b44287827b94a68909fa4f19879bc037cc2e6611759b25d0f8ad95659b4",
    role: "Non-fungible token profile (Preprod)",
    expectedAuthority: { threshold: 1, committeeLength: 1, minCounter: 0 },
  },
  {
    id: "sft-et-1-preprod",
    profile: "qvitrn-sft-et-1",
    network: "preprod",
    address: "2956a31a0df764f1ce9c64a85f19f1df30143028553de4cadac7b79dc4e6b3af",
    role: "Semi-fungible token + expressed terms profile (Preprod)",
    expectedAuthority: { threshold: 1, committeeLength: 1, minCounter: 0 },
  },
];

const QUERY =
  "query($a: HexEncoded!) { contract(address: $a) { address state maintenanceAuthority { threshold counter committee { kind } } } }";

async function queryContract(target, fetchImpl) {
  const response = await fetchImpl(PREPROD_INDEXER, {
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
    indexerUrl: PREPROD_INDEXER,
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
    "# Q-VITRN Enterprise PQ Compliance — Live Preprod Asset Verification Report",
    "",
    `- **Schema Version:** \`${bundle.schemaVersion}\``,
    `- **Verified At (UTC):** \`${bundle.verifiedAtUtc}\``,
    `- **Overall Status:** \`${bundle.status.toUpperCase()}\``,
    `- **Network Scope:** Midnight Preprod testnet only (\`mainnet: false\`)`,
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
    "- Read-only Midnight Preprod indexer check; zero chain writes.",
    "- Elliptic-curve zk-SNARK; classical Ed25519 on `register`; Keccak-256 preimage on spend; no on-chain ML-DSA; not mainnet.",
    ""
  );
  return `${lines.join("\n")}\n`;
}

export async function runVerifyLive(options = {}) {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const outDir = options.outDir ? resolve(options.outDir) : DEFAULT_OUT_DIR;
  const verifiedAtUtc = options.verifiedAtUtc ?? new Date().toISOString();

  const contracts = [];
  for (const target of COMPLIANCE_CONTRACTS) {
    contracts.push(await queryContract(target, fetchImpl));
  }

  const baseBundle = {
    schemaVersion: "qvitrn-pq-compliance-live-v1",
    verifiedAtUtc,
    readOnly: true,
    status: contracts.every((c) => c.status === "pass") ? "pass" : "fail",
    claims: {
      networkScope: "midnight-preprod-testnet-only",
      proofSystem: "elliptic-curve zk-SNARK",
      signatureScheme: "classical Ed25519 on register; Keccak-256 preimage on spend",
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
    reportFile: "pq-compliance-live-report.md",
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
  const bundlePath = join(outDir, "pq-compliance-live-bundle.json");
  const reportPath = join(outDir, "pq-compliance-live-report.md");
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
