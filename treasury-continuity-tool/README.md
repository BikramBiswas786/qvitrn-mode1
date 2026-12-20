# Q-VITRN Treasury Continuity Tool

Standalone, zero-dependency treasury continuity rehearsal and live verifier for foundation CTOs and security engineers evaluating governed crypto-agile custody on Midnight Preview and Preprod (`hybrid-7` dual-gate verifier rotation, dead-operator continuity, and Shamir 2-of-3 custody split/recovery).

Runs on **Node.js >= 22** with built-in modules only (no `npm install`, no wallet secrets, and zero chain writes).

## 5-Minute Quickstart

```bash
cd treasury-continuity-tool

# 1. Run unit and tamper-rejection tests
npm test

# 2. Run deterministic zero-network treasury continuity rehearsal
npm run rehearse

# 3. Run read-only live verification against Midnight Preview & Preprod indexers
npm run verify-live

# 4. Verify SHA-256 manifests of exported JSON bundles and Markdown reports offline
npm run verify-bundle
```

Generated bundles and Markdown reports are written to `treasury-continuity-tool/output/` (gitignored).

## What This Tool Verifies

- **Ephemeral Shamir 2-of-3 Custody Split & Recovery:** Generates disposable deterministic test keys in memory only (never touches real secret stores or writes private keys to disk), proves 1-of-3 share recovery fails, and proves all 2-of-3 pairs (`1+2`, `1+3`, `2+3`) recover the identical commitment.
- **Dead-Operator Continuity Digest Binding:** Simulates primary operator unavailability, computes dual-domain continuity digests (`blake2b-256` for Cardano, `keccak-256` for Midnight), and verifies 2-of-3 successor Ed25519 quorum signatures.
- **Governed `hybrid-7` Verifier-Key Rotation & Rollback Cross-Check:** Verifies all 9 recorded steps in `evidence/preprod-hybrid7.json` (`run: 49395278106`), including `one-key-refused`, `replace`, unchanged `appHash` across rotation (`verify-after`), `rollback` state preservation, `authority-rotation` (`2-of-3`, counter `4`), and cross-check against `evidence/preprod-suite.json`.
- **Live Read-Only Indexer Verification:** Queries Midnight Preprod and Preview indexers for `hybrid-7` Preprod (`4118b4ae…`), `hybrid-7` Preview (`0e088405…`), Mode 1 (`f125cd8d…`), and Grade 2 empty-committee contrast (`8d15ef41…`).
- **Offline Tamper Detection:** `npm run verify-bundle` validates the canonical JSON manifest SHA-256 and companion Markdown report SHA-256, failing non-zero on a 1-byte modification.

## Exact Technical Limits

- **Testnets Only:** Midnight Preview and Preprod testnets only (`mainnet: false`).
- **Cryptographic Boundary:** Compact proof is an elliptic-curve zk-SNARK; maintenance authority and registration use classical Ed25519; spend paths use Keccak-256 preimage; no on-chain ML-DSA (`mlDsaOnChain: false`, `endToEndPostQuantum: false`).
- **Mainnet Gate:** An independent third-party security audit is required before any mainnet deployment or production treasury funds.
