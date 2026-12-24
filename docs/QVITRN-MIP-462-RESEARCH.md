# Q-VITRN: a chain-enforced hash account, a working hatch, and the cost of a hash check inside a zero-knowledge circuit

**Author:** Bikram Biswas
**Date:** 24 December 2026
**Network:** Midnight Preview (live indexer re-read the same evening). Preprod records are earlier and cited where used.
**Proposal:** [MIP #462](https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462), open, not yet accepted
**Code and evidence:** [BikramBiswas786/qvitrn-mode1](https://github.com/BikramBiswas786/qvitrn-mode1)
**Compact:** 0.37.0

This note is written so a Midnight editor, a Compact engineer, or an outside reviewer can re-read the chain, rerun the measurements, and decide what to do next. It is also the text to paste over the pull-request description.

---

## Abstract

Q-VITRN is a hybrid asset and token standard whose account name is a Keccak-256 commitment. The chain checks the preimage on spend. A quantum computer that runs Shor's algorithm does not invert that hash. The spend also checks an Ed25519 signature, which is the signature Compact can check today. The same contract is born under a 2-of-3 maintenance committee, so a later verifier can be installed without reissuing holders.

That combination is no longer a design sketch. On Midnight Preview it has been deployed, handed to a 2-of-3, issued, transferred, minted as an NFT and as a semi-fungible lot, and refused when the secret, the replay, or the old circuit was wrong. A separate hash-based approval gate has been compiled from 48 bits through 256 bits and exercised on chain at 32 bits and at 64 bits, including the refusals a reviewer would ask for.

The post-quantum part is the hash the ledger checks. The hatch is how that standard survives the day Midnight replaces today's proof system and today's maintenance signature.

## The two breakthroughs

### 10 December 2026 — the hatch moves, the balances stay

On a live 2-of-3 contract, `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`, the maintenance committee replaced the verifier keys. The application hash stayed `7b127b61390e6006f2980588f2af04678172b04c473967f894d988b634eae114`. Balances stayed. Rollback worked. A one-key committee and an empty committee were refused. Runs [48614647270](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/48614647270) and 48718620320. The Step 1 record is run 48933665960, contract `0e08840588ea01fd61bbefbdcf12ecbf36d99f2a793808f588cde05f93af2659`.

That was the proof that a governed contract can change its checker without stranding holders. Hybrid-7 was not edited again on 24 December.

### 24 December 2026 — the old checker is refused, the hash gate is on chain, and the asset envelope is issued under the hatch

Three independent results, each on a fresh contract, each re-read on the public indexer this evening.

1. **The node refused the saved old circuit.** Contract `f29d194b6301264766f25e8279900ea9570406e1fcbf902a6aa21c38c965251b`. Deploy block 681177, tx `00c9e2417c731b4244249cb0c447e05f316f59e536b1d68fb26c15ace09e587430`. Ed25519 pay of 5 at block 681214 (balance 0 to 5). The same Schnorr 2-of-3 inserted the Keccak pay verifier at block 681240, tx `00d8d991892de164ff855f756b31cd8bfdcff4be04269887d09489965a81a3ee46`. Verifier digest moved from `3aae2f55…` to `51daf293…`. Balance stayed 5. The already-proved old-circuit pay was then refused by the node: `Invalid Transaction: Custom error: 115`. A live re-read shows three Schnorr seats, threshold 2, counter 2. Run [51592364150](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51592364150). This is not an edit of hybrid-7 `96da9258…`.

2. **A 64-bit hash approval gate is indexed, and it refuses.** Contract `d8d2ab53eeca28a57d033e6b69a933e4e46e8135521018eec6e64a4a687650e1`. Deploy block 680947, tx `00eae498ddcd4cdb66f4e977e1c991500be7de6236192ec058b1b97485c15a9768`. Approve block 681008, tx `007dd4e0645a9d4eebcc7cea612797b540985f1d5f4a9f0b36d2b5567e020a0dce`. Wrong signature, a tampered bit, a late bit, and key reuse were refused by the circuit before a proof existed. Replay of the approve was refused by the node as custom error 244. Prover key 704,690,870 bytes. Run [51588033274](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51588033274). The 32-bit gate `039fc60d…` (deploy 671460, approve 671830) is the earlier, smaller sibling. Slot 17 fails `bit17` and slot 31 fails `bit31` on that one.

3. **Token, NFT, semi-fungible, and data calls issued under a 2-of-3 that was set first.** Contract `08bd95c49056b9139f78ef873954e3d40571270f49547ab36dcdbdd6962f701e`. Deploy block 682694, tx `000907f5571e27ff13384ff4527d17506ae49d4995f6f0c20e93c7fbf11a9f6806`. Handoff tx `000d3557f89f8071cea86d171bf1c21a6109be0559ef6f104a6131f36d554d6ce7`. A live re-read shows three Schnorr seats, threshold 2, counter 1.

| Call | Block | Transaction |
|---|---|---|
| register-minter | 682767 | `00937e2a30fc2fcdd34849a1c7c239a2b2ce7551dc741e036eccce7bd0c85937d2` |
| issue of 25 | 682844 | `00c8e1ab5fb24019e3d39bbca59ef0c148698a7e64fe7c06d3b2cbf2136a9cc3a2` |
| nft-mint | 682924 | `0013f5aa272cfbca008fbe889c5efaef6bc14df182d10a1de63a67fcf5feb620c3` |
| sft-mint | 683023 | `00299713e01d5950c5ce79c0b2d201c46d03c495a2233946f36d564de2ee86f5cc` |
| data-set | 683114 | `0084f0759078acde33dfc2976cc939df93107a9d8fab35e8b3f4e7bf5b4c28e853` |

Run [51617196388](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51617196388). Record [ebaed95](https://github.com/BikramBiswas786/qvitrn-mode1/commit/ebaed95936973b590ee2d808d58251538ae3132a). This address is not historical hybrid-9 `9b7d97f6…`, and it is not token-1, nft-1, sft-et-1, or fungible-1.

## What the standard actually enforces

A spend on the current profile opens the current Keccak-256 commitment, checks an Ed25519 signature over the intent, and stores a different next commitment. A signature that has already been seen is not a key that can be replayed. The account name therefore rotates. The hash is the part that survives a cryptographically relevant quantum computer. The signature is the part Compact 0.37.0 can check today, so the standard runs on the chain that exists.

Maintenance is a separate question from the spend. `VerifierKeyInsert` on today's ledger is authorized by a classical Schnorr committee. Q-VITRN does not pretend otherwise. It sets a 2-of-3 before the first issue, so two of three seats can later install the verifier Midnight ships when the proof system and the maintenance signature move. Holders are not reissued. Balances are not burned. That is the migration help.

hybrid-9 `9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e` is the earlier profile that already did this on 22 December: deploy block 654042, 2-of-3 at block 654071 before any issue, then register, issue of 25, transfer of 10 with the commitment rotated, and nft-mint. A wrong secret was refused by the circuit before a proof existed. A replay was refused as 244. An expired intent was refused as 228. State did not move.

## What 128 bits already measured, and what it is for

An earlier note said 128 bits was "not measured" and guessed 10–20 GiB. That note is out of date. Key generation finished.

| Bits | Run | Wall | Peak RSS | Prover bytes | Result |
|---|---|---|---|---|---|
| 48 | [51402953467](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51402953467) | 364 s | 4.75 GiB | 704,679,759 | keygen pass |
| 64 | [51402959884](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51402959884) | 300 s | 4.75 GiB | 704,690,868 | keygen pass |
| 96 | [51403428439](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51403428439) | 1,174 s | 9.48 GiB | 1,409,356,368 | keygen pass |
| 128 | [51402977272](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51402977272) | 1,332 s | 9.48 GiB | 1,409,379,031 | keygen pass |
| 256 | [51553406737](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51553406737) | 42 min 33 s | 14.76 GiB | 2,818,756,165 | keygen pass, no swap used |

The compiler log does not print the internal parameter `k`. The step from about 705 MB to about 1.31 GB to about 2.63 GB is consistent with k moving 19, then 20, then 21. That is an inference from size, not a printed compiler field. One run per width. Not a timing study.

What this measurement is worth:

1. **The estimate is now a number.** A hash-based one-time check inside Compact costs about 1.31 GiB of prover key and about 9.5 GiB of RAM at 128 bits, and about 2.63 GiB of prover key and 14.8 GiB of RAM at 256 bits, on a stock GitHub runner, with no swap. Midnight developers and post-quantum reviewers can use that cost directly.

2. **The contract-level control is not an idea.** The 32-bit and 64-bit gates are on Preview. They accept a correct one-time approval and refuse a wrong signature, a tamper, reuse, and a replay. A later immutable contract that offers a `migrate` circuit gated by hash-based approval has a working building block. Today's width on chain is 64 bits. The 128-bit and 256-bit rows are key generation, not yet a submitted proof.

3. **The report to the Compact team is short.** A hash-based approval gate works on the node at 64 bits. Key generation works through 256 bits and fits a 16 GiB runner. The ledger's own `VerifierKeyInsert` is still Schnorr. Those two sentences are the ask: when Compact can check a post-quantum maintenance signature, this standard already has the place to put it.

4. **The test procedure carries over.** Deploy, approve, four negative tests, evidence JSON, indexer re-read. The same script is what a reviewer runs again when Midnight ships the real post-quantum maintenance key. The verifier-swap rehearsal is the same kind of carry-over: the procedure, not a claim that the committee key has already changed.

64 bits on chain is a capacity and refusal test. 128 message bits is the width that matches classical second-preimage strength for this relation; quantum second-preimage strength at that width is about half. The 256-bit keygen is the width named for 128-bit quantum second-preimage strength. Neither 128 nor 256 has a submitted proof yet. The 64-bit proof does.

## How to verify, without trusting this note

Indexer: `https://indexer.preview.midnight.network/api/v4/graphql`

```
query($a: HexEncoded!) {
  contract(address: $a) {
    address
    maintenanceAuthority { threshold counter committee { kind } }
  }
}
```

Checked on 24 December 2026, after the runs:

| Address | What the indexer returned |
|---|---|
| `08bd95c4…` | threshold 2, counter 1, three `SCHNORR` seats |
| `f29d194b…` | threshold 2, counter 2, three `SCHNORR` seats |
| `d8d2ab53…` | contract present |

Then look up each transaction hash in the table above. A reviewer does not need a seed, a wallet, or this repository's private files. The public indexer is the signature check.

Local checks, for someone who wants to rebuild rather than re-read:

1. Clone [qvitrn-mode1](https://github.com/BikramBiswas786/qvitrn-mode1) at `ebaed95` or later `main`.
2. Read `evidence/hybrid9-envelopes.json`, `evidence/old-circuit-node-refusal.json`, `evidence/hash-approval-gate-64.json`, and `docs/lamport-keygen-15gib.md`. Every chain field in those files is either an indexed hash or an explicit unknown. Do not treat a missing field as a pass.
3. Recompile with Compact 0.37.0 if you want the prover sizes again. The workflows are `.github/workflows/lamport-keygen.yml` (keygen only, no wallet) and `.github/workflows/hash-approval-gate-64.yml` (64-bit deploy, approve, refusals).
4. A new on-chain run needs a dedicated Preview fee wallet in the repository secret `QVITRN_WALLET_SEED`. Test tokens only. Never a main wallet.

## What a builder does if MIP #462 is accepted

Acceptance makes this a numbered standard. It does not rewrite contracts that are already deployed, and it does not change Midnight's proof system by itself.

A builder who wants the behavior:

1. Take the rotating profile (hybrid-9), not the earlier fixed-preimage profiles. token-1, nft-1, sft-et-1, and fungible-1 stay as historical rows: they open one fixed preimage. hybrid-6 rotates and then cannot be re-keyed, because its committee is empty.
2. Deploy, then hand maintenance to a 2-of-3 before the first issue.
3. Spend by opening the current Keccak commitment and an Ed25519 signature, and store the next commitment.
4. Keep the hatch. When Midnight ships the next prover and Compact can check a post-quantum maintenance signature, two of three seats insert that verifier. Holders stay.

Rotation is already live on more than one profile: hybrid-3, hybrid-6, Hybrid-7, Grade 2, nft-auth-1 attach and detach, hybrid-8, hybrid-9, and hash-only hybrid-10. hybrid-9 is the one that sets the committee before issuance and keeps both checks. Any pull-request sentence that says only hybrid-6 rotates is false and should be deleted.

## What we are asking the Midnight team to migrate

Not the account hash. That part is already the quantum-resistant name, and it is already checked on chain.

The ask is the host:

- When the elliptic-curve proof system is replaced, contracts that already have the 2-of-3 install the new verifier. Contracts with an empty committee, or a single deploy key that was thrown away, cannot.
- When Compact grows a post-quantum check for the maintenance signature, the same hatch is the place it lands. The hash-approval measurements say what a hash-based check inside a circuit costs, from 48 bits through 256 bits of key generation, and what a 64-bit instance costs once a proof is actually submitted.
- We are not asking the team to treat a 32-bit or 64-bit gate as the committee. `VerifierKeyInsert` stays a ledger rule. The gate is a contract-level control and a measured cost.

Charles Hoskinson's point, that the chain will upgrade its keys, is exactly the day this hatch is for. We did not forge a lattice key and call it the committee. We measured the hash relation the committee would sit beside, and we showed the swap path with balances held and the old circuit refused.

## Sister work, so the token standard is not mistaken for the treasury

The token standard is one part of a larger body of work.

- **Keel**, on Cardano Preprod, is a silence vault. The hot path heartbeats. The cold path is one Winternitz leaf. On 18 December 2026, 63 tADA on the owner-less continuity script moved in `d35a603d…` at block 5543207.
- **Migration Shield** binds a Keel digest to a Midnight contract. No coin crosses.
- **exit-1** `97f47baf…` stored a receipt id at block 668194, tx `00f91df1…`, receipt `26ffbbf2…`. It writes no balance. It is a hash lock, not a hybrid spend.
- **EVM reading.** `KeccakWotsVerifier.sol` and `KeelFirewall.sol`: 19 tests, 0 failed, `verifyRecover` about 140k gas. That is a Solidity reading of the hash path. It is not a bridge onto Ethereum and not the Midnight deployment.

## Suggested pull-request description

Paste this in place of the current body of [PR #462](https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462).

---

Q-VITRN is a hybrid asset and token standard for Midnight. The account is a Keccak-256 commitment. A spend opens that commitment and checks an Ed25519 signature, then stores the next commitment. The hash is the part a quantum computer does not invert. The signature is the part Compact checks today. A 2-of-3 committee is set before the first issue, so a later verifier can be installed without reissuing holders.

This is indexed on Midnight Preview.

- hybrid-9 `9b7d97f6…`: 2-of-3 before any issue (block 654071), then register, issue, transfer with rotation, nft-mint. Wrong secret refused before a proof. Replay refused as 244. Expired intent refused as 228.
- 24 December envelope `08bd95c4…`: Schnorr 2-of-3, then register-minter, issue of 25, nft-mint, sft-mint, and data-set, blocks 682767 through 683114.
- Verifier swap `f29d194b…`: Ed25519 pay, Keccak verifier inserted at block 681240, balance stayed 5, saved old circuit refused by the node as custom error 115.
- Hybrid-7 `96da9258…` (10 December): replace and rollback on a live 2-of-3, balances unchanged. Not edited since.
- Hash approval gate: 32-bit `039fc60d…` and 64-bit `d8d2ab53…` on chain, with wrong-signature, tamper, reuse, and replay refusals. Key generation measured at 128 bits (prover 1,409,379,031 bytes, peak 9.48 GiB) and 256 bits (prover 2,818,756,165 bytes, peak 14.76 GiB, no swap).

Rotation is live on hybrid-3, hybrid-6, Hybrid-7, Grade 2, nft-auth-1, hybrid-8, hybrid-9, and hash-only hybrid-10. hybrid-9 is the profile that keeps both checks and sets the committee first. hybrid-6 rotates and then cannot be re-keyed.

Please treat the 2-of-3 as the migration seat for the day Compact can check a post-quantum maintenance signature and Midnight ships the next prover. The hash-approval numbers are the cost of a hash-based check inside a Compact circuit. They are not a request to replace `VerifierKeyInsert` with a 64-bit gate.

Specification and evidence: [qvitrn-mode1](https://github.com/BikramBiswas786/qvitrn-mode1). Full note: `docs/QVITRN-MIP-462-RESEARCH.md` in that repo, and this description.

---

## Status, in one line

The hash account, the rotating spend, the hatch, the refusal of an old circuit, and the cost of a hash check through 256-bit key generation are measured and, where a proof was submitted, indexed. The committee signature Midnight uses for `VerifierKeyInsert` is still Schnorr, which is why the hatch exists. MIP #462 is open. It is ready for editors to read, re-query, and discuss.
