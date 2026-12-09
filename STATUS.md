# Status

Q-VITRN is the hybrid token and asset standard. The reference deployments are on Midnight Preview. A spend is a Keccak-256 preimage plus an Ed25519 signature in one Compact circuit. That is the standard. The proof is an elliptic-curve zk-SNARK, so a spend is not post-quantum end to end. Not a third-party audit.

Tag: `preview-reviewer-2026-12-08`.

How to test: [docs/testing/README.md](docs/testing/README.md) and [TESTING.md](TESTING.md).

| Gate | Status |
|---|---|
| Preview reviewer release | This tag. After the hybrid-5 and Grade 2s rows, `check-evidence` prints found 106, missing 0, other-contract 0, unlisted 0. |
| Maintenance locks | Readback is required. A one-key committee warns and the spend continues. A 2-of-2 or an unreadable authority is refused. Mode 1, Mode 2, and both hybrid-4s contracts are still 1-of-1. Grade 2 `8d15ef41…`, hybrid-5 `8b6b569d…`, and hybrid-6 `58cd0ce8…` are immutable locks. An empty committee cannot take a later verifier key. |
| Negative probes | Hybrid-5 local refusals are in evidence/negative.json (L3 circuit asserts, not chain results). A replay of the already-included transfer was a node rejection, Custom error 228 IntentTtlExpired, not a new inclusion. `scripts/hybrid4s-circuit.test.mjs` still refuses a wrong secret, a second register, a reused next key, and an issue past `Uint<64>`. |
| hybrid-4 | Refused. `npm run hybrid4:deploy-gate` exits 2. |
| hybrid-5 | Deployed. Address `8b6b569d…`. Immutable lock (committee length 0, counter 1). Scheme word on the intent. Register, issue 25, register-holder, transfer 1 (run 48142905520). nft-mint, nft-move, sft-mint, sft-move, data-set, data-move, and a seed-only recovery transfer are indexed (runs 48179492391 and 48184308524). `nft-move`, `sft-move`, and `data-move` do not reject the same account. A self `sft-move` can increase the lot. The circuit was not edited. |
| hybrid-6 | Deployed. Address `58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df`. Run 48310650017. Immutable lock before any issue (length 0, threshold 1, counter 1). Deploy hash `4cb4b47cd2455a25ab7aba68c01fc3070e3d6a0e06b68eaad0d36e59aa3f0774`. Lock hash `7dc13e70a98873b18dc225283f197071066ad3ea8b45df1aecefaab2ebfb4e61`. No register and no spend. The script lost the lock transaction id; the indexer identifier is in evidence/runs.json. |
| Grade 2s | Deployed `949d4b7abd0008f71413d4d95c240e061faa168c69a052a4419fd7d29b42e5b6`. Run 48184541626. Maintenance is still one Schnorr key (length 1, threshold 1, counter 0). Not an immutable lock. The deploy maintenance key was not saved in the public artifact, so this committee cannot be replaced. register, propose, and confirm have not been sent. A mint is two transactions; each circuit is still one proof. The job was cancelled after the address was printed because the process did not exit. The indexer has the deploy. Do not deploy another copy. |
| Audit | [docs/AUDIT.md](docs/AUDIT.md). Repo audit, not a third-party audit. |
| Preprod | Not ready. |
| Institutional pilot | Not ready. Grade 2 `8d15ef41…` is one proof, not dual control. Grade 2s `949d4b7a…` is deployed, one key, not usable for governance. register, propose, and confirm have not been sent. |
| Mainnet | Not authorized and not performed. |

Tag `preview-phase-2026-12-09` is the row above. Run 48249070197 is a later recovery on the same hybrid-5 contract. Run 48310650017 is the hybrid-6 deploy and lock. `check-evidence` on this tree prints found 109. Before that deploy the line was found 107.

The proof server and the fee-wallet seed are the GitHub Actions secrets on [tester-run.yml](.github/workflows/tester-run.yml): `QVITRN_WALLET_SEED`, `QVITRN_TESTER_JSON`, `QVITRN_PASSPHRASE`. They are not files in this checkout. The Mode 1 maintenance key is not that wallet seed. Midnight samples it at deploy. Replacing `f125cd8d…` needs that saved key.

What the circuit enforces and what it assumes: [docs/ENFORCES.md](docs/ENFORCES.md).

Repo: https://github.com/BikramBiswas786/qvitrn-mode1
MIP: https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462 (open, not accepted)

Persist probe (2026-12-09): evidence/persist-preview.json records two throwaway runs. Run 48274475064 deployed dd9823e0…, handed off to length 3 threshold 2, ran bump (tx 6b6d769a…), refused one key with node custom errors 244 and 136, and let two keys empty the committee. Verifier-key insert did not keep the counter (v7 header vs ledger-v9 1.0.2). Not in evidence/runs.json.
