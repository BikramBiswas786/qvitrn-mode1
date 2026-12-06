# Repository map

Checked 2026-12-07 (IST) with `gh` and a read-only Preview indexer query. No transaction was sent. Nothing here is mainnet. Upstream MIP pull request 462 was not edited.

## Roles

| Repo | Visibility | Role |
|---|---|---|
| [BikramBiswas786/qvitrn-mode1](https://github.com/BikramBiswas786/qvitrn-mode1) | public | Public review repo. Contracts, checker, custody library, desk, evidence. |
| [BikramBiswas786/qvitrn](https://github.com/BikramBiswas786/qvitrn) | private | Product desk (Hedera testnet). Not the Midnight review tree. Readable with this token. |
| [BikramBiswas786/qvitrn-prove-run](https://github.com/BikramBiswas786/qvitrn-prove-run) | private | Measurement and Preview runner. Workflows `preview-prove` and `compile-4s`. |
| [BikramBiswas786/midnight-improvement-proposals](https://github.com/BikramBiswas786/midnight-improvement-proposals) | public fork | MIP text on branch `qvitrn-hybrid-token`. Owner-submitted. Do not push it from a review-repo agent. |

`qvitrn-mode1` is the public review repo. A new profile lands as `contracts/qvitrn-hybrid-4.compact` on a branch of that repo, never by editing `contracts/qvitrn-hybrid-3.compact`. Prove-run is the measurement runner. MIP text is owner-submitted.

## Public review repo

`BikramBiswas786/qvitrn-mode1` is public. Default branch `main` is `8925c2d7aa3495f12d3e944191171c9488ffad7b` ("Add the versioned qvitrn-token-1 profile boundary.", 2026-12-06T21:45:00Z). That commit is the base of this map. `main` was not moved.

Contracts on `main` (historical Mode 1 is hybrid-3; do not change it):

| File | Bytes | Blob |
|---|---:|---|
| `contracts/qvitrn-hybrid-3.compact` | 9452 | `9031a009ec4ede9a0540be9411ac7c5ddb2a951a` |
| `contracts/qvitrn-rev-3.compact` | 9533 | `2f68779e6ccfc640d5bea5309564a3982f7e333d` |
| `contracts/qvitrn-grade2.compact` | 13935 | `a97be0fdf774ec61f558322d9a761eeebbb994d6` |

Each file starts with `pragma language_version 0.29.0`. `docs/qvitrn-token-1.md` is the versioned profile boundary (blob `a7f0baa605064acb7f9669d9c4e086ad75090aa4`). It says hybrid-4s keys were compiled and no transaction was submitted, and that mainnet is not ready.

`contracts/qvitrn-hybrid-4.compact` and `contracts/qvitrn-hybrid-4s.compact` are not on `main` (both GitHub contents calls returned 404).

Other top-level paths on `main`: `.github/workflows/tester-run.yml`, `checker/`, `desk/`, `docs/drafts/`, `evidence/runs.json`, `scripts/` (including `scripts/tester/`), `src/mode1/`, `EVIDENCE.md`, `README.md`, `SECURITY.md`, `SETUP.md`. Indexed Preview transaction hashes stay in `EVIDENCE.md`. This map does not copy them.

## Preview addresses

Read from `https://indexer.preview.midnight.network/api/v4/graphql` in this check. Query only. No submit.

| Profile | Address | Source on `main` | Maintenance authority |
|---|---|---|---|
| Mode 1 | `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` | `contracts/qvitrn-hybrid-3.compact` | one-key committee: length 1, threshold 1, counter 1, kind SCHNORR |
| Mode 2 | `7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2` | `contracts/qvitrn-rev-3.compact` | length 1, threshold 1, counter 1, kind SCHNORR |
| Grade 2 | `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a` | `contracts/qvitrn-grade2.compact` | committee length 0, threshold 1, counter 1 |

Mode 1 is the indexed hybrid-3 deployment. It is not being redeployed. Grade 2 is the authority-lock check: an empty committee cannot sign a verifier-key replacement. A committee of length 1 is still a key.

## Private product repo

`BikramBiswas786/qvitrn` is private and readable with this token. It is not a 404. Default branch `main` is `768296bbc4882eb0f9b9c9608424971d176fb908` ("Use the npm bin path for qvitrn-desk.", 2026-12-05T17:24:17Z). GitHub description: "Hedera testnet desk. ML-DSA-65 verified off the topic. SHA-384 commitment on HCS. Integer QVUSD."

It is a different product from the Midnight review repo. Do not copy it into `qvitrn-mode1`. Top-level paths seen: `contracts/`, `docs/`, `packages/` (including `packages/mode1` and `packages/falcon-wasm`), `src/`, `server/`, `native/`, `migrations/`, `public/`, `scripts/`, `tools/`. Its `contracts/` tree is Solidity plus other Compact files (`bind-hash`, `epoch-commit`, `member-allowlist`, `qv-data-nft`, `seal-allow`, `seal-allow-v2`, `seal-bind`). It does not hold the review copies of hybrid-3, rev-3, or grade2.

## Prove-run

`BikramBiswas786/qvitrn-prove-run` is private and readable. Default branch `main` is `021561beeb1cbe0b5aa7e2fbf0c3618a8383da69` ("Measure hybrid-4s proving keys without submitting a transaction.", 2026-12-06T20:09:59Z). The repository description says it contains a wallet seed and is temporary. This map does not copy files from it.

Workflows on `main`:

| Workflow | File | What it is |
|---|---|---|
| `preview-prove` | `.github/workflows/prove.yml` | `workflow_dispatch` Preview runner (profiles include hybrid, rev, holder, rev-holder, grade2, phone, desk). |
| `compile-4s` | `.github/workflows/compile-4s.yml` | `workflow_dispatch` compile of hybrid-4s with keys. Uploads `measure.json` as artifact `hybrid-4s-measure`. |

`qvitrn-hybrid-4s.compact` is on prove-run `main` (10405 bytes, blob `2b76e13fb7b48d11a6926a03534da0efed3bab5a`). The same blob is on the MIP fork branch below. Its header says hybrid-3 at `f125cd8d…` is unchanged, and that the key-bytes hybrid-4 file is superseded. Account id in that file is derived from `secret0`, not from Ed25519 bytes. `pragma language_version 0.29.0`.

## hybrid-4s key measurement

Run [47695907648](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47695907648) is workflow `compile-4s` on prove-run `main` at `021561beeb1cbe0b5aa7e2fbf0c3618a8383da69`. Event `workflow_dispatch`. Conclusion `success`. Created 2026-12-06T20:10:04Z. Job `compile` (`146228713841`) succeeded. This is key generation, not a proof. The log's `submitted` field is `false`. The commit message says the script does not start the proof server and does not broadcast. No transaction.

| Field | Value |
|---|---|
| Profile | `qvitrn-hybrid-4s` |
| Compiler | `0.37.0` (`0.37.0 (60d8bf030 2026-12-01)`) |
| Elapsed | 229.61s (`ELAPSED_SEC 229.61`; started 2026-12-06T20:13:08Z, finished 2026-12-06T20:16:58Z) |
| MemTotal | 8122092 kB |
| `register.prover` | 276840920 bytes, sha256 `21c264ff22edde9a66626a939f37406d70da5ce47b13c046d32183e691e67a45` |
| `spend.prover` | 553678182 bytes, sha256 `1359c3e72294215a53923e0a81a73bd5f1a9a424978476970354f7cd3ce486e3` |
| `register.verifier` | 3225 bytes, sha256 `a79b6e9c253e2e30164e2ff9ab8f11b879e77fd819e7b7b459a491f8a29b1600` |
| `spend.verifier` | 3225 bytes, sha256 `44b675869c5caedbe6db39a00955701c173ee7d921e0b8a5b1382e99fb5b932f` |

Artifact `hybrid-4s-measure` (id `16006833530`) is `measure.json` only, 656 bytes. The prover keys were not uploaded.

## MIP fork and upstream PR

`BikramBiswas786/midnight-improvement-proposals` is a public fork of `midnightntwrk/midnight-improvement-proposals`. Branch `qvitrn-hybrid-token` is readable at `2ae3276222d7f4b888ffbde7f7e196e75d5b4630` ("Record that Preview proofs run on the GitHub runner, not the sandbox.", 2026-12-06T20:10:11Z).

That same oid is the head of upstream pull request [midnightntwrk/midnight-improvement-proposals#462](https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462). State OPEN. Title: "Q-VITRN: Post-Quantum Hybrid Token and Asset Standard on Midnight Preview (Keccak-256 hash ratchet + Ed25519)". Head repository `BikramBiswas786/midnight-improvement-proposals`, branch `qvitrn-hybrid-token`, base `main`. This agent did not edit the pull request, the fork branch, or any file on it.

Proposal text on that branch:

- `mips/mip-xxxx-post-quantum-hybrid-token.md`
- `mips/mip-xxxx-post-quantum-hybrid-token/` (status, vectors, grade2 notes, and Compact sources)

Compact sources in that directory include `qvitrn-hybrid-3.compact`, `qvitrn-rev-3.compact`, `qvitrn-grade2.compact`, `qvitrn-hybrid-4.compact` (11032 bytes; header says not compiled and not deployed), and `qvitrn-hybrid-4s.compact` (same blob as prove-run). Also present: `mps/mps-0050-post-quantum-confidentiality-zswap.md` and `mps/mps-0051-post-quantum-spending-authorization.md`.

## Sync rule

1. Public review changes land in `qvitrn-mode1`. Historical Mode 1 stays `contracts/qvitrn-hybrid-3.compact` on `main`. Do not edit it in place.
2. The new profile lands as `contracts/qvitrn-hybrid-4.compact` on a branch. It is not on `main` today.
3. Key sizes are measured on `qvitrn-prove-run` (`compile-4s`). The 2026-12-06 hybrid-4s run generated keys only.
4. MIP wording stays on the fork branch `qvitrn-hybrid-token`, which is what PR 462 tracks. The owner submits that text. Review-repo agents do not push it.

## Adjacent repositories

`gh repo list` also shows these Q-VITRN names. They are not the Midnight review repo, the product desk, the runner, or the MIP fork: `qvitrn-action-guard-demo` (public), `qvitrn-ag-public-workflow`, `qvitrn-ag-public-code`, `qvitrn-ag-private-workflow`, `qvitrn-ag-private-code`, `qvitrn-action-guard-test-20261114`.

## This check

Read `gh` repo metadata, `main` trees, workflow files, run 47695907648 logs, and the Preview indexer. Did not deploy, prove, broadcast, or sign a commit with a key. Did not edit hybrid-3, prove-run, the private product repo, or MIP PR 462.
