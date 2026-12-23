# Lamport-Keccak keygen, 15 GiB host

Date: 23 December 2026. Compact 0.37.0. GitHub-hosted `ubuntu-latest`, MemTotal about 16,366,600 kB, SwapTotal about 19,922,936 kB.

This is a capacity measurement. It is not a committee. The ledger still checks classical Schnorr for `VerifierKeyInsert`. The Compact proof wrapper is still an elliptic-curve zk-SNARK. No proof was produced and no transaction was submitted.

The earlier rounds on a 4 GiB host with no swap are in [docs/wots-maint-rounds.json](wots-maint-rounds.json). Typecheck passed through 128 bits. Keygen finished at 8, 16, and 32 bits. 48 and 64 bits reached k=19 and were killed near 3.7 GiB with an empty prover file. 128 was not run. That wall is a sandbox limit, not a Midnight limit.

## Measured on the larger host

| Bits | Run | Wall | Peak RSS | Prover bytes | Result |
|---|---|---|---|---|---|
| 48 | [51402953467](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51402953467) | 364 s | 4,978,868 kB (~4.75 GiB) | 704,679,759 | pass |
| 64 | [51402959884](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51402959884) | 300 s | 4,979,244 kB (~4.75 GiB) | 704,690,868 | pass |
| 96 | [51403428439](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51403428439) | 1,174 s | 9,943,912 kB (~9.48 GiB) | 1,409,356,368 | pass |
| 128 | [51402977272](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51402977272) | 1,332 s | 9,944,272 kB (~9.48 GiB) | 1,409,379,031 | pass |

The earlier guess of 10–20 GiB for 128 bits was high. The measured peak is about 9.5 GiB. 48 and 64 bits, which died on the 4 GiB host, finish at about 4.75 GiB.

48 and 64 cluster at one prover size. 96 and 128 cluster at the next. The jump is the keygen parameter `k`, not a linear cost in message bits.

## What this does not show

- A node has not accepted a proof of this relation. Keygen is not chain enforcement.
- Below 128 message bits the relation is not a security level. A 32-bit or 48-bit pass is a capacity test only. Finding another action with the same 32-bit prefix is about 2^32 trials.
- The committee key is still Schnorr. A contract-level `approve` can gate a call inside the contract. It cannot authorize `VerifierKeyInsert`.
- The proof, if one is later produced, is still an elliptic-curve zk-SNARK. A forge of that proof satisfies the in-circuit Keccak checks without the Lamport secret.

A later `hash-approval-gate` test, with a real proof, a valid call, and the four refusals (wrong signature, tampered digest, key reuse, replay), is the next measurement. It stays a contract-level gate. It is not a post-quantum committee.

Numbers: [docs/lamport-keygen-15gib.json](lamport-keygen-15gib.json).
