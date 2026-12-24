# Lamport-Keccak keygen, larger host

Date: 23 December 2026. Compact 0.37.0. GitHub-hosted `ubuntu-latest`. MemTotal about 16,366,600 kB (about 15.6 GiB). SwapTotal about 19,922,936 kB. Peak RSS on every run was below that RAM figure, so these four finishes did not need the swap to complete. The workflow still added swap.

This is a capacity measurement. It is not a committee. The ledger still checks classical Schnorr for `VerifierKeyInsert`. The Compact proof wrapper is still an elliptic-curve zk-SNARK. No proof was produced and no transaction was submitted. Each width was run once. All four used the same relation source and the same commit, `dcca868`.

The earlier rounds were killed at about 3.7 GiB on a 4 GiB test machine with no swap. That is a limit of that machine, not a measured Midnight limit. Those rounds are in [docs/wots-maint-rounds.json](wots-maint-rounds.json). Typecheck passed through 128 bits on that machine. Keygen finished at 8, 16, and 32 bits. 48 and 64 bits reached k=19 and were killed with an empty prover file.

## Measured on the larger host

| Bits | Run | Wall | Peak RSS | Prover bytes | k | Result |
|---|---|---|---|---|---|---|
| 48 | [51402953467](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51402953467) | 364 s | 4,978,868 kB (~4.75 GiB) | 704,679,759 | 19 | pass |
| 64 | [51402959884](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51402959884) | 300 s | 4,979,244 kB (~4.75 GiB) | 704,690,868 | 19 | pass |
| 96 | [51403428439](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51403428439) | 1,174 s | 9,943,912 kB (~9.48 GiB) | 1,409,356,368 | 20, inferred | pass |
| 128 | [51402977272](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51402977272) | 1,332 s | 9,944,272 kB (~9.48 GiB) | 1,409,379,031 | 20, inferred | pass |

k=19 for 48 and 64 bits is the value the local compiler recorded for those widths before they were killed. The saved runner logs do not print k. k=20 for 96 and 128 is inferred from the prover-size step (about 705 MB, then about 1.31 GiB), not read from compiler output.

64 bits finished in 300 s and 48 bits in 364 s. Wall time is not exact. One run per width is not a timing study.

A prover key of about 1.31 GiB for one one-time check is heavy for a wallet or a prover.

## What this does not show

- A node has not accepted a proof of this relation. Keygen is not chain enforcement.
- Below 128 message bits the relation is not a security level. A 32-bit or 48-bit pass is a capacity test only. Finding another action with the same 32-bit prefix is about 2^32 trials.
- 128 message bits is about 128-bit classical second-preimage security and about 64-bit quantum second-preimage security. A 256-bit digest, about 256 Keccak checks, is what that note named for 128-bit quantum second-preimage security. Keygen of that width is now measured below. It is still not a proof and not a spend.
- The committee key is still Schnorr. A contract-level `approve` can gate a call inside the contract. It cannot authorize `VerifierKeyInsert`.
- The proof, if one is later produced, is still an elliptic-curve zk-SNARK. A forge of that proof satisfies the in-circuit Keccak checks without the Lamport secret.
- It stays out of the main claim. It is not the committee. Committee keys remain classical Schnorr. It is not a spend and not a replacement for the Schnorr maintenance key.

A 256-bit action needs 256 Lamport hashes, or 67 Winternitz chains at w=16 (64 message nibbles plus 3 checksum nibbles). That chain count is the figure in docs/MIP-462-PQ-SOUNDNESS.md. Both are past the k=19 wall on the 4 GiB test machine.

A later `hash-approval-gate` test, with a real proof, a valid call, and the four refusals (wrong signature, tampered digest, key reuse, replay), is the next measurement. It stays a contract-level gate. Committee keys remain classical Schnorr.

## 24 December 2026 recompile of the 64-bit gate

Run [51553400754](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51553400754). Compact 0.37.0. Same source `contracts/qvitrn-hash-approval-gate-64.compact`. Compile exit 0. Wall 4:58.25. Peak RSS 4,979,172 kB. Prover 704,690,870 bytes. The log does not print k. Swap was not required to finish (`Swaps: 0` in `/usr/bin/time`). Deploy, approve, and the refusals did not run: the repository fee secret was missing. This row is a capacity measurement. It is not a committee and not a spend.

## 256-bit keygen

Run [51553406737](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51553406737). Compact 0.37.0. Keygen only. Exit 0. Wall 42:32.80. `/usr/bin/time` maximum resident set 15,483,924 kB. The in-job sampler peak was 15,445,688 kB. Prover 2,818,756,165 bytes. Host MemTotal 16,365,584 kB. SwapTotal 19,922,936 kB. `Swaps: 0`, so this finish fit in RAM. The log does not print k. k=21 is inferred from the prover-size step (about 1.31 GiB at the inferred k=20 width, then about 2.63 GiB), not read from compiler output. One run. Not a timing study. Not a committee. Not a spend.

Numbers: [docs/lamport-keygen-15gib.json](lamport-keygen-15gib.json).
