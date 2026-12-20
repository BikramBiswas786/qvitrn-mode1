# Q-VITRN profile matrix

Frozen at Step 2. One profile owns one contract, one evidence set, and one claim. A result on one row does not move another row to READY.

Source of the contract text: `BikramBiswas786/qvitrn-mode1`, branch `agent/61-hybrid7`. Source of the Hybrid-7 evidence: `biswasbikram016/qvitrn-prove-run`, `evidence/rehearsal-run31.json`.

## How to read a row

- Historical means the source and the published Preview evidence stay as they are. Do not edit the contract to add a later feature.
- Experimental means it compiles or has local vectors. It is not chain evidence.
- A deployment address is Preview unless the row says Preprod. No row is mainnet.

## Matrix

| Profile | Version | Source | Assets | Authorization | Proof and verifier | Governance | Migration | Custody | Network | Evidence | Limits |
|---|---|---|---|---|---|---|---|---|---|---|---|
| hybrid-1 | archived | testing note only | early hash lock | hash lock | not current | none | none | none | archived Preview | not in the evidence index | Do not build on it |
| hybrid-2 | legacy | testing note only | same shape as hybrid-1 | keccak of domain and secret | not current | one key | none | none | Preview `926856bd…` | legacy | Account `a` reused hybrid-1's commitment |
| Mode 1 / hybrid-3 | compatibility baseline | `contracts/qvitrn-hybrid-3.compact` | fungible, NFT, SFT, data, under free-form names | keccak256 `qvitrn-hybrid-key3` plus Ed25519 | elliptic-curve zk-SNARK; Ed25519 is classical | one-key committee, the authority Midnight installs | do not edit; add a profile | secrets not written; no issuer restore | Preview `f125cd8d…`. Preprod `004de387…` run 49521041943 | published Mode 1 evidence | Not ML-DSA. Not post-quantum end to end |
| Mode 2 / rev-3 | separate authorization | `contracts/qvitrn-rev-3.compact` | same families as Mode 1 | persistentHash `qvitrn-rev-key3` | same proof system; Ed25519 classical | one-key committee | a Mode 1 keccak commitment does not open it | same as Mode 1 | Preview `7e676d25…`. Preprod `5c795446…` run 49521041943 | Mode 2 evidence only | Not a Mode 1 upgrade |
| Grade 2 | institutional scope | `contracts/qvitrn-grade2.compact` | fungible with supply cap | two officers, each a Keccak preimage, domains `qvitrn-g2-*` | same proof system | two pinned officers; no admin circuit | does not inherit Mode 1 or Hybrid-7 | a lost next preimage freezes that account | Preview `8d15ef41…`. Preprod `7f08387a…` run 49641663774, mint block 3857455 | `evidence/preprod-suite.json` | Two keys are not two institutions. Not ML-DSA |
| hybrid-4 | experimental | `contracts/qvitrn-hybrid-4.compact` | not compiled | key4 domain | none | none | none | none | not deployed | `hybrid4:deploy-gate` exits 2 | Not a profile to deploy |
| hybrid-4s | legacy measurement | `contracts/qvitrn-hybrid-4s.compact` | account from secret0 | keccak account seed; scheme word `ed25519` | same proof system | one-key committee, not replaced | does not edit hybrid-3 | none extra | Preview `ca9d320d…`. Preprod `2e26cadd…` run 49521041943 | register and issue only | Not the current profile |
| hybrid-5 | legacy | `contracts/qvitrn-hybrid-5.compact` | fungible, NFT, SFT, data | hybrid-4s account; scheme on the intent | same proof system | immutable empty committee on Preview only | next source refuses self-move | none | Preview `8b6b569d…`. Preprod `ba5b4e85…` run 49521041943 | deployment only | Live Preprod still has the self-move bug. Next source asserts `accountPublic != recipientPublic` on `sftMove`. |
| hybrid-6 | active, locked | `contracts/qvitrn-hybrid-6.compact` | fungible, NFT, SFT, data | hybrid-6 key, register, intent domains | same proof system | immutable empty committee | a hybrid-6 commitment does not open hybrid-7 | none | Preview `58cd0ce8…`. Preprod `9b3c3d64…` run 49521041943 | register and issue 25 | Cannot be re-keyed |
| Hybrid-7 | current verifier-agility | `contracts/qvitrn-hybrid-7.compact` and `qvitrn-hybrid-7b.compact` | fungible, NFT, SFT, data | hybrid-4s account formula; hybrid-7 domains; Ed25519 gate | Compact 0.37.0; no `mlDsa65Verify`; proof is an elliptic-curve zk-SNARK | 2-of-3 governed replace and rollback | not an edit of hybrid-6; holder state preserved across replace | secrets not in the evidence | Preprod `4118b4ae…` run 49395278106, block 3844461. Preview Step 1 contract `0e088405…` stays the Preview record | replace `00c05531…`, rollback `00481510…`, evidence `evidence/preprod-hybrid7.json` | Not ML-DSA. Not end-to-end post-quantum. Circuit literal stays `midnight-preview`. Not mainnet |
| exit-1 | experimental, curve retired | `contracts/qvitrn-exit-1.compact` | fungible only | same account formula as hybrid-7; key domain `qvitrn-exit-key1`; scheme word `hash-lock` | same proof system; no Ed25519 verify in the source | Preview 2-of-3, counter 1 | admit stores a hybrid-7 exit receipt id and does not read the other contract | secrets not in the source | Preview `3f2287d2…` block 610915; Keel digest bound | `evidence/exit1-preview.json` | Not ML-DSA. Not SLH-DSA. Not a bridge. Not mainnet |
| exit-book / exit-link / holder-exit | indexed cross-contract read | `contracts/qvitrn-exit-book.compact`, `contracts/qvitrn-exit-link.compact`, `contracts/qvitrn-holder-exit.compact` | receipt id only | `admitId` uses `qvitrn-hybrid-exit7`; holder-exit calls `ed25519Verify` | Compact 0.37.0; exit-link calls holder-exit `stored`; proofs on the GitHub runner | one-key on these three; not handed off | does not call hybrid-7 or exit-1 | none | Preview exit-book `41c953aa…` record block 620962; holder-exit `983782f0…` exit block 621211; exit-link `dfd6d9f2…` admitFrom block 621391. Same receipt `cc7d25f3…` | `evidence/gap-close-preview.json` | Not a rewrite of live hybrid-7 or exit-1. Not a Mithril check. Not a bridge. Not mainnet |
| spend-pin | new contract, indexed | `contracts/qvitrn-spend-pin.compact` | one spend | `qvitrn-spend-pin1` preimage plus `ed25519Verify` | elliptic-curve zk-SNARK; proofs on GitHub runner | new 2-of-3, re-read 20 December length 3 threshold 2 counter 1 | not an edit of token-1 | none | Preview `f06f745f…` deploy 615629, handoff 615640, register 615699, spend 616188 | `evidence/spend-pin-preview.json`, `evidence/spend-pin-committee.json` | Not token-1. Not ML-DSA. Not mainnet. Indexed bytecode of token-1 still uses the label. |
| move-pin | new fungible gate | `contracts/qvitrn-move-pin.compact` | fungible balances | keccak key `qvitrn-move-pin1`; issue, transfer, and burn call `ed25519Verify` | elliptic-curve zk-SNARK; proofs on the GitHub runner | one-key, not handed off | not an edit of token-1 | none | Preview `c8e63dc6…` issue block 621754, transfer 621812, burn 621884. Re-read alice 2, bob 2 after issue 5, transfer 2, burn 1 | `evidence/gap-close-preview.json` | token-1 bytecode still uses the label. Not ML-DSA. Not mainnet |
| intent-pin | packed intent store | `contracts/qvitrn-intent-pin.compact` | one hash | keccak256 of the 13 Mode 1 words | elliptic-curve zk-SNARK; proofs on the GitHub runner | fresh 2-of-3, counter 2, then `submit` verifier removed and inserted | does not call Mode 1 `f125cd8d…` | none | Preview `a44783ba…` submit block 621932 stores `3666b150…`; handoff 621950; replace 621966. `submit` verifier sha256 `3a72fae6…` | `evidence/gap-close-preview.json` | Mode 1 was not edited. Not Mithril. Not ML-DSA. Not mainnet |
| token-1 | versioned proposal | `contracts/qvitrn-token-1.compact`, `docs/qvitrn-token-1.md` | namespaced under the profile | profile id and version bound in the constructor | same proof system where compiled | profile downgrade refused | migration authorization does not move balances | not specified here | Preprod `b1a55cdb…` run 49734027026, issue and burn indexed, chain word `preprod`. Earlier `4c021cbe…` run 49641663774 checked `preview`. `1e30547b…` stays the 14 Dec record | `evidence/preprod-suite.json` | Not ML-DSA. Not a replacement for Mode 1 |
| governance-1 | experimental | `contracts/qvitrn-governance-1.compact` | balances not written by upgrade | two officer preimages | same proof system | every officer, higher version, unlocked committee | does not modify Mode 1 | none | Preprod `2b463b81…` run 49734027026, enroll and lock indexed | `evidence/preprod-suite.json` | Two keys are not two institutions. Not ML-DSA |
| Local asset models | experimental | `qvitrn-fungible-1`, `qvitrn-nft-1`, `qvitrn-nft-auth-1`, `qvitrn-sft-et-1` | one family each | local | local vectors | none | none | none | Run 49734027026: nft-1 `eafe1b44…` createCollection, sft-et-1 `2956a31a…` mintLot, fungible-1 `acd5bc20…` issue and burn, nft-auth-1 `74c7bd3e…` grant. Chain word `preprod` on nft-1 and sft-et-1. Earlier nft-1 `16097fa2…` and sft-et-1 `90dcac97…` stay the run 49641663774 record | `evidence/preprod-suite.json` | Not ML-DSA. Not end-to-end post-quantum |

