---
MIP: "462"
Title: Q-VITRN Hybrid Asset and Token Standard (Keccak-256 account, Ed25519 gate, governed verifier hatch)
Authors:
  - Bikram Biswas (BikramBiswas786)
Status: Draft
Category: Standards
Created: 2026-12-01
Updated: 2026-12-26
License: Apache-2.0
Requires: none
Replaces: none
Complements: "MIP-0013: Multi-key Account Authorisation for Custody Contracts"
MPS: none
---

# Q-VITRN Hybrid Asset and Token Standard

Status of this file: a draft for [pull request #462](https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462). It is open. It is not accepted. Numbering in that pull request is the editors' act. Nothing in this file rewrites a deployed contract.

Code, circuits, and evidence: [BikramBiswas786/qvitrn-mode1](https://github.com/BikramBiswas786/qvitrn-mode1), commit `939d26d` and later. The profile matrix that freezes the rule "one profile, one contract, one evidence set" is [docs/PROFILE-MATRIX.md](https://github.com/BikramBiswas786/qvitrn-mode1/blob/main/docs/PROFILE-MATRIX.md).

## Abstract

This MIP specifies a family of Midnight asset contracts whose account name is a Keccak-256 commitment. A conforming spend opens the preimage of the current commitment. The profiles that are hybrids also check an Ed25519 signature over the same intent, then store a different next commitment. The hash is the account identity a quantum computer does not invert. The signature is the authorization Compact 0.37.0 can check today. Where a profile is born under a 2-of-3 maintenance committee, two of three seats can later install a new verifier without reissuing holders.

The family is a catalog, not a ladder that deletes its earlier rungs. Mode 1, Mode 2, Grade 2, hybrid-6, Hybrid-7, hybrid-9, hybrid-10, token-1, nft-1, sft-et-1, fungible-1, nft-auth-1, governance-1, exit-1, and qvitrn-standard are different options. A result on one row does not retire another row. Hybrid-7's verifier replace and rollback remain the earlier agility record. qvitrn-standard is the default compile target and now has its own indexed replace and rollback on Preview. hybrid-9 is the option that rotates the commitment and checks Ed25519 and sets the 2-of-3 before the first issue. hybrid-6 is the option that rotates and then cannot be re-keyed. hybrid-10 is the hash-only option, published so nobody confuses it with a hybrid. token-1, nft-1, and sft-et-1 are the versioned single-family options. People choose.

This document does not replace [MIP-0013](https://github.com/midnightntwrk/midnight-improvement-proposals/blob/main/mips/mip-0013-account-authorisation.md). MIP-0013 is multi-key custody: Schnorr on JubJub, device entries, FROST, a signature instead of a hash preimage for who may release a custody account. Q-VITRN is an asset account: the name of the holder is a hash commitment, and the hybrid profiles check a signature as well. A builder who wants MIP-0013 custody uses MIP-0013. A builder who wants a hash-named token uses a Q-VITRN profile. They can sit in the same application.

## Motivation

Midnight can already authorize a call with a classical signature. What it does not yet give an application is an account whose name stays meaningful after the signature scheme changes. A public key that Shor's algorithm recovers is not a durable account id. A Keccak-256 commitment is. The holder proves they know the preimage. The commitment can rotate on every spend, so a seen opening is not a second spend.

Applications also need a way to survive the day the proof system changes. A contract whose maintenance committee is empty, or whose only key was thrown away after deploy, cannot install a new verifier. A contract whose committee is two of three can. Hybrid-7 showed that replace and rollback preserve balances. qvitrn-standard now shows the same on the default path. hybrid-9 showed that the committee can be set before any coin exists. Those are options a builder picks at deploy time. They are not a reason to edit the earlier contracts.

MIP-0013 states, correctly, that a hash preimage alone is a weak authorization for custody: it does not give threshold signing, and the prover must see the secret. Q-VITRN does not argue with that for custody. On the asset profiles that are hybrids, the hash names the account and the Ed25519 signature authorizes the intent. The secret stays a witness. It is not written to the ledger.

## Specification

The key words MUST, MUST NOT, SHOULD, SHOULD NOT, and MAY are to be interpreted as described in RFC 2119.

### 1. Terminology

- **Profile.** One circuit, one deployed address, one evidence file. A profile MUST NOT be edited after its evidence is published. A new behavior is a new profile.
- **Account commitment.** `Keccak-256` of a domain string and a secret. The domain is part of the profile. A commitment from one profile MUST NOT be assumed to open another.
- **Hybrid spend.** One transition that opens the current commitment and verifies an Ed25519 signature over the intent, then stores a different next commitment. If either check fails, the transition MUST NOT change balances.
- **Hash-only spend.** A transition that opens and rotates a commitment and does not check Ed25519. hybrid-10 is this option. It MUST NOT be described as a hybrid.
- **Fixed-preimage spend.** A transition that opens one commitment and does not store a successor. token-1, nft-1, sft-et-1, and fungible-1 are this option. They stay available. They are not failed hybrids.
- **Hatch.** A maintenance committee of at least three Schnorr seats at threshold two, set before issuance on the profiles that claim one. Two seats MAY later insert a verifier. An empty committee is a locked profile and MUST be labeled locked.
- **Host proof.** The Compact proof is an elliptic-curve zk-SNARK. It wraps the checks above. It is not itself a hash-based signature.
- **Evidence.** A JSON file of indexed transaction hashes, block numbers, and refusals. A missing field is not a pass.

### 2. Hash, signature, and committee

- **Account hash.** Keccak-256 over the profile's domain and the secret. The secret is a witness. Implementations MUST NOT write the secret into public state.
- **Intent signature.** Ed25519 over the profile's intent encoding. Hybrid profiles MUST verify it in the same transition as the preimage. Hash-only profiles MUST NOT claim this check.
- **Committee signature.** Today's ledger authorizes `VerifierKeyInsert` and `VerifierKeyRemove` with classical Schnorr. This standard does not change that ledger rule. A profile that wants to take a later verifier MUST deploy with a 2-of-3. A profile that wants to be immutable deploys with an empty committee and says so.
- **Next commitment.** On a rotating profile the transition MUST store a commitment different from the current one. An empty next key, or a next key equal to the current commitment, MUST be refused.

### 3. Profiles are options

A builder chooses one row. Choosing qvitrn-standard does not retire Hybrid-7. Choosing Hybrid-7 does not retire Mode 1. Choosing token-1 does not retire hybrid-6. Deployed bytecode stays. The 26 December 2026 standard swap added evidence. It did not replace earlier addresses.

| Option | What a builder gets | What they give up | Preview address | Do not confuse it with |
|---|---|---|---|---|
| Mode 1 / hybrid-3 | Fungible, NFT, SFT, and data under one Keccak domain plus Ed25519. The compatibility baseline. | One-key committee. Do not edit it; add a profile. | `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` | Mode 2, which uses a different hash |
| Mode 2 / rev-3 | The same asset families with `persistentHash` domain `qvitrn-rev-key3`. | A Mode 1 commitment does not open it. | `7e676d25…` | An upgrade of Mode 1 |
| Grade 2 | Two officer preimages on one mint, supply cap. | Two keys in one prover are not two institutions. | `8d15ef41…` | Hybrid-7 or the standard |
| hybrid-6 | Rotating account, register and issue of 25, then locked. | Empty committee. Cannot take a new verifier. | `58cd0ce8…` | The only profile that rotates. It is not. |
| Hybrid-7 | Governed replace and rollback (earlier record). Balances stay. One-key and empty committee refused. | Not an edit of hybrid-6. Circuit word stays `midnight-preview` on the Preprod copy. | Step 1 `0e08840588ea01fd61bbefbdcf12ecbf36d99f2a793808f588cde05f93af2659`. Breakthrough `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a` | hybrid-9 or the standard. Different contract, different evidence |
| hybrid-9 | Rotating Keccak plus Ed25519, 2-of-3 set before any issue, then fungible, NFT, SFT, and data. | Committee seats are classical Schnorr until Compact checks something else. | `9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e` and, as a second deployment of the same profile, `08bd95c49056b9139f78ef873954e3d40571270f49547ab36dcdbdd6962f701e` | A rewrite of `9b7d97f6…` or of Hybrid-7 |
| hybrid-10 | Rotating hash-only fungible. The published counter-example. | No Ed25519. If the signature check is what you need, do not pick this row. | `0bece586…` | A cover for hybrid-9 or standard coins |
| token-1 | Versioned fungible. Preprod issue and burn indexed. | Fixed preimage. Not a rotating account. | Preprod `b1a55cdb…` (run 49734027026). Earlier Preview `af84a5e8…` burn still not indexed. Side probe `01918bdf…` burn block 514611 does not close that row | Mode 1 or the standard |
| nft-1 | One collection family. | Fixed preimage. | Preprod `eafe1b44…` createCollection. Preview `915fdc5d…` | token-1 |
| sft-et-1 | Semi-fungible lots. | Fixed preimage. | Preprod `2956a31a…` mintLot. Preview `33d10e68…` | token-1 |
| fungible-1 | Issue and burn on Preprod. | Its own row. | Preprod `acd5bc20…` | token-1 |
| nft-auth-1 | Grant, and attach/detach rotation on its own evidence. | Not Hybrid-7. | Preprod `74c7bd3e…` | Hybrid-7 |
| governance-1 | Enroll and lock. | Two keys are not two institutions. | Preprod `2b463b81…` | Grade 2 |
| exit-1 | Hash-lock receipt. No Ed25519. Writes no balance. | Not a bridge. Not a hybrid. | Receipt-id `97f47baf…`, admit block 668194, tx `00f91df1…`, receipt `26ffbbf2…`. Older `3f2287d2…` keys one receipt per account | A coin moving from Cardano |
| qvitrn-standard | Default compile target. Rotation, envelope, exit, 2-of-3 before first coin, and proved replace + rollback. | Not an edit of Hybrid-7. Committee keys remain classical Schnorr. | `5daa61c3ef2e4686b5c2ae893f0d3133fad0c40d97d66dd124e6764ba68a0d94` (run 51938836093). Earlier envelope-only `0622b930…` | Hybrid-7 or hybrid-9 |

Smaller indexed tools (spend-pin `f06f745f…`, move-pin `c8e63dc6…`, intent-pin `a44783ba…`, reader-7 `91c9370f…`, continuity-pin `ac46d932…`) are evidence pins. They are not the asset profiles. Each one says, in its evidence file, which live contract it did not edit.

### 4. The hybrid spend

For hybrid-9, Hybrid-7's account shape, the standard, and the other rows whose source calls both checks, a spend MUST:

1. Open the current Keccak-256 commitment with the witness secret.
2. Verify Ed25519 over the intent that names the circuit, the amount or the token id, the sender, the recipient, and the next commitment.
3. Store that next commitment.
4. Move the asset.

Refuse, with no state change, when the secret does not open the commitment, when the signature does not verify, when the next commitment equals the current one, when the intent is expired, or when the node has already seen the intent (replay).

hybrid-9 `9b7d97f6…` recorded those refusals: wrong secret rejected by the circuit before a proof existed, replay as node 244, expired intent as node 228. The positive path on that address is register-minter block 662602, issue of 25 at 662858, transfer of 10 at 663828 (minter 15, holder 10, commitment rotated), nft-mint 664578. Deploy 654042. Handoff to 2-of-3 at 654071, before any of those calls.

The second hybrid-9 deployment, `08bd95c4…`, is the 24 December envelope, not a replacement. Deploy block 682694, tx `000907f5…`. Handoff `000d3557…`. A live indexer re-read the same evening: three Schnorr seats, threshold 2, counter 1.

| Call | Block | Transaction |
|---|---|---|
| register-minter | 682767 | `00937e2a30fc2fcdd34849a1c7c239a2b2ce7551dc741e036eccce7bd0c85937d2` |
| issue of 25 | 682844 | `00c8e1ab5fb24019e3d39bbca59ef0c148698a7e64fe7c06d3b2cbf2136a9cc3a2` |
| nft-mint | 682924 | `0013f5aa272cfbca008fbe889c5efaef6bc14df182d10a1de63a67fcf5feb620c3` |
| sft-mint | 683023 | `00299713e01d5950c5ce79c0b2d201c46d03c495a2233946f36d564de2ee86f5cc` |
| data-set | 683114 | `0084f0759078acde33dfc2976cc939df93107a9d8fab35e8b3f4e7bf5b4c28e853` |

Run [51617196388](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51617196388). Evidence `evidence/hybrid9-envelopes.json`.

### 5. The hatch, and the 10 December breakthrough

Hybrid-7 is the earlier profile that proved the hatch on a live contract.

On 10 December 2026 the 2-of-3 at `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a` replaced its verifier keys. The application hash stayed `7b127b61390e6006f2980588f2af04678172b04c473967f894d988b634eae114`. Balances stayed. Rollback worked. A one-key committee was refused. An empty committee was refused. Runs 48614647270 and 48718620320. The Step 1 Preview record is contract `0e088405…`, run 48933665960. Preprod Hybrid-7 is `4118b4ae…`, deploy block 3844461, replace `00c05531…`, rollback `00481510…`, evidence `evidence/preprod-hybrid7.json`.

That work is still the earlier agility record. The 26 December standard swap did not edit it.

On 24 December a new test contract, `f29d194b6301264766f25e8279900ea9570406e1fcbf902a6aa21c38c965251b`, repeated the idea against a saved old circuit. Deploy block 681177. Ed25519 pay of 5 at block 681214, balance 0 to 5. Keccak pay verifier inserted at block 681240, tx `00d8d991…`. Verifier digest moved from `3aae2f55…` to `51daf293…`. Balance stayed 5. The already-proved old circuit was refused by the node: `Invalid Transaction: Custom error: 115`. Indexer re-read: three Schnorr seats, threshold 2, counter 2. Run [51592364150](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51592364150). Evidence `evidence/old-circuit-node-refusal.json`. This is a new option's evidence, not a Hybrid-7 edit.

### 5b. The standard hatch (26 December 2026)

qvitrn-standard is the default compile target. It carries Hybrid-7 circuits (rotation, envelope, holder exit) plus the hybrid-9 deploy gate (2-of-3 before any coin), on domain `qvitrn-standard-key`.

On 26 December 2026 the 2-of-3 at `5daa61c3ef2e4686b5c2ae893f0d3133fad0c40d97d66dd124e6764ba68a0d94` replaced its verifier keys to the standard-b set, then rolled back to the original. Application hash and balances stayed. Keys matched on the indexer after both steps. Run [51938836093](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51938836093). Evidence `evidence/standard-swap.json` (status `passed`, role `mip-462-standard-swap`).

| Step | Transaction |
|---|---|
| replace to standard-b | `00c89cee7b322d05beda88e80dc38d424b523b682299d3bbecc0089e8d2d51f4cb` |
| rollback to standard | `000c8da5440b318ae4791543d1661727ab16398f731b9569f701548ab13ee7b922` |

This is the current default-path demonstration of the hatch. It does not edit Hybrid-7 `96da9258…` or any earlier address. Committee keys remain classical Schnorr. The Compact proof remains an elliptic-curve zk-SNARK.

### 6. Hash-based approval, as its own option

A contract-level one-time hash approval is a third option. It is not the committee, and it cannot authorize `VerifierKeyInsert`. It is the measured cost of checking a Lamport-Keccak relation inside a Compact circuit, and it is the building block for a later `migrate` circuit that does not want to depend on Schnorr.

| Bits | What was measured | Prover bytes | Peak RAM | On chain |
|---|---|---|---|---|
| 32 | Deploy and approve, with bit17, bit31, tamper, reuse, and replay refusals | (32-bit contract) | — | `039fc60d…`, deploy 671460, approve 671830 |
| 64 | Keygen, then a separate deploy, approve, and refusals | 704,690,870 | 4.75 GiB keygen; approve proof peak about 4.5 GiB | `d8d2ab53…`, deploy 680947, approve 681008, replay node 244 |
| 128 | Keygen only | 1,409,379,031 | 9.48 GiB | not yet a submitted proof. Run [51402977272](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51402977272) |
| 256 | Keygen only, no swap | 2,818,756,165 | 14.76 GiB | not yet a submitted proof. Run [51553406737](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51553406737) |

The compiler log does not print `k`. The prover-size step is consistent with k 19, then 20, then 21. That is an inference. 32-bit and 64-bit on-chain passes are capacity and refusal tests. 128 message bits is the width that matches classical second-preimage strength for this relation. 256 is the width named for 128-bit quantum second-preimage strength. Use the row that matches the claim you are willing to make.

### 7. Invariants

- **QV-1.** A profile's evidence MUST NOT be cited as another profile's evidence.
- **QV-2.** A published address MUST NOT be redeployed over. A second test of the same source is a new address.
- **QV-3.** A hybrid spend that fails either check MUST leave state unchanged.
- **QV-4.** A rotating spend MUST store a new commitment.
- **QV-5.** A profile that claims a hatch MUST show three seats and threshold two on the indexer before its first creating call.
- **QV-6.** An empty committee MUST be described as locked.
- **QV-7.** Hash-only MUST NOT be described as hybrid.
- **QV-8.** The secret MUST NOT appear in evidence, logs, or git.
- **QV-9.** `enforcesVerifierKey` on the Hybrid-7 approval registry is false. The registry records a hash. It is not a verifier replacement.
- **QV-10.** No profile in this document is mainnet. No profile is an external audit.

### 8. How this sits beside MIP-0013

MIP-0013 answers "who may release a custody account" with Schnorr device keys, single-use entries, and an optional FROST committee. It deliberately rejects a hash preimage as that authorization, because custody wants threshold signing and a split between the approver and the prover.

Q-VITRN answers "what is the durable name of an asset holder" with a Keccak-256 commitment, and on the hybrid rows it also checks Ed25519 so the intent is signed. The two standards do not occupy the same seam.

- A custody contract that must follow MIP-0013 SHOULD use MIP-0013.
- An asset contract that must keep a hash account SHOULD use a Q-VITRN profile.
- An application MAY use both: MIP-0013 for the custody account that holds the coins, Q-VITRN for the token those coins are a claim on.
- This MIP MUST NOT be read as a request to change MIP-0013's choice of Schnorr.

## Onboarding

These commands reproduce the public checks. They do not need a seed. A deploy needs a dedicated Preview test wallet in the repository secret `QVITRN_WALLET_SEED`, never a main wallet.

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git
cd qvitrn-mode1
npm install
npm test
npm run keyof
npm run read-preview
npm run check-evidence
npm run hybrid4:deploy-gate
npm run compile:standard
npm run standard:deploy-gate
```

`hybrid4:deploy-gate` exits 2. That exit is the gate working: hybrid-4 is not a deployable profile. `standard:deploy-gate` exits 2 with no committee file (pass) and 0 with a valid `{ "length": 3, "threshold": 2 }` file. Read the printed `check-evidence` line from the command you just ran. Do not trust an older count copied out of a blog post.

Compact 0.37.0 is the compiler for the circuits:

```sh
curl --proto '=https' --tlsv1.2 -LsSf \
  https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh | sh
export PATH="$HOME/.local/bin:$PATH"
compact update 0.37.0
compact --version
```

Keygen of the hash-approval relation, no wallet, no proof server:

```sh
# GitHub: Actions → lamport keygen measure → confirm = measure, bits = 128 or 256
# or locally, after generating the source:
node scripts/gen-wots-maint.mjs 128 /tmp/wots-128.compact
compact compile /tmp/wots-128.compact /tmp/managed-128
```

Re-read a contract. No key required.

```sh
curl -s -X POST https://indexer.preview.midnight.network/api/v4/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"query($a: HexEncoded!){ contract(address:$a){ address maintenanceAuthority { threshold counter committee { kind } } } }","variables":{"a":"5daa61c3ef2e4686b5c2ae893f0d3133fad0c40d97d66dd124e6764ba68a0d94"}}'
```

The same query with `9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e` (hybrid-9, 22 December), `0e08840588ea01fd61bbefbdcf12ecbf36d99f2a793808f588cde05f93af2659` (Hybrid-7 Step 1), `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a` (Hybrid-7 breakthrough), `f29d194b6301264766f25e8279900ea9570406e1fcbf902a6aa21c38c965251b` (24 December node 115), and `d8d2ab53eeca28a57d033e6b69a933e4e46e8135521018eec6e64a4a687650e1` (64-bit gate).

Checked on 26 December 2026: standard `5daa61c3…` returned the replace and rollback indexed. `08bd95c4…` returned threshold 2, counter 1, three `SCHNORR` seats. `f29d194b…` returned threshold 2, counter 2, three `SCHNORR` seats. `d8d2ab53…` was present.

## Rationale

**R1. Why the old rows stay.** Each row answers a different question. Mode 1 is the compatibility baseline a wallet already speaks. Mode 2 is the REV-shaped alternative. Grade 2 is the two-officer freeze. hybrid-6 is the locked empty committee for builders who want no future admin. Hybrid-7 is the earlier proof that a committee can change the verifier and roll it back. hybrid-9 is the both-checks account born ready for that change. hybrid-10 is the warning label. token-1, nft-1, and sft-et-1 are the single-family preprod suite. qvitrn-standard is the default a new project compiles. Deleting a row to make the newest one look like the only one would destroy evidence people can still use.

**R2. Why the standard is the default.** It carries the Hybrid-7 circuits (rotation, envelope, exit) plus the hybrid-9 deploy gate (2-of-3 before any coin), on its own domain. A new project starts there. It does not rewrite Hybrid-7, hybrid-9, hybrid-6, or the single-family contracts.

**R3. Why the hybrid also checks Ed25519.** Compact 0.37.0 can verify that signature in-circuit. The check binds the intent to a key the holder holds today. When Compact can verify ML-DSA (FIPS 204) or SLH-DSA (FIPS 205), that check is a new profile. It keeps the same commitment formula. It does not edit Hybrid-7, hybrid-9, hybrid-6, the standard, or Mode 1.

**R4. Why the hatch is Schnorr today.** Because that is the signature `VerifierKeyInsert` accepts. Measuring a 256-bit hash relation does not change the ledger rule. It tells the Compact team what a hash check costs, and it gives a contract-level approve that already refuses reuse. The 2-of-3 is the seat those future keys land in.

## Security considerations

- A forge of the elliptic-curve proof forges the in-circuit Keccak check. The hash is enforced inside today's proof system. The hatch is how a later proof system takes over without a reissue.
- Committee keys are classical Schnorr. A quantum computer that forges Schnorr forges maintenance until the hatch is used to install a post-quantum maintenance check. Spends on a hybrid still require the preimage.
- The secret is a witness. It is not written. Evidence, logs, and git MUST NOT contain it.
- An empty committee is locked. That is the choice hybrid-6 made. It cannot take a later verifier.
- Hash-only (hybrid-10) MUST NOT be described as a hybrid. It does not check Ed25519.
- No profile in this document is mainnet. No profile is an external audit. No profile is end-to-end post-quantum.

## Compatibility

This MIP replaces nothing. MIP-0013 stays as written. Deployed Q-VITRN addresses stay as deployed. A wallet that speaks Mode 1 keeps speaking Mode 1. A wallet that wants rotation and a hatch deploys or integrates qvitrn-standard (or hybrid-9). A wallet that wants the earlier agility rehearsal cites Hybrid-7. No holder of an earlier profile is migrated by the existence of a later one.

## Test vectors

- Hybrid-7 evidence: `evidence/preprod-hybrid7.json`, Step 1 manifest.
- Standard swap evidence: `evidence/standard-swap.json` (run 51938836093).
- hybrid-9 envelopes: `evidence/hybrid9-envelopes.json`.
- Preprod suite: `evidence/preprod-suite.json` (run 49734027026).

## Implementation

The circuits live in `contracts/`. The standard is `contracts/qvitrn-standard.compact` and `contracts/qvitrn-standard-b.compact`. Compile with Compact 0.37.0. The proof server is `midnightntwrk/proof-server:9.0.2`.

## How to build and onboard (standard default)

A new tester does not deploy anything and does not send a transaction. Midnight Preview only. Do not paste a seed, a preimage, or a passphrase into an issue, a chat, or a log.

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git && cd qvitrn-mode1
git checkout main
npm install
npm test
node --experimental-strip-types --test scripts/standard-source.test.mjs
npm run compile:standard
npm run standard:deploy-gate
```

Exit code 2 with no committee file is the pass. A file `{ "length": 3, "threshold": 2 }` exits 0. Deploy a new address. Seat the three seats before `register`.

`npm test` sends nothing. `npm run standard:deploy-gate` sends nothing. The full path is `docs/STANDARD-ONBOARDING.md`.

The proved swap is already recorded in `evidence/standard-swap.json` and run 51938836093. Do not re-run it unless you are producing a fresh contract.

## Verification checklist

1. Confirm the profile domain and that a secret from another domain does not open it.
2. Confirm the indexer shows the claimed seats, threshold, and counter before the first creating call.
3. For Hybrid-7, confirm replace and rollback hashes and that the application hash did not change.
4. For the standard, confirm replace `00c89cee…` and rollback `000c8da5…` on contract `5daa61c3…` and that the application hash did not change.
5. For hybrid-9, confirm the handoff block is before the issue block.
6. For the 24 December envelope, confirm five indexed calls and counter 1.
7. For the node-115 contract, confirm counter 2 and the refusal text.
8. For the 64-bit gate, confirm approve, then replay 244.
9. For 128-bit and 256-bit, confirm keygen only. Do not describe those runs as spends.

## What we ask the Midnight team

Keep MIP-0013 as the custody standard. Consider this family as the asset-account standard beside it.

When Compact can check a post-quantum maintenance signature, and when the proof system moves, the profiles that already have a 2-of-3 (Hybrid-7, hybrid-9, qvitrn-standard, and the 24 December envelope of hybrid-9) can install the new verifier. Holders of those profiles are not reissued. Profiles that chose an empty committee (hybrid-6) stay locked, which is what their builders chose.

The hash-approval table is the cost report: 1.31 GiB of prover key and 9.48 GiB of RAM at 128 bits of keygen, 2.63 GiB and 14.76 GiB at 256 bits, and a 64-bit instance that already accepts one approval and refuses the four wrong ones on a node.

## References

- This repository's pull request: https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462
- MIP-0013, multi-key account authorisation: https://github.com/midnightntwrk/midnight-improvement-proposals/blob/main/mips/mip-0013-account-authorisation.md
- MIP-0001, the proposal process
- Q-VITRN code and evidence: https://github.com/BikramBiswas786/qvitrn-mode1
- Profile matrix: https://github.com/BikramBiswas786/qvitrn-mode1/blob/main/docs/PROFILE-MATRIX.md
- Keccak-256, NIST FIPS 202
- Ed25519, RFC 8032
- ML-DSA, FIPS 204, and SLH-DSA, FIPS 205, are the checks a later profile would add. They are not a check in Compact 0.37.0.
