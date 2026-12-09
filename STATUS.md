# Status

Q-VITRN is the hybrid token and asset standard. The reference deployments are on Midnight Preview. A spend is a Keccak-256 preimage plus an Ed25519 signature in one Compact circuit. That is the standard. The proof is an elliptic-curve zk-SNARK, so a spend is not post-quantum end to end. Not a third-party audit.

Tag: `preview-reviewer-2026-12-08`.

How to test: [docs/testing/README.md](docs/testing/README.md) and [TESTING.md](TESTING.md).

| Gate | Status |
|---|---|
| Preview reviewer release | This tag. After the hybrid-5 register, issue, register-holder, and transfer rows, `check-evidence` prints found 98, missing 0, other-contract 0, unlisted 0. |
| Maintenance locks | Readback is required. A one-key committee warns and the spend continues. A 2-of-2 or an unreadable authority is refused. Mode 1, Mode 2, and both hybrid-4s contracts are still 1-of-1. Grade 2 `8d15ef41…` and hybrid-5 `8b6b569d…` are immutable locks. An empty committee cannot take a later verifier key. |
| Negative probes | `scripts/hybrid4s-circuit.test.mjs` runs the compiled circuit. A wrong secret is refused, a second register is refused, a reused next key is refused, and an issue past `Uint<64>` is refused. |
| hybrid-4 | Refused. `npm run hybrid4:deploy-gate` exits 2. |
| hybrid-5 | Deployed. Address `8b6b569d…`. Immutable lock (committee length 0, counter 1). Scheme word on the intent. Register, issue 25, register-holder, transfer 1 (run 48142905520). nft-mint, nft-move, sft-mint, sft-move, data-set, data-move, and a seed-only recovery transfer are indexed (runs 48179492391 and 48184308524). Each of those is one spend circuit, not a separate export. Indexer hashes for those four calls are in evidence/maintenance.json. |
| Grade 2s | Not deployed. No address. Run 48143233340 failed before any transaction: IncompleteDeployContractPrivateStateConfig (`initialPrivateState` set while `privateStateId` was undefined). After the `privateStateId` fix (prove-run `5f15ed7`), run 48172203709 failed before any transaction: `TypeError: impl.getCoinPublicKey is not a function` while building the ledger-9 wallet provider. A mint in the Grade 2s source is two transactions (propose, then confirm). Each circuit is still one proof. That is not a single dual-control proof, and it is not an on-chain 2-of-2 maintenance committee. The indexer has no Grade 2s contract from these runs. |
| Audit | [docs/AUDIT.md](docs/AUDIT.md). Repo audit, not a third-party audit. |
| Preprod | Not ready. |
| Institutional pilot | Not ready. Grade 2 is one proof, not dual control. Grade 2s did not deploy. |
| Mainnet | Not authorized and not performed. |

The proof server and the fee-wallet seed are the GitHub Actions secrets on [tester-run.yml](.github/workflows/tester-run.yml): `QVITRN_WALLET_SEED`, `QVITRN_TESTER_JSON`, `QVITRN_PASSPHRASE`. They are not files in this checkout. The Mode 1 maintenance key is not that wallet seed. Midnight samples it at deploy. Replacing `f125cd8d…` needs that saved key.

What the circuit enforces and what it assumes: [docs/ENFORCES.md](docs/ENFORCES.md).

Repo: https://github.com/BikramBiswas786/qvitrn-mode1
MIP: https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462 (open, not accepted)
