# Status

Preview reviewer release. Maintenance locks pending. Negative probes pending. Not audited.

Tag: `preview-reviewer-2026-12-08`.

How to test: [docs/testing/README.md](docs/testing/README.md) and [TESTING.md](TESTING.md).

| Gate | Status |
|---|---|
| Preview reviewer release | This tag. `check-evidence` found 92, missing 0, other-contract 0, unlisted 0. |
| Maintenance locks | Readback is required. The client refuses a spend that is not an immutable lock or a governed lock unless `--accept-one-key` is set. The on-chain replacement has not been sent: the deploy keys are not in this environment, and the replacement is one-way. Mode 1, Mode 2, and both hybrid-4s contracts are still a one-key committee. Grade 2 `8d15ef41…` is an immutable lock. |
| Negative probes | Pending. hybrid-4s has no compiled-circuit refusal tests for a wrong `secret0`, a reused next key, or overflow. |
| hybrid-4 | Refused. `npm run hybrid4:deploy-gate` exits 2. |
| hybrid-5 | Draft. `contracts/qvitrn-hybrid-5.compact` compiles. Same account derivation as hybrid-4s, scheme word on the intent. Not deployed. |
| Audit | Not started. |
| Preprod | Not ready. |
| Institutional pilot | Not ready. Grade 2 is one proof, not dual control. |
| Mainnet | Not authorized and not performed. |

Check-in: Friday 12 December 2026. Read replies and log each point in [run-log.md](run-log.md). Fix only what a reviewer confirms.

Repo: https://github.com/BikramBiswas786/qvitrn-mode1
MIP: https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462 (open, not accepted)
