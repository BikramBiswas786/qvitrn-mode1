# Status

Preview reviewer release. Circuit probes pass. hybrid-5 compiles, not deployed. Not a third-party audit.

Tag: `preview-reviewer-2026-12-08`.

How to test: [docs/testing/README.md](docs/testing/README.md) and [TESTING.md](TESTING.md).

| Gate | Status |
|---|---|
| Preview reviewer release | This tag. `check-evidence` found 92, missing 0, other-contract 0, unlisted 0. |
| Maintenance locks | Readback is required. A one-key committee warns and the spend continues, because that is the only authority Midnight installs today. A 2-of-2 or an unreadable authority is refused. The committees on Mode 1, Mode 2, and both hybrid-4s contracts have not been replaced: the deploy keys are not in this environment, and emptying a committee removes the verifier-key upgrade. Grade 2 `8d15ef41…` is an immutable lock. |
| Negative probes | `scripts/hybrid4s-circuit.test.mjs` runs the compiled circuit. A wrong secret is refused, a second register is refused, a reused next key is refused, and an issue past `Uint<64>` is refused. |
| hybrid-4 | Refused. `npm run hybrid4:deploy-gate` exits 2. |
| hybrid-5 | Compiles. Same account id as hybrid-4s. Scheme word on the intent. Not deployed. There is no proof server and no deploy key in this environment. |
| Audit | [docs/AUDIT.md](docs/AUDIT.md). Repo audit, not a third-party audit. |
| Preprod | Not ready. |
| Institutional pilot | Not ready. Grade 2 is one proof, not dual control. |
| Mainnet | Not authorized and not performed. |

The proof server and the fee-wallet seed are the GitHub Actions secrets on [tester-run.yml](.github/workflows/tester-run.yml): `QVITRN_WALLET_SEED`, `QVITRN_TESTER_JSON`, `QVITRN_PASSPHRASE`. They are not files in this checkout. The Mode 1 maintenance key is not that wallet seed. Midnight samples it at deploy. Replacing `f125cd8d…` needs that saved key.

What the circuit enforces and what it assumes: [docs/ENFORCES.md](docs/ENFORCES.md).

Repo: https://github.com/BikramBiswas786/qvitrn-mode1
MIP: https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462 (open, not accepted)