## Rules

- Do not rewrite Mode 1, Mode 2, or hybrid-6 to resemble Hybrid-7 or token-1. Add a profile.
- Do not call the Hybrid-7 approval registry a verifier replacement. It records a hash. `enforcesVerifierKey` is false.
- Do not call a Hybrid-7 Preview run Preprod evidence, Grade 2 evidence, or token-1 evidence.
- Do not give token-1 a READY claim beyond the indexed Preprod calls in `evidence/preprod-suite.json`. It is not an accepted profile and not mainnet.
- Preprod addresses are in `evidence/preprod-suite.json` (run 49734027026) and `evidence/preprod-suite-49641663774.json` (run 49641663774), plus `evidence/preprod-run-audit.json` (run 49521041943) and Hybrid-7. A pass on one row does not make another row READY. Institutional pilot and mainnet are not READY.
- Do not describe Hybrid-7 as end-to-end post-quantum. The migration shield replaces the elliptic-curve verifier keys. It does not put ML-DSA on chain.
- No mainnet without accepted-protocol status and an explicit deployment authorization.
- Every profile that is meant to survive a proof-system or signature upgrade must ship with a governed maintenance authority (at least three keys, threshold two). Hybrid-6 is the explicit locked choice with an empty committee; it cannot take a new verifier. Hybrid-7 is the hatch already exercised. A new profile that omits the authority is a locked profile and must say so.
- Ed25519 is the temporary classical gate, not the durable identity. The durable identity is the Keccak-256 account commitment. When Compact or Plutus can verify ML-DSA or SLH-DSA, the next profile keeps that commitment formula and retires the curve check. That is a new row, not an edit of an existing contract.

