# Q-VITRN Enterprise PQ Compliance Receipt Tool

Standalone, zero-dependency compliance receipt generator and verifier for Q-VITRN asset profiles (`token-1`, `nft-1`, and `sft-et-1` with expressed terms), producing deterministic SHA-256-sealed evidence bundles aligned with NIST CNSA 2.0 transition readiness and EU DORA audit-trail requirements.

Runs on **Node.js >= 22** with built-in modules only (no `npm install`, no wallet secrets, and zero chain writes).

## 5-Minute Quickstart

```bash
cd pq-compliance-tool

# 1. Run unit and tamper-rejection tests
npm test

# 2. Generate deterministic compliance receipt bundle (JSON + Markdown)
npm run generate-receipt

# 3. Run read-only live verification against Midnight Preprod indexer
npm run verify-live

# 4. Verify SHA-256 manifests of exported JSON bundles and Markdown reports offline
npm run verify-bundle
```

Generated bundles and Markdown reports are written to `pq-compliance-tool/output/` (gitignored).

## What This Tool Verifies

- **Preprod Asset Suite (`evidence/preprod-suite.json`):** Validates all 6 recorded Preprod profiles (`token-1`, `nft-1`, `sft-et-1`, `fungible-1`, `nft-auth-1`, `governance-1`) pass and are indexed (`runId: 49734027026`).
- **Explicit `register` vs. Spend Path Separation:** Statically inspects `contracts/qvitrn-token-1.compact`, `contracts/qvitrn-nft-1.compact`, and `contracts/qvitrn-sft-et-1.compact` to confirm:
  - `register` uses classical `ed25519Verify`.
  - Spend/update circuits (`transfer`, `burn`, `transferLot`, `setTerms`) use Keccak-256 preimage commitments with zero `ed25519Verify` calls.
- **Expressed Terms (`sft-et-1`) Receipt Integrity:** Computes a deterministic SHA-256 receipt digest over the indexed `sft-et-1` Preprod contract (`2956a31a…`), deploy block, and transaction hashes.
- **Live Read-Only Preprod Indexer Checks:** Queries Midnight Preprod public GraphQL indexer for `token-1` (`b1a55cdb…`), `nft-1` (`eafe1b44…`), and `sft-et-1` (`2956a31a…`).
- **Offline Tamper Detection:** `npm run verify-bundle` validates the canonical JSON manifest SHA-256 and companion Markdown report SHA-256, failing non-zero on a 1-byte modification.

## Exact Technical Limits

- **Testnet Evidence Only:** Midnight Preview and Preprod testnets only (`mainnet: false`).
- **Cryptographic Boundary:** Compact circuits prove over an elliptic-curve zk-SNARK; `register` uses classical Ed25519; spend paths use Keccak-256 preimages; no on-chain ML-DSA verification (`mlDsaOnChain: false`, `endToEndPostQuantum: false`).
- **Regulatory Scope:** Produces technical evidence artifacts to support NIST CNSA 2.0 transition planning and DORA ICT audit trails; does not substitute for legal certification or third-party compliance sign-off.
- **Mainnet Gate:** An independent third-party security audit is required before any mainnet deployment or production funds.
