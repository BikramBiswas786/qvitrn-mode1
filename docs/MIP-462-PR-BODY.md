# MIP #462 — Q-VITRN Hybrid Asset and Token Standard

**Pull-request description (paste-ready)**  
**Status:** Draft. Open. Not accepted. Not mainnet.  
**Reference repository:** [BikramBiswas786/qvitrn-mode1](https://github.com/BikramBiswas786/qvitrn-mode1)  
**Profile matrix:** `docs/PROFILE-MATRIX.md` (frozen rule: one profile, one contract, one evidence set)  
**This draft does not unfreeze the matrix and does not rewrite any deployed contract.**

---

## What this update is

Q-VITRN is a family of hybrid asset and token contracts for Midnight. The post-quantum component is a blockchain-enforced Keccak-256 secret preimage. The compatibility gate is classical Ed25519. That pairing is not every circuit.

Mode 1 and Hybrid-7 check both in one spend. On token-1, nft-1, and sft-et-1, `register` checks both (and token-1 `authorizeMigration` checks the signature), whereas issue, transfer, burn, mint, and the other spend paths open the preimage and compare the verifier word `ed25519` without calling `ed25519Verify`. hybrid-9 checks both and rotates the commitment. hybrid-10 is hash-only and does not call Ed25519. hybrid-6 rotates and then locks because its committee is empty.

The secret is a witness and is not written. The Compact proof is an elliptic-curve zk-SNARK. Compact 0.37.0 (language 0.29.0) checks Ed25519. It has no `mlDsa65Verify` and no lattice verifier. This draft does not check ML-DSA-65 and does not specify Pretzel. The durable account identity is the Keccak-256 commitment, not the Ed25519 key. When a later host verifier ships, a 2-of-3 committee on a governed profile (Hybrid-7, hybrid-9, and the 24 December envelope of hybrid-9) replaces the verifier key while holder balances stay intact. Locked profiles (hybrid-6) cannot.

The text matches the public evidence in qvitrn-mode1. This pull request does not vendor circuits, scripts, or run logs. Withdrawn [#461](https://github.com/midnightntwrk/midnight-improvement-proposals/pull/461) named ML-DSA-65 as a balance rule. It is not this specification.

Status below is what the Midnight Preview indexer shows, plus the separate Preprod suite in `evidence/preprod-suite.json` (run `49734027026`). It is not mainnet and not acceptance of this proposal.

---

## How the names relate

Keccak and REV are two hashes, not two grades. There is no Grade 1, Grade 3, or Grade 4. The only grade row is Grade 2.

Where a profile is hybrid, the post-quantum component is the Keccak-256 secret preimage. Ed25519 is the classical gate. Mode 2 is not a Keccak profile.

- **hybrid-1** is an archived test note. Early hash lock. Not in the evidence index. Do not build on it.
- **hybrid-2** is a legacy test note. Keccak of a domain and a secret. Preview `926856bd…`. One key. Account `a` reused hybrid-1’s commitment. Not current.
- **Mode 1 is hybrid-3.** Compatibility baseline. Keccak-256 domain `qvitrn-hybrid-key3` plus Ed25519 in one circuit. Account names are free-form. Fungible, NFT, SFT, and data share that contract. Committee is the one key Midnight installs. Preview `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c`. Not redeployed.
- **Mode 2 is rev-3.** REV-shaped profile. Same families as Mode 1. Hash is Compact `persistentHash`, domain `qvitrn-rev-key3`, not Keccak. A Mode 1 commitment does not open it. One-key committee. Preview `7e676d25…`. Not an upgrade of Mode 1.
- **Grade 2** is the only grade. Two officers each open a Keccak preimage, domains `qvitrn-g2-*`, inside one mint proof. That is not dual control and not an institution. Fungible, with a supply cap. Preview `8d15ef41…`. Does not inherit Mode 1 or Hybrid-7.
- **hybrid-4** is experimental. Not compiled, not deployed. `hybrid4:deploy-gate` exits 2. Do not deploy it.
- **hybrid-4s** is a legacy measurement. Account id comes from `secret0`. Keccak account seed. Scheme word `ed25519`. One-key committee, not replaced. Preview `ca9d320d…` and `36b1f29b…`. Register and issue only.
- **hybrid-5** is legacy. Uses the hybrid-4s account. Committee is empty and cannot be changed. Preview `8b6b569d…`. A move to the same account is not refused. A self `sft-move` can increase a lot. Source stays as it is.
- **hybrid-6** is the locked rotating option for that address. Fungible, NFT, SFT, and data stay in one contract. A spend rotates the Keccak commitment. Committee is empty, so it cannot be re-keyed. Preview `58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df`. Register and issue 25 are indexed (run 48319799409). No spend was submitted on the published row. A hybrid-6 commitment does not open Hybrid-7.
- **Hybrid-7** is verifier agility. Not a new hash and not an edit of hybrid-6. Replace and rollback are a 2-of-3 committee. Holder state is preserved. Preview Step 1 is run [48933665960](https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48933665960), attempt 2, contract `0e08840588ea01fd61bbefbdcf12ecbf36d99f2a793808f588cde05f93af2659`. The 10 December live breakthrough is contract `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`. Preprod Hybrid-7 is a separate row (`4118b4ae…`, run `49395278106`). The approval registry records a hash. `enforcesVerifierKey` is false. It does not insert a verifier key by itself.
- **hybrid-8** is a note-commitment / nullifier prototype. Preview `a23fa62f…`. Exploratory. Not normative.
- **hybrid-9** is the rotating hybrid born under a 2-of-3 before any issue. Keccak-256 domain `qvitrn-hybrid-key9` plus Ed25519. Spend rotates. First address `9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e` (deploy 654042, handoff 654071). Second deployment (24 December envelope, not an edit) `08bd95c49056b9139f78ef873954e3d40571270f49547ab36dcdbdd6962f701e`.
- **hybrid-10** is hash-only. Rotating Keccak, no Ed25519. Preview `0bece586…`. Published so it is not confused with a hybrid.
- **token-1, nft-1, sft-et-1** are later single-family profiles. Fixed preimage. They do not rotate. They stay available.
- **exit-1** is a hash-lock receipt. Writes no balance. Not a hybrid and not a bridge.

---

## Profiles stay separate

One profile owns one contract, one evidence set, and one claim. A result on one profile does not make another profile ready. Historical sources are not edited to add a later feature.

| Profile | Where it stands | What it is not |
|---|---|---|
| hybrid-1 / hybrid-2 | Archived / legacy test notes. | Do not build on them. |
| Mode 1 / hybrid-3 | Preview `f125cd8d…`. Keccak `qvitrn-hybrid-key3` plus Ed25519. One-key. | Not a rotating profile. Not Hybrid-7. |
| Mode 2 / rev-3 | Preview `7e676d25…`. Compact `persistentHash`. | Not Keccak. Not a Mode 1 upgrade. |
| Grade 2 | Preview `8d15ef41…`. Two officer preimages in one mint. | Not dual control. Not an institution. |
| hybrid-4 | Not compiled. `hybrid4:deploy-gate` exits 2. | Not part of a new deployment. |
| hybrid-4s | Preview `ca9d320d…`. Register and issue only. One-key. | Not the current profile. |
| hybrid-5 | Preview `8b6b569d…`. Empty committee. | Self-move not refused on the live copy. |
| hybrid-6 | Preview `58cd0ce8…`. Empty committee. Register and issue 25. | Cannot be re-keyed. Not the token-1 envelope. |
| Hybrid-7 | Verifier agility. 10 Dec `96da9258…` and Step 1 `0e088405…`. Preprod `4118b4ae…`. | Not an edit of hybrid-6. Not token-1. Not mainnet. |
| hybrid-9 | Rotating + both checks + 2-of-3 before issue. `9b7d97f6…` and envelope `08bd95c4…`. | Not an edit of Hybrid-7 or hybrid-6. |
| hybrid-10 | Hash-only rotating fungible. `0bece586…`. | Not a hybrid. |
| token-1 | Preview `af84a5e8…` (burn not indexed). Preprod `b1a55cdb…` (issue + burn). | Does not rotate. Not Hybrid-7. |
| nft-1 | Preview `915fdc5d…`. Preprod `eafe1b44…`. | Not SFT. Not token-1. |
| sft-et-1 | Preview `33d10e68…`. Preprod `2956a31a…`. | An SFT result is not ET qualification. |

Published Mode 1 `keyOf` is `c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1`. A different contract, account, or domain does not produce it.

---

## Hybrid-6 rotation (the locked choice)

Hybrid-6, and only the published hybrid-6 row among the early locked profiles, rotates the commitment on spend in its source. It opens the current commitment and a different next commitment, checks Ed25519 over the intent, then stores the next commitment. An empty or reused next commitment is refused. Every move rejects the sender as recipient. `data-set` is minter-only. Deploy hash `4cb4b47cd2455a25ab7aba68c01fc3070e3d6a0e06b68eaad0d36e59aa3f0774`. Lock hash `7dc13e70a98873b18dc225283f197071066ad3ea8b45df1aecefaab2ebfb4e61`.

The committee is empty. It cannot take a later verifier. That is the explicit locked choice. A builder who wants no future admin picks this row and accepts that a proof-system upgrade will not reach it.

Token-1 version 1 does not do that. `nextSecret` on token-1 is unused. `issued` is lifetime minted. Burn does not reduce `issued` and does not free cap. Burn reduces the sender balance only.

---

## Hybrid-7 — the 10 December breakthrough (verifier agility)

On 10 December 2026 the live 2-of-3 at  
`96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`  
replaced its verifier keys. The application hash stayed  
`7b127b61390e6006f2980588f2af04678172b04c473967f894d988b634eae114`.  
Balances stayed. Rollback worked. A one-key committee was refused. An empty committee was refused. Runs 48614647270 and 48718620320.

The Step 1 Preview record is contract `0e08840588ea01fd61bbefbdcf12ecbf36d99f2a793808f588cde05f93af2659`, run 48933665960, attempt 2. Approval registry `cb7e2176478b40ac70ef7ac32e43298b2544dbb3c84b9acbf5f82c17e5ff13ee` records a hash. `enforcesVerifierKey` is false. It does not insert a verifier key. Preprod Hybrid-7 is `4118b4ae…`, deploy block 3844461, replace `00c05531…`, rollback `00481510…`, evidence `evidence/preprod-hybrid7.json`.

This contract was not edited on 24 December. A builder who selected only the 10 December Hybrid-7 contracts already has the 2-of-3. When Midnight upgrades the proof system or Compact can check a post-quantum maintenance signature, two of three seats can insert the new verifier. Holders are not reissued. Balances are not burned. Hybrid-7 does not need hybrid-9 to exist in order to take a future verifier.

On 24 December a new test contract `f29d194b6301264766f25e8279900ea9570406e1fcbf902a6aa21c38c965251b` repeated the idea against a saved old circuit. Deploy block 681177. Ed25519 pay of 5 at block 681214 (balance 0 → 5). Keccak pay verifier inserted at block 681240, tx `00d8d991…`. Verifier digest moved from `3aae2f55…` to `51daf293…`. Balance stayed 5. The already-proved old circuit was refused by the node: `Invalid Transaction: Custom error: 115`. Indexer re-read: three Schnorr seats, threshold 2, counter 2. Run [51592364150](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51592364150). This is not an edit of Hybrid-7.

---

## hybrid-9 — rotating hybrid born with the hatch (24 December work)

Source: `contracts/qvitrn-hybrid-9.compact`.

First address: `9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e`.  
Deploy block 654042. Handoff to 2-of-3 at block 654071, before any issue.  
register-minter 662602, issue of 25 at 662858, transfer of 10 at 663828 (commitment rotated; minter 15, holder 10), nft-mint 664578.  
Wrong secret refused by the circuit before a proof existed. Replay refused as node 244. Expired intent refused as node 228.

Second deployment (24 December envelope, not an edit of the first):  
`08bd95c49056b9139f78ef873954e3d40571270f49547ab36dcdbdd6962f701e`.  
Deploy block 682694, tx `000907f5…`. Handoff `000d3557…`.  
Indexer re-read the same evening: three Schnorr seats, threshold 2, counter 1.

| Call | Block | Transaction |
|---|---|---|
| register-minter | 682767 | `00937e2a30fc2fcdd34849a1c7c239a2b2ce7551dc741e036eccce7bd0c85937d2` |
| issue of 25 | 682844 | `00c8e1ab5fb24019e3d39bbca59ef0c148698a7e64fe7c06d3b2cbf2136a9cc3a2` |
| nft-mint | 682924 | `0013f5aa272cfbca008fbe889c5efaef6bc14df182d10a1de63a67fcf5feb620c3` |
| sft-mint | 683023 | `00299713e01d5950c5ce79c0b2d201c46d03c495a2233946f36d564de2ee86f5cc` |
| data-set | 683114 | `0084f0759078acde33dfc2976cc939df93107a9d8fab35e8b3f4e7bf5b4c28e853` |

Run [51617196388](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51617196388). Evidence `evidence/hybrid9-envelopes.json`. Record `ebaed95`.

hybrid-9 is the option for a builder who wants rotation on every spend, both checks, and the hatch from the first block, then a full asset envelope (fungible, NFT, SFT, data) under that hatch.

---

## Difference between the 10 December breakthrough and the 24 December work

| Question | 10 December (Hybrid-7) | 24 December (hybrid-9 + node-115 + 64-bit gate) |
|---|---|---|
| Primary claim | Verifier agility. Replace and rollback on a live 2-of-3. Balances and application hash stay. | Rotating spend under a 2-of-3 set before any issue, plus full asset envelope, plus node refusal of a saved old circuit, plus measured hash-approval costs. |
| Account behavior | Hybrid-4s account formula with hybrid-7 domains and Ed25519 gate. | Explicit rotation: open current Keccak commitment, check Ed25519, store a different next commitment. |
| Committee | 2-of-3 on the live contract. One-key and empty refused. | 2-of-3 set before first creating call. Indexer re-read confirms three Schnorr seats, threshold 2. |
| What it proves for migration | A governed contract can change its checker without stranding holders. | The same hatch exists on a profile that also rotates, and the node refuses an old circuit after a real swap (error 115). |
| Does it retire the other? | No. | No. Hybrid-7 remains the agility record. hybrid-9 is a different option. |
| Who should use it | Builder who wants the proven replace/rollback path and does not require rotation on every spend in the published Hybrid-7 row. | Builder who wants rotation + hatch + multi-asset envelope under the committee from day one. |

Both have the hatch. A free chain upgrade does not install a 2-of-3 by itself. Contracts that already have it (Hybrid-7 `96da9258…` / `0e088405…`, hybrid-9 `9b7d97f6…` / `08bd95c4…`) can take a later verifier. Contracts that do not (hybrid-6 empty, Mode 1 one-key) cannot.

---

## Hash-approval measurements (contract-level, not the committee)

A one-time Lamport-Keccak approval gate is not the committee and cannot authorize `VerifierKeyInsert`. It is the measured cost of a hash check inside a Compact circuit, and a building block for a later migrate circuit that does not want to depend on Schnorr.

| Bits | What was measured | Prover bytes | Peak RAM | On chain |
|---|---|---|---|---|
| 32 | Deploy, approve, bit17 / bit31 / tamper / reuse / replay refusals | — | — | `039fc60d…`, deploy 671460, approve 671830 |
| 64 | Keygen + deploy + approve + refusals | 704,690,870 | ~4.75 GiB | `d8d2ab53…`, deploy 680947, approve 681008, replay node 244. Run [51588033274](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51588033274) |
| 128 | Keygen only | 1,409,379,031 | 9.48 GiB | Not yet a submitted proof. Run [51402977272](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51402977272) |
| 256 | Keygen only, no swap | 2,818,756,165 | 14.76 GiB | Not yet a submitted proof. Run [51553406737](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51553406737) |

The compiler log does not print `k`. The size step is consistent with k 19 → 20 → 21. That is an inference. 32-bit and 64-bit on-chain passes are capacity and refusal tests. 128 message bits matches classical second-preimage strength for this relation. 256 is the width named for 128-bit quantum second-preimage strength. These numbers are what we hand the Compact team.

---

## Envelope and receipt (from the earlier draft, still accurate)

Public protocol names are not the strings the circuits hash. Domain map version 1 is in `docs/ASSET-ENVELOPE.md`.

Receipt version 1 is the label `qvitrn-receipt-v1`. It is not an asset-key domain. The independent client is `scripts/refclient/receipt.mjs`. It does not call a circuit. The hash is Keccak-256 of 16 raw 32-byte blocks, 512 bytes, with no length prefix.

Local fixture hashes:

| Family | Hash |
|---|---|
| fungible | `ef5ecadc8ade1237442d35c66ac22151418b1b863d94cb6f99632747f0b1cc3c` |
| nft | `c8141920060a17bda8bb15f12586bf692aecfcb57cc1ef60c84443b968aa397b` |
| sft | `5eb90ecede1e09b48c144c3ac54b1d39b1024686fdd4ff1b4352955228370df7` |
| et | `359a9a083929c77f5c7372db0b4e886eab1fd6ad171492caf591f646f453d754` |

The chain word in token-1, nft-1, and sft-et-1 is the constructor network name (not a Midnight kernel chain id). Preview token-1 `af84a5e8…` checks `preview`. Preprod token-1 `b1a55cdb…` checks `preprod`. The verifier word is `ed25519`.

ET lifecycle is `unregistered → active → retired`. Retention is `no-deletion`. Retirement is not deletion.

---

## Token-1, NFT-1, and SFT-ET-1 Preview evidence (unchanged rows)

These stay as published. The 24 December work did not edit them.

**token-1** `af84a5e83ee804e6d8c78bb1aa0f7ed7c8a7ac395c39ec014ba6ad620c6533ef`. Deploy block 510198, tx `0049a57a…`. Register (minter-a) 510874, register (holder-b) 510881, issue 510929, transfer 510941. Independent re-read: issued 10, cap 100, burned 0, minter-a balance 6 nonce 2, holder-b balance 4 nonce 0. Burn is not indexed on this address. Side-probe burn on fresh contract `01918bdf…` at block 514611 does not close this row. Preprod token-1 `b1a55cdb…` (run 49734027026) has issue and burn indexed separately.

**nft-1** `915fdc5da9c2d5f7497e352507e90b699554a5526553d576e37c2cb3209145b0`. Deploy block 510405. Three register, two createCollection, two mint, one transfer, blocks 510586–510644. Not SFT, not ET, not token-1.

**sft-et-1** `33d10e687610a82af42fa7d8e8ac1d2ea97f661f82698fb51379201a49e867fb`. Deploy block 511934. SFT register / mintLot / transferLot / closeLot indexed (blocks 511942–511991). ET registerType / putRecord / retireRecord indexed (blocks 511999–512017). An SFT result is not ET qualification. An ET result is not an SFT mint.

---

## Preprod suite and mechanism proofs

Preprod Hybrid-7 `4118b4ae…` (run 49395278106): replace `00c05531…`, rollback `00481510…`, balances preserved.  
Preprod suite run 49734027026: token-1 `b1a55cdb…` issue + burn, nft-1 `eafe1b44…`, sft-et-1 `2956a31a…`, fungible-1 `acd5bc20…`, nft-auth-1 `74c7bd3e…`, governance-1 `2b463b81…`. Testnet only.

Mechanism proofs (`evidence/three-gaps-preview.json`) include move-pin `c8e63dc6…` (calls `ed25519Verify`), reader-7 `91c9370f…` (unauthenticated record), continuity-pin `ac46d932…` (unauthenticated one-shot hash of Keel digest). These are not production authorization and do not modify frozen contracts.

Companion experiments (hybrid-8, exit-1, spend-pin, holder-exit / exit-book / exit-link, intent-pin, zk-bridge) are listed in the research note and the profile matrix. They do not change the normative rows.

---

## What no profile in this draft does

No ML-DSA check. No Pretzel check. No native lattice verifier. No allowance. No claim that the Ed25519 point or the Compact proof wrapper is post-quantum. No mainnet transaction. Not a third-party audit. Updating this text does not accept the proposal.

The durable account identity is already the Keccak-256 commitment. That is the part a quantum computer does not invert. The hatch is how a governed profile takes a later verifier without reissuing holders.

---

## User onboarding

A new tester does not deploy anything and does not send a transaction. Midnight Preview only. Do not paste a seed, a preimage, or a passphrase into an issue, a chat, or a log.

1. Install Node.js 22.6 or newer.
2. Clone the review repo and install.
3. Run the local tests.
4. Recompute the published `keyOf`.
5. Read the live Preview contracts. This is a read.
6. Open the desk. Send stays off until you deliberately run a separate Preview step.

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git && cd qvitrn-mode1
npm install
npm test
npm run keyof
npm run read-preview
npm run check-evidence
npm run hybrid4:deploy-gate
npm run desk
```

`npm test` sends nothing. `npm run keyof` must print `ok c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1`. `npm run read-preview` only reads `https://indexer.preview.midnight.network/api/v4/graphql`. `hybrid4:deploy-gate` exits 2. That is correct. Read the printed `check-evidence` line from the command you just ran. An older “found 80” or “found 111” line is not a new run.

Desk: <https://qvitrn-mode1-desk.netlify.app/> and <https://qvitrn-standard.netlify.app/>. Local desk is `npm run desk`, then open `http://127.0.0.1:8080/`.

Optional, still no transaction. Install Compact 0.37.0, then:

```sh
npm run test:circuits
```

A green `npm test` does not mean the circuits ran. The full path is [SETUP.md](https://github.com/BikramBiswas786/qvitrn-mode1/blob/main/SETUP.md). Steps 1 to 7 there send nothing.

Re-read any address (no key required):

```sh
curl -s -X POST https://indexer.preview.midnight.network/api/v4/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"query($a: HexEncoded!){ contract(address:$a){ address maintenanceAuthority { threshold counter committee { kind } } } }","variables":{"a":"ADDRESS"}}'
```

Addresses: Hybrid-7 breakthrough `96da9258…`, Step 1 `0e088405…`, hybrid-9 first `9b7d97f6…`, hybrid-9 envelope `08bd95c4…`, node-115 `f29d194b…`, 64-bit gate `d8d2ab53…`.

Custody rule for a Mode 1 spend, if you ever do one: the next secret is stored before the proof is broadcast. If that store fails, do not send. Loss of the next secret freezes the account. No issuer restore.

---

## How to read it

- Specification on the PR branch: `mips/mip-xxxx-post-quantum-hybrid-token.md`
- Sources: `contracts/qvitrn-hybrid-6.compact`, `contracts/qvitrn-hybrid-7.compact`, `contracts/qvitrn-hybrid-9.compact`, `contracts/qvitrn-token-1.compact`, `contracts/qvitrn-nft-1.compact`, `contracts/qvitrn-sft-et-1.compact`
- Receipt client: `scripts/refclient/receipt.mjs`
- Full research note (all profiles, purposes, 10 Dec vs 24 Dec): `docs/QVITRN-RESEARCH-NOTE-25-DEC.md`
- Catalog draft: `docs/MIP-462-Q-VITRN.md`

---

## Ask to the editors

Keep MIP-0013 as the custody standard. Consider this family as the asset-account standard beside it. They do not occupy the same seam.

When Compact can check a post-quantum maintenance signature, and when the proof system moves, the profiles that already have a 2-of-3 (Hybrid-7 at `96da9258…` and `0e088405…`, hybrid-9 at `9b7d97f6…` and `08bd95c4…`) can install the new verifier. Holders of those profiles are not reissued. Profiles that chose an empty committee (hybrid-6) stay locked.

The hash-approval table is the cost report. Acceptance of this proposal is an editor decision. Acceptance does not deploy mainnet and does not change Compact.