## Exit profile (explicit)

`contracts/qvitrn-exit-1.compact` is the curve-retired row. It keeps the hybrid-4s account formula and does not call an Ed25519 verify. On Midnight Preview the contract is `3f2287d297fd78526404362eefdc186b7805797a5b55f13b9e67e80b38f7afbd` (deploy block 610915, 2-of-3). `bindKeel` stored digest `faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f`. It does not verify ML-DSA or SLH-DSA. A holder leaves hybrid-7 through the existing holder-signed exit, registers the same secret on exit-1, and `admit` stores the receipt id. The comparison to the hybrid-7 receipt is off-chain. The path is [docs/runbooks/when-the-curve-retires.md](runbooks/when-the-curve-retires.md). Evidence is [evidence/exit1-preview.json](../evidence/exit1-preview.json).

When Compact or Plutus can verify ML-DSA (FIPS 204) or SLH-DSA (FIPS 205), that check is another new row. It keeps this same account formula. It is not an edit of exit-1, Hybrid-7, hybrid-6, or Mode 1. Until that host path exists, do not claim an on-chain lattice or hash-based signature verify.

A surviving deploy (hybrid-7, exit-1, token-1) is refused unless the maintenance authority is three keys at threshold two. Hybrid-6 remains the locked empty-committee choice. The check is `scripts/surviving-deploy-gate.mjs`.

## What this matrix does not decide

It does not choose a post-quantum algorithm. Compact 0.37.0 has no lattice verify. A later native-PQ profile is a new row, added when a host path exists and has its own evidence. It does not decide Cardano's CIP-0206 hard-fork schedule, Midnight's Nightstream readiness, or recovery rules for keys that miss a future cutoff.


## Preprod suite notes

- token-1, nft-1, and sft-et-1 check the chain word `preprod` on run 49734027026. It is still not a kernel chain id. The run 49641663774 contracts were compiled with `preview` and stay that record.
- Run 49734027026 indexed token-1 issue and burn, nft-1 createCollection, sft-et-1 mintLot, fungible-1 issue and burn, nft-auth-1 grant, and governance-1 enroll and lock. Grade 2 and Hybrid-7 were not redeployed.
- Hybrid-7, Mode 1, Mode 2, and hybrid-6 are not edited. Hybrid-7's circuit literal stays `midnight-preview`.
- Not ML-DSA. Not end-to-end post-quantum. Not mainnet. Compact 0.37.0 has no lattice verify. The proof is an elliptic-curve zk-SNARK. The verifier word is `ed25519`.
