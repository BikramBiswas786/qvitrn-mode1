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
| hybrid-6 | Deployed. Address `58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df`. Locked empty before issue (run 48310650017). Register and issue 25 are run 48319799409. A self `sft-move` is refused by the circuit (L3). Indexed `register` verifier key matches a local Compact 0.37.0 compile of this source. |
| Grade 2s | Deployed `949d4b7abd0008f71413d4d95c240e061faa168c69a052a4419fd7d29b42e5b6`. Run 48184541626. Maintenance is still one Schnorr key (length 1, threshold 1, counter 0). Not an immutable lock. The deploy maintenance key was not saved in the public artifact, so this committee cannot be replaced. register, propose, and confirm have not been sent. A mint is two transactions; each circuit is still one proof. The job was cancelled after the address was printed because the process did not exit. The indexer has the deploy. Do not deploy another copy. |
| Audit | [docs/AUDIT.md](docs/AUDIT.md). Repo audit, not a third-party audit. |
| Preprod | Indexed, not closed. The 16 December suite is on the indexer. The minter-name pin is in source for all 15 contracts (register/enroll refuse a stranger). The Ed25519 check on token-1 / nft-1 / sft-et-1 register is in source. Live copies of those three still predate the pin. 15 Preprod contracts have one maintenance key; the page previously said nine. Not mainnet. |
| Institutional pilot | Not ready. Grade 2 `8d15ef41…` is one proof, not dual control. Grade 2s `949d4b7a…` is deployed, one key, not usable for governance. register, propose, and confirm have not been sent. |
| Mainnet | Not authorized and not performed. |

Tag `preview-phase-2026-12-09` is the row above. Run 48249070197 is a later recovery on the same hybrid-5 contract. Run 48310650017 is the hybrid-6 deploy and lock. Run 48319799409 is register and issue 25. `check-evidence` on this tree prints found 111. Before register and issue the line was found 109.

The proof server and the fee-wallet seed are the GitHub Actions secrets on [tester-run.yml](.github/workflows/tester-run.yml): `QVITRN_WALLET_SEED`, `QVITRN_TESTER_JSON`, `QVITRN_PASSPHRASE`. They are not files in this checkout. The Mode 1 maintenance key is not that wallet seed. Midnight samples it at deploy. Replacing `f125cd8d…` needs that saved key.

What the circuit enforces and what it assumes: [docs/ENFORCES.md](docs/ENFORCES.md).

Repo: https://github.com/BikramBiswas786/qvitrn-mode1
MIP: https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462 (open, not accepted)

Persist probe (2026-12-09): evidence/persist-preview.json records two throwaway runs. Run 48274475064 deployed dd9823e0…, handed off to length 3 threshold 2, ran bump (tx 6b6d769a…), refused one key with node custom errors 244 and 136, and let two keys empty the committee. Verifier-key insert did not keep the counter (v7 header vs ledger-v9 1.0.2). Not in evidence/runs.json.
