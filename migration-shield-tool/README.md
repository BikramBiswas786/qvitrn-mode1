# Q-VITRN Migration Shield Tool

Standalone, zero-dependency cross-chain migration verification toolkit for Cardano Preprod and Midnight Preview testnets (Migration Shield + Mithril certificate consistency, exit/bridge receipt verification, and live read-only contract checks).

Runs on **Node.js >= 22** with built-in modules only (no `npm install`, no wallet secrets, and zero chain writes).

## 5-Minute Quickstart

```bash
cd migration-shield-tool

# 1. Run unit and tamper-rejection tests
npm test

# 2. Verify cross-chain continuity digests, 13-word intent hash, and Mithril finality certificates
npm run verify-migration

# 3. Run read-only live verification against Midnight Preview indexer
npm run verify-live

# 4. Verify SHA-256 manifests of exported JSON bundles and Markdown reports offline
npm run verify-bundle
```

Generated bundles and Markdown reports are written to `migration-shield-tool/output/` (gitignored).

## What This Tool Verifies

- **Cross-Chain Digest Binding:** Recomputes `midnightBound = keccak256(pad32(firewallHash) || keelDigest)` and confirms byte-for-byte agreement across `evidence/unified-crosschain-receipt.json`, `evidence/mithril-light-latest.json`, `evidence/mithril-light-preprod.json`, `evidence/exit1-preview.json`, and `evidence/three-gaps-preview.json`.
- **13-Word Packed Intent Hash:** Recomputes `keccak256` over the 13 Mode 1 intent words (`3666b150…`) pinned on `intent-pin` (`a44783ba…`).
- **Mithril Certificate Consistency:** Confirms `verified: true`, identical release-preprod genesis verification key across snapshots, and finality depth `>= k = 2160` blocks for recovery transaction `02b499a7…`.
- **Continuity-Pin Settlement Link:** Verifies `continuity-pin` (`ac46d932…`) ↔ Cardano Preprod settlement (`d35a603d…`) and dual-hash domain binding (`blake2b-256` on Cardano, `keccak-256` on Midnight).
- **Live Read-Only Indexer Checks:** Queries Midnight Preview public GraphQL indexer for `continuity-pin` (`ac46d932…`), `exit-1` (`3f2287d2…`), `intent-pin` (`a44783ba…`), and frozen baseline `mode1` (`f125cd8d…`).

## Exact Technical Limits

- **Testnets Only:** Cardano Preprod and Midnight Preview only (`mainnet: false`).
- **No On-Chain Mithril / RISC Zero Verifier:** Compact 0.37.0 cannot verify a Mithril certificate or external SNARK proof inside a Midnight contract.
- **Indexer-Attested Cardano Checks:** Cardano Preprod verification relies on Mithril aggregator certificates and Koios indexer reads, not a trustless light client inside Midnight.
- **Not a Bridge:** Storing a continuity digest on Midnight does not spend or move ADA on Cardano.
- **Cryptographic Boundary:** Compact proof is an elliptic-curve zk-SNARK; signatures use classical Ed25519 plus Keccak-256 preimage; no on-chain ML-DSA (`mlDsaOnChain: false`, `endToEndPostQuantum: false`).
- **Mainnet Gate:** An independent third-party security audit is required before any mainnet deployment or production funds.
