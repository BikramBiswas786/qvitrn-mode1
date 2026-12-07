# Release candidate manifest — agent/rc-2026-12-07

Commit: a5974d3 (after independent checker)

## Branches merged into 267293c (base of this RC)

- agent/21-profile
- agent/05-asset-id
- agent/09-arithmetic
- agent/14-deploy-retry
- agent/03-hybrid-4
- agent/11-seed-chain
- agent/19-supply-chain
- plus repo-map and Preprod package (4637c1c)
- L1 committee / evidence schema / institutional notes (267293c)
- independent second implementation (a5974d3)

## Validation matrix (this environment, 7 December 2026)

- npm test: 39 passed, 0 failed
- npm run keyof: matches published vector c734ab74…
- npm run read-preview: Mode 1 / Mode 2 / Grade 2 empty committee confirmed
- npm run check-evidence: found 80, missing 0, other-contract 0, unlisted 0
- npm audit --omit=dev: 0 vulnerabilities
- npm run compile:mode1 / compile:grade2 (--skip-zk): succeed
- independent/keyof_check.py (pysha3 Keccak-256): PASS on vectors-hybrid3.json worked example + Option S structural

## hybrid-4s key measurement (GitHub Actions, not this machine)

Run 47695907648, Compact 0.37.0
- register.prover: 276,840,920 bytes, SHA-256 21c264ff22edde9a66626a939f37406d70da5ce47b13c046d32183e691e67a45
- spend.prover: 553,678,182 bytes, SHA-256 1359c3e72294215a53923e0a81a73bd5f1a9a424978476970354f7cd3ce486e3
- register.verifier: 3,225 bytes, SHA-256 a79b6e9c253e2e30164e2ff9ab8f11b879e77fd819e7b7b459a491f8a29b1600
- spend.verifier: 3,225 bytes, SHA-256 44b675869c5caedbe6db39a00955701c173ee7d921e0b8a5b1382e99fb5b932f
Elapsed keygen 229.61 s. No transaction. Not a proved spend.

## Launch gates

- Preview reviewer release: READY with limitations
- Institutional pilot: NOT READY (requires external audit + hardened multi-party custody)
- Mainnet: NOT READY (requires accepted MIP, mainnet deploy, external audit, operational controls)

Limitations that require external inputs:
- Full L3 circuit prove + resource measurements for hybrid-4s (needs 16 GB+ runner with the keys)
- Live Preprod end-to-end (needs Blockfrost project token + authorized disposable wallet)
- Signed commits (needs signing key loaded)
- Independent audit and MIP acceptance (external parties)

## Recount, 7 December 2026, commit after 23030c1

`npm test` is one command. Result: 116 passed, 0 failed.
Earlier figures 39, 66, and 32/13 were subsets (the old two-step script, and separate model files). They are not the candidate count.

`npm run test:independent` (pysha3): PASS on checker/vectors-hybrid3.json and independent/vectors-option-s.json.

hybrid-4s guard tests in scripts/hybrid4-guards.test.mjs fail if the account-id assert, the reused-key assert, or the overflow assert is deleted from the source. They are source checks, not a circuit execution.

## Preprod live probe, 7 December 2026

No Preview evidence was relabeled.

| Endpoint | Result |
|---|---|
| Retired indexer https://indexer.preprod.midnight.network/api/v4/graphql | HTTP 410, decommissioned 2026-10-09 |
| Blockfrost https://midnight-preprod.blockfrost.io/api/v0 | HTTP 403 without a project id |
| Faucet https://midnight-tmnight-preprod.nethermind.dev/ | HTTP 200 |

No Preprod transaction was sent. A project id is still required before a read or a walkthrough. Preview wallets were not reused on Preprod.

## Key generation dispatched again

GitHub Actions run 47751804222, workflow compile-4s, started 7 December 2026. Key generation only. Not a proved spend. Hashes are recorded when the run finishes. The previous measurement remains run 47695907648.

## Signing

No secret signing key is on this machine. `gpg --list-secret-keys` is empty. The GitHub token cannot list user GPG keys (HTTP 403). Commits on this branch are unsigned. A new key was not created.

## hybrid-4s key generation reproduced

Run [47751804222](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47751804222). Conclusion success. Compiler 0.37.0 (60d8bf030 2026-12-01). Elapsed 237.85 s. Runner MemTotal 8,121,080 KB, SwapTotal 13,631,480 KB. `submitted` is false. No transaction.

| Key | Bytes | SHA-256 |
|---|---|---|
| register.prover | 276,840,920 | `21c264ff22edde9a66626a939f37406d70da5ce47b13c046d32183e691e67a45` |
| spend.prover | 553,678,182 | `1359c3e72294215a53923e0a81a73bd5f1a9a424978476970354f7cd3ce486e3` |
| register.verifier | 3,225 | `a79b6e9c253e2e30164e2ff9ab8f11b879e77fd819e7b7b459a491f8a29b1600` |
| spend.verifier | 3,225 | `44b675869c5caedbe6db39a00955701c173ee7d921e0b8a5b1382e99fb5b932f` |

These SHA-256 values match run 47695907648. This run is key generation only. It is not a proved spend. The Mode 1 proved spend remains run 47535183818 (secret stored before the proof; runner MemTotal 8,122,092 KB plus 10 GiB swap; job 18m8s). Peak prover RSS was not printed by that job.
