## What this update is

Q-VITRN is a hybrid post-quantum asset and token standard. The post-quantum component is a blockchain-enforced Keccak-256 secret preimage. The compatibility gate is classical Ed25519. That pairing is not every circuit: Mode 1 and Hybrid-7 check both in one spend, while on token-1, nft-1, and sft-et-1, `register` checks both (and token-1 `authorizeMigration` checks the signature), whereas issue, transfer, burn, mint, and the other spend paths open the preimage and compare the verifier word `ed25519` without calling `ed25519Verify`. The secret is a witness and is not written. The Compact proof is an elliptic-curve zk-SNARK. Compact 0.37.0 (language 0.29.0) checks Ed25519. It has no `mlDsa65Verify` and no lattice verifier. This draft does not check ML-DSA-65 and does not specify Pretzel. A spend is not post-quantum end to end. The durable account identity is the Keccak-256 commitment, not the Ed25519 key: when a later host verifier ships, a 2-of-3 committee on a governed profile (such as Hybrid-7, not locked hybrid-6) replaces the verifier key while holder balances stay intact.

The text matches [qvitrn-mode1](https://github.com/BikramBiswas786/qvitrn-mode1) at `c35b37153fb1dea1f1d626f1cbdec31716845cb5`. This pull request does not vendor circuits, scripts, or run logs. The profile matrix is `docs/PROFILE-MATRIX.md` in that repository. This draft does not unfreeze it.

Withdrawn [#461](https://github.com/midnightntwrk/midnight-improvement-proposals/pull/461) named ML-DSA-65 as a balance rule. It is not this specification.

Status below is what the Midnight Preview indexer shows (with separate Midnight Preprod suite evidence in `evidence/preprod-suite.json`, run `49734027026`, Preview mechanism proofs in `evidence/three-gaps-preview.json`, the indexed 2-of-3 authorized reader/continuity pin `d14a2b39…` in `evidence/auth-pin-preview.json` at blocks `626600`/`626607`/`626922`/`627019`/`627138`, and the Preview Token-1 side-probe burn qualification `01918bdf…` at block `514611` in `evidence/side-probe-token1.json` — where original Preview `af84a5e8…` still has no indexed burn — cited in the specification). It is not mainnet and not acceptance of this proposal.

## How the names relate

Keccak and REV are two hashes, not two grades. There is no Grade 1, Grade 3, or Grade 4. The only grade row is Grade 2.

Where a profile is hybrid post-quantum, the post-quantum component is the Keccak-256 secret preimage. Ed25519 is the classical gate. The Compact proof is an elliptic-curve zk-SNARK, so a spend is not post-quantum end to end. Mode 2 is not a Keccak profile.

- hybrid-1 is an archived test note. Early hash lock. Not in the evidence index. Do not build on it.
- hybrid-2 is a legacy test note. Keccak of a domain and a secret. Preview `926856bd…`. One key. Account `a` reused hybrid-1's commitment. Not current.
- Mode 1 is hybrid-3. This is the compatibility baseline. Keccak-256 domain `qvitrn-hybrid-key3`, plus Ed25519, in one circuit. Account names are free-form. Fungible, NFT, SFT, and data share that contract. The committee is the one key Midnight installs. Preview `f125cd8d…`. It is not redeployed. It is not ML-DSA.
- Mode 2 is rev-3. This is the REV-shaped profile. Same families as Mode 1. The hash is Compact `persistentHash`, domain `qvitrn-rev-key3`, not Keccak. A Mode 1 commitment does not open it. One-key committee. Preview `7e676d25…`. It is not an upgrade of Mode 1.
- Grade 2 is the only grade. Two officers each open a Keccak preimage, domains `qvitrn-g2-*`, inside one mint proof. That is not dual control and not an institution. Fungible, with a supply cap. Preview `8d15ef41…`. It does not inherit Mode 1 or Hybrid-7.
- hybrid-4 is experimental. It is not compiled and not deployed. `hybrid4:deploy-gate` exits 2. Do not deploy it.
- hybrid-4s is a legacy measurement. The account id comes from `secret0`. Keccak account seed. Scheme word `ed25519`. One-key committee, not replaced. Preview `ca9d320d…` and `36b1f29b…`. Register and issue only.
- hybrid-5 is legacy. It uses the hybrid-4s account. The committee is empty and cannot be changed. Preview `8b6b569d…`. A move to the same account is not refused. A self `sft-move` can increase a lot. The source stays as it is.
- hybrid-6 is the locked Preview profile for that address. Fungible, NFT, SFT, and data stay in one contract. A spend rotates the Keccak commitment. The committee is empty, so it cannot be re-keyed. Preview `58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df`. Register and issue 25 are indexed (run 48319799409). No spend was submitted. A hybrid-6 commitment does not open Hybrid-7. It is not the token-1 envelope.
- Hybrid-7 is verifier agility **and** an asset envelope on the same contract. Source `contracts/qvitrn-hybrid-7.compact`. It is not a new hash and not an edit of hybrid-6. Fungible, NFT, SFT, and data live on that one contract. Replace and rollback are a 2-of-3 committee. Holder state is preserved. Preview rehearsal contract `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`, run [48614647270](https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270), evidence `evidence/rehearsal.json`. Preview Step 1 record is run [48933665960](https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48933665960), attempt 2, contract `0e08840588ea01fd61bbefbdcf12ecbf36d99f2a793808f588cde05f93af2659`. Preprod Hybrid-7 is a separate row (`4118b4ae33b7092e817143d19490154e5f6f893f31ba1b0fc2c0dcdc0a446d4d`, run `49395278106`, replace `00c05531…`, rollback `00481510…`, balances preserved). The approval registry records a hash. `enforcesVerifierKey` is false. It does not insert a verifier key by itself.
- **hybrid-7b** is the other Hybrid-7 circuit, `contracts/qvitrn-hybrid-7b.compact`. Same profile name, same call interface, same ledger layout. The rehearsal records one extra witness constraint in `register`, `spend`, and `exit`. It is the verifier the committee inserted, then rolled back. It is not a new profile, not a new address, and not an edit of hybrid-6. A hybrid-6 commitment does not open it. Account id stays the hybrid-4s formula (`qvitrn-account-seed4` / `qvitrn-account4`).
- **hybrid-9** is a later profile, not a Hybrid-7 edit and not hybrid-7b. It keeps the hybrid-7 account formula and uses domain `qvitrn-hybrid-key9`, so a Hybrid-7 commitment does not spend it. It rotates the commitment on spend and sets a 2-of-3 before any issue. First address `9b7d97f6…`. The 24 December envelope is a second deployment, `08bd95c4…`.
- **hybrid-10** is hash-only. It rotates and does not check Ed25519. Preview `0bece586…`. Not a hybrid.
- token-1 is a later fungible profile, version 1. One Preview deployment, block 510198. Register, issue, and transfer are indexed. Burn is not indexed. It is not Hybrid-7 and it is not a grade.
- nft-1 is a later collection profile, version 1. One Preview deployment, block 510405. Mint and one transfer are indexed. It is not token-1, SFT, or ET.
- sft-et-1 is a later companion contract, version 1. One Preview deployment, block 511934. SFT lots and expressed-term records are separate claims on that contract. No second deploy.

## Profiles stay separate

One profile owns one contract, one evidence set, and one claim. A result on one profile does not make another profile ready. Historical sources are not edited to add a later feature.

| Profile | Where it stands | What it is not |
|---|---|---|
| Mode 1 / hybrid-3 | Preview `f125cd8d…`. Keccak `qvitrn-hybrid-key3` plus Ed25519. One-key committee. | Not ML-DSA. Not post-quantum end to end. |
| Mode 2 / rev-3 | Preview `7e676d25…`. REV-shaped. Compact `persistentHash` (`qvitrn-rev-key3`). | Not Keccak. Not a Mode 1 upgrade. |
| Grade 2 | Preview `8d15ef41…`. Two officer preimages in one mint proof. | Not dual control. Not an institution. |
| hybrid-4 | Not compiled. Not deployed. `hybrid4:deploy-gate` exits 2. | Not part of a new deployment. |
| hybrid-4s | Preview `ca9d320d…` and `36b1f29b…`. Register and issue only. One-key committee. | Not the current profile. |
| hybrid-5 | Preview `8b6b569d…`. Empty committee. | `nft-move`, `sft-move`, and `data-move` do not reject the same account. A self `sft-move` can increase a lot. Source is not edited. |
| hybrid-6 | Preview `58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df`. Empty committee before issue. Register and issue 25 are indexed (run 48319799409). | Cannot be re-keyed. No spend was submitted. Not the token-1 envelope. |
| Hybrid-7 | Envelope plus agility. Preview rehearsal `96da9258…` (run 48614647270): register, issue, transfer, nft-mint, sft-mint, data-set, then replace and rollback. Step 1 `0e088405…`. Preprod `4118b4ae…`. | Not an edit of hybrid-6. Not token-1. Not mainnet. |
| hybrid-7b | Same Hybrid-7 interface. The variant verifier used in the rehearsal replace, then rolled back to hybrid-7. | Not a separate deployed profile. Not hybrid-9. |
| hybrid-9 | Rotating Keccak plus Ed25519. 2-of-3 before issue. `9b7d97f6…` and 24 December envelope `08bd95c4…`. | Not an edit of Hybrid-7 or of `9b7d97f6…`. |
| hybrid-10 | Hash-only rotation. Preview `0bece586…`. | Not a hybrid. |
| token-1 | Version 1. One Preview deploy, block 510198, contract `af84a5e83ee804e6d8c78bb1aa0f7ed7c8a7ac395c39ec014ba6ad620c6533ef`. Register, issue, and transfer indexed. | Burn not indexed. Not full operation qualification. Does not rotate `nextSecret`. Not Hybrid-7. |
| nft-1 | Version 1. One Preview deploy, block 510405, contract `915fdc5da9c2d5f7497e352507e90b699554a5526553d576e37c2cb3209145b0`. Mint and one transfer indexed. | Not SFT. Not ET. Not token-1. |
| sft-et-1 | Version 1. One Preview deploy, block 511934, contract `33d10e687610a82af42fa7d8e8ac1d2ea97f661f82698fb51379201a49e867fb`. SFT close and ET retire are indexed on that contract. | Not a second deploy. An SFT result is not ET qualification. An ET result is not an SFT mint. |
| governance-1 | Local experiment. | Not the envelope governance domain. Two keys are not an institution. |

Published Mode 1 `keyOf` is `c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1`. A different contract, account, or domain does not produce it. Published Mode 2 SHA-256 vector is `8d050c138f0a1efbbcbdb993ad82ac343eafb95379bf095fa8d5b8f44b764f6b`.

Hybrid-6 rotates the commitment on spend, and then its empty committee locks it. It is not the only profile that rotates. hybrid-9 and hybrid-10 also rotate, on their own addresses. Hybrid-7's published rehearsal is the envelope plus the verifier swap, not a claim that only hybrid-6 can rotate. Hybrid-6 opens the current commitment and a different next commitment, checks Ed25519 over the intent, then stores the next commitment. An empty or reused next commitment is refused. Every move rejects the sender as recipient. `data-set` is minter-only. Deploy hash `4cb4b47cd2455a25ab7aba68c01fc3070e3d6a0e06b68eaad0d36e59aa3f0774`. Lock hash `7dc13e70a98873b18dc225283f197071066ad3ea8b45df1aecefaab2ebfb4e61`.

Token-1 version 1 does not do that. `nextSecret` on token-1 is unused. `issued` is lifetime minted. Burn does not reduce `issued` and does not free cap. Burn reduces the sender balance only. A self-transfer is refused. The recipient must already be registered. A zero amount is refused. The balance label is `qvitrn-token-1-bal`, not a hybrid-6 domain.

## Hybrid-7 and hybrid-7b

These are two circuits of one profile. They are not two standards.

| | hybrid-7 | hybrid-7b |
|---|---|---|
| Source | `contracts/qvitrn-hybrid-7.compact` | `contracts/qvitrn-hybrid-7b.compact` |
| What it is | The circuit the rehearsal deployed, and the circuit it rolled back to | The variant verifier the 2-of-3 inserted |
| Interface | register, spend, exit, and the asset calls (issue, transfer, nft, sft, data) | Same arguments. Same ledger layout |
| Difference recorded in the rehearsal | Baseline verifier | One extra witness constraint in `register`, `spend`, and `exit` |
| Address | The live contract `96da9258…`. Not a second address | Not its own deployment. It is a verifier on `96da9258…` |
| Client follow in the rehearsal | `rolledBack`: `qvitrn-hybrid-7` | `replaced`: `qvitrn-hybrid-7b` |

hybrid-9 is not this pair. hybrid-9 is a new contract. It uses the hybrid-7 account formula and a different key domain, so a Hybrid-7 commitment does not spend it. It rotates on every spend. hybrid-7b does not.

## Hybrid-7 rehearsal (envelope, then the swap)

This is the governed rehearsal. Evidence `evidence/rehearsal.json`. Run [48614647270](https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270). Contract `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`. Deploy `00622761…`, block 484487. Handoff `00b05da5…`. Application hash stayed `7b127b61390e6006f2980588f2af04678172b04c473967f894d988b634eae114`. Compact 0.37.0. Proof server `midnightntwrk/proof-server:9.0.2`.

The envelope ran first, on hybrid-7, before any verifier change.

| Step | What indexed | Transaction |
|---|---|---|
| register minter | pass | `002eb5b9…` |
| register holder | pass | `00cecb08…` |
| issue | balance 100 | `0021faa0…` |
| transfer | balance 90 | `00e2905a…` |
| nft-mint | balance stayed 90 | `0006c1b2…` |
| sft-mint | balance stayed 90 | `000057bf…` |
| data-set | balance stayed 90 | `002925b8…` |
| transfer on the new artifacts (after replace) | balance 89 | `0083f62f…` |
| transfer after rollback | balance 88 | `0092703c…` |

Then the agility steps, same contract:

| Step | Result |
|---|---|
| one-key committee | refused by the node, custom error 136. Not included. |
| replace | tx `00aa4a28aba8baa29da999871e9cf3fb0f6d4fd0c55a18486169fa8a45c6d86ea2`. Client followed to hybrid-7b. |
| verify after | application hash unchanged. |
| rollback | tx `005447895a7ad5aff2a661ccde71e130b332aa90ed4246520aeeaa837076e2a3cc`. Client followed back to hybrid-7. State after the replace was still there. |
| authority rotation | tx `00da1ac1…`. Length 3, threshold 2, counter 4. |
| empty committee | a contrast address `ac1a5846…` refused, custom error 134. |

That is the difference inside Hybrid-7. The envelope (fungible, NFT, SFT, data) and the hatch (replace to 7b, rollback to 7) are one rehearsal, one address, one application hash. Holder balances moved only when a spend was accepted. They did not reset when the verifier changed.

Step 1, contract `0e088405…`, run 48933665960, is the later Preview record of the same profile. It is not a replacement of `96da9258…`. The approval registry `cb7e2176…` records a hash. `enforcesVerifierKey` is false.

## 24 December rehearsals

These are new contracts. They do not edit `96da9258…`, `0e088405…`, hybrid-6, token-1, nft-1, or sft-et-1.

**Old-circuit refusal.** Contract `f29d194b6301264766f25e8279900ea9570406e1fcbf902a6aa21c38c965251b`. Deploy block 681177, tx `00c9e241…`. Ed25519 pay of 5 at block 681214 (balance 0 to 5). Keccak pay verifier inserted at block 681240, tx `00d8d991…`. Verifier digest moved from `3aae2f55…` to `51daf293…`. Balance stayed 5. The saved old circuit was refused by the node: `Invalid Transaction: Custom error: 115`. Indexer re-read: three Schnorr seats, threshold 2, counter 2. Run [51592364150](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51592364150). Evidence `evidence/old-circuit-node-refusal.json`. This repeats the Hybrid-7 idea (swap, balance stays, old circuit dies) on a fresh address. It is not the Hybrid-7 rehearsal and not hybrid-7b.

**64-bit hash approval.** Contract `d8d2ab53eeca28a57d033e6b69a933e4e46e8135521018eec6e64a4a687650e1`. Deploy block 680947, tx `00eae498…`. Approve block 681008, tx `007dd4e0…`. Wrong signature, tamper, and key reuse refused before a proof. Replay refused by the node as custom error 244. Prover 704,690,870 bytes. Run [51588033274](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51588033274). The 32-bit sibling is `039fc60d…` (deploy 671460, approve 671830). Slot 17 fails `bit17` and slot 31 fails `bit31`. This is a contract-level gate. It is not the committee and it does not authorize `VerifierKeyInsert`.

**hybrid-9 envelope, second deployment.** Not an edit of `9b7d97f6…`. Contract `08bd95c49056b9139f78ef873954e3d40571270f49547ab36dcdbdd6962f701e`. Deploy block 682694, tx `000907f5…`. Handoff `000d3557…`. Indexer: three Schnorr seats, threshold 2, counter 1. Run [51617196388](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51617196388). Evidence `evidence/hybrid9-envelopes.json`.

| Call | Block | Transaction |
|---|---|---|
| register-minter | 682767 | `00937e2a30fc2fcdd34849a1c7c239a2b2ce7551dc741e036eccce7bd0c85937d2` |
| issue of 25 | 682844 | `00c8e1ab5fb24019e3d39bbca59ef0c148698a7e64fe7c06d3b2cbf2136a9cc3a2` |
| nft-mint | 682924 | `0013f5aa272cfbca008fbe889c5efaef6bc14df182d10a1de63a67fcf5feb620c3` |
| sft-mint | 683023 | `00299713e01d5950c5ce79c0b2d201c46d03c495a2233946f36d564de2ee86f5cc` |
| data-set | 683114 | `0084f0759078acde33dfc2976cc939df93107a9d8fab35e8b3f4e7bf5b4c28e853` |

The first hybrid-9 address `9b7d97f6…` stays the 22 December record: deploy 654042, 2-of-3 at 654071 before any issue, then register, issue of 25, transfer of 10 with the commitment rotated, nft-mint. Wrong secret refused before a proof. Replay 244. Expired intent 228.

**Keygen costs, no chain proof at these widths.** 128 bits: prover 1,409,379,031 bytes, peak 9.48 GiB, run [51402977272](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51402977272). 256 bits: prover 2,818,756,165 bytes, peak 14.76 GiB, no swap, run [51553406737](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51553406737). The on-chain proof with refusals is the 64-bit gate above.

## What the three envelopes are

| Envelope | Address | What a builder gets | What it is not |
|---|---|---|---|
| Hybrid-7 on `96da9258…` | one contract | Fungible, NFT, SFT, and data, then a live replace to hybrid-7b and a rollback to hybrid-7. Balances stayed through the swap (100, then 90, then 89, then 88 only because later spends succeeded). | Not hybrid-9. Not a second profile. |
| hybrid-7b | a verifier on that same contract | The variant circuit the committee can install without a new address. | Not its own token. Not a replacement of the Hybrid-7 row. |
| hybrid-9 `9b7d97f6…` and `08bd95c4…` | new contracts | Rotation of the Keccak commitment, both checks, 2-of-3 before the first coin, then the same four asset calls. | Not an edit of `96da9258…`. A Hybrid-7 commitment does not spend it. |

If a builder selected only the 10 December Hybrid-7 contract, they already have both the envelope and the hatch. hybrid-7b is how that hatch was exercised. hybrid-9 is the later option for a profile that also rotates the commitment. Neither retires the other.

## Envelope and receipt

Public protocol names are not the strings the circuits hash. Domain map version 1, in `docs/ASSET-ENVELOPE.md`, is:

| Public name | Circuit label | State |
|---|---|---|
| `qvitrn-asset-fungible` | `qvitrn-token-1-bal` | Preview, token-1 |
| `qvitrn-asset-nft` | `qvitrn-nft-1-token` | Preview, nft-1 |
| `qvitrn-asset-sft` | `qvitrn-sft-et-1-lot` | Preview, sft-et-1 |
| `qvitrn-asset-et` | `qvitrn-sft-et-1-rec` | Preview, same contract |
| `qvitrn-asset-governance` | none | no circuit |
| `qvitrn-asset-migration` | none | no circuit |
| `qvitrn-asset-verifier` | none | no circuit |

`qvitrn-fungible-1-bal` and `qvitrn-sft-et-1-lotid` are circuit labels. They are not public names. Those labels are not renamed.

Receipt version 1 is the label `qvitrn-receipt-v1`. It is not an asset-key domain. The independent client is `scripts/refclient/receipt.mjs`. It does not call a circuit. The hash is Keccak-256 of 16 raw 32-byte blocks, 512 bytes, with no length prefix.

Block 0 is the label. The next fifteen, in order, are: protocol, profile, version, chain, contract, issuer, family, asset, collection, object, schema, holder, state, nonce, verifier. Version, schema, and nonce are `wordOf(n)`, which is Keccak-256 of `n` as 8 little-endian bytes. `wordOf(25)` is `545bd83f11ea144bbad616cbd6b3b7bdc1bce29111f4d03e2c9b894750ed57ea`. Collection is empty for fungible and for ET. Changing any block changes the hash. A receipt for one family or one profile does not authorize another.

Local fixture hashes, from the client and the three `receiptOf` circuits:

| Family | Hash |
|---|---|
| fungible | `ef5ecadc8ade1237442d35c66ac22151418b1b863d94cb6f99632747f0b1cc3c` |
| nft | `c8141920060a17bda8bb15f12586bf692aecfcb57cc1ef60c84443b968aa397b` |
| sft | `5eb90ecede1e09b48c144c3ac54b1d39b1024686fdd4ff1b4352955228370df7` |
| et | `359a9a083929c77f5c7372db0b4e886eab1fd6ad171492caf591f646f453d754` |

The chain word in token-1, nft-1, and sft-et-1 is the constructor network name (not a Midnight kernel chain id): Preview token-1 `af84a5e8…` checks `preview`, and Preprod token-1 `b1a55cdb…` (run `49734027026`) checks `preprod`. The verifier word is `ed25519`.

ET lifecycle is `unregistered → active → retired`. Retention is `no-deletion`. Retirement is not deletion. A record is not a lot and not a bearer asset.

## Preview evidence boundary

| Evidence | Stops at |
|---|---|
| Hybrid-7 run 48933665960 | Governed verifier replacement and rollback, refusal of an available old verifier, preserved holder state, and inspectable transactions. Contract `0e08840588ea01fd61bbefbdcf12ecbf36d99f2a793808f588cde05f93af2659`. Approval registry `cb7e2176478b40ac70ef7ac32e43298b2544dbb3c84b9acbf5f82c17e5ff13ee` records a hash. `enforcesVerifierKey` is false. It does not insert a verifier key. |
| Older side-note registry | `a4d144be06ed8d243b29cff83d5fc59bcf3c984d6b7f2e7cfb92653020a161be`. Deploy `00b83173d044612d1f1debf99aafbc86a0b2743ee0f7ee1293d125fdb1d444d243` block 496044. Approve `0034b58aa74fbb3ffdcf212f3ac0617fce03689cfb50f7f059e487e71a1d72a54b` block 496052. Not the Hybrid-7 Step 1 contract. |
| Hybrid-6 `58cd0ce8…` | Empty committee, register, and issue 25. Not a spend. Not token-1. |
| Mode 1, Mode 2, Grade 2, hybrid-4s, hybrid-5 | Their own indexed rows only. |
| token-1 | One Preview deploy, block 510198. Register, issue, and transfer indexed. Burn not indexed. Not full operation qualification. |
| nft-1 | One Preview deploy, block 510405. Mint and one transfer indexed. Not SFT, ET, or token-1. |
| sft-et-1 | One Preview deploy, block 511934. SFT close and ET retire indexed on that contract. An SFT result is not ET qualification. |
| receipt version 1 | Local fixture hashes. Not a Preview transaction. |
| Preview mechanism proofs (`evidence/three-gaps-preview.json`) | `move-pin` (`c8e63dc6…`) calls `ed25519Verify`; `reader-7.record` (`91c9370f…`) and `continuity-pin.bind` (`ac46d932…`) take no signature and are mechanism proofs, not authorization. |
| Preprod suite (`evidence/preprod-suite.json`, run `49734027026`) | Separate Midnight Preprod testnet rows (`token-1` `b1a55cdb…` issue + burn, `nft-1`, `sft-et-1`, `fungible-1`, `nft-auth-1`, `governance-1`, plus Hybrid-7 `4118b4ae…`). Testnet only, not mainnet. |

| Hybrid-7 rehearsal `96da9258…` | Envelope (register through data-set) then replace to hybrid-7b and rollback to hybrid-7. Run 48614647270. Application hash unchanged. Not Step 1. |
| 24 December node refusal `f29d194b…` | Swap, balance stayed 5, old circuit refused as 115. Not Hybrid-7. |
| 24 December hybrid-9 envelope `08bd95c4…` | Five indexed asset calls under a 2-of-3. Not an edit of `9b7d97f6…` or of Hybrid-7. |
| 64-bit hash gate `d8d2ab53…` | Approve plus refusals. Not a committee. |

Step 1 record: `biswasbikram016/qvitrn-prove-run`, `evidence/step1-release-manifest.json`.


A conforming Hybrid-7 deployment uses a 2-of-3 committee for replace and rollback. A one-key committee is not that rule. An empty hybrid-6 committee cannot be re-keyed. Midnight may install one Schnorr key at deploy. Until a governed committee replaces it, that key can replace verifier keys. Already-deployed one-key addresses are not locked by this draft and are not redeployed by it.

## Token-1 Preview

One deployment, no second deploy.

| Item | Value |
|---|---|
| Contract | `af84a5e83ee804e6d8c78bb1aa0f7ed7c8a7ac395c39ec014ba6ad620c6533ef` |
| Deploy tx | `0049a57adea5afcb452325d98692424ecfe0df7e633def4329119070be1b9e788d` |
| Block | 510198 |
| Indexer hash | `b5f43a0d88a8c414204d73131a6436a2f34034779a450cb55b86c4c4f02dfc9d` |
| Action | ContractDeploy |
| Manifest | `docs/step8-token1-manifest.json` |

Indexed calls on that contract:

| Call | Block |
|---|---|
| register (minter-a) | 510874 |
| register (holder-b) | 510881 |
| issue | 510929 |
| transfer | 510941 |

Independent re-read: issued 10, cap 100, burned 0, minter-a balance 6 nonce 2, holder-b balance 4 nonce 0.

Burn is not indexed. The Keccak preimage used at register is not on the machine that holds this record, so a burn was not sent. A second Token-1 deploy was not made. This is not full Token-1 operation qualification.

Wrong-profile, wrong-family, wrong-chain, wrong-contract, wrong-issuer, wrong-verifier, zero-amount, self-transfer, unregistered-recipient, stale-state, and replay refusals were observed by the operator and were not submitted. They are not indexer records.

## NFT-1 Preview

Complete for NFT only. One deployment, no second deploy.

| Item | Value |
|---|---|
| Contract | `915fdc5da9c2d5f7497e352507e90b699554a5526553d576e37c2cb3209145b0` |
| Deploy tx | `00843945f07951617801f72d3ff1e4b23fe2087d562e1e0bde556b5f661307a591` |
| Block | 510405 |
| Manifest commit | `9935d33` on `step9-nft-preview` |

Indexed calls: three `register`, two `createCollection`, two `mint`, one `transfer`, blocks 510586 through 510644.

At block 510634, collection A token 1 was `owner-a` and collection B token 1 was `owner-b`. At block 510644, collection A token 1 was `owner-b` and collection B token 1 was still `owner-b`. Wrong-collection, stale, replayed-nonce, bad-preimage, and fungible-family calls were refused and were not submitted. This is not SFT, not ET, and not Token-1.

## SFT lots on `qvitrn-sft-et-1`

Complete for semi-fungible lots. One deployment, no second deploy. Indexed operations, collection isolation, close, and refusals that were not submitted.

| Item | Value |
|---|---|
| Contract | `33d10e687610a82af42fa7d8e8ac1d2ea97f661f82698fb51379201a49e867fb` |
| Deploy tx | `00bfba5b716f4f5a7256869fad4062856493347eb53bd7c6e8694c8396c4d8f660` |
| Block | 511934 |
| Indexer hash | `4cb2dd2ebe3fccb818e79f0e817e339a6fa7fd121830a45accb2aee379fe8817` |
| Action | ContractDeploy |
| Source commit | `27af64fb5a2644aeac6c7c799d4050827e0ef545` |
| Source sha256 | `8764482df77e2998b76f3b8bf0e791b85e0ea21b398ae1586ed65641c4655cc6` |
| Manifest | `docs/step10-sft-manifest.json` at `ad316bb` on `step8c-token1` |

| Call | Block | Lookup identifier | Indexer hash |
|---|---|---|---|
| register | 511942 | `00727d599b98b20fbc97c08266f77eb82b696a7426007a02c304bd68f71962d394` | `17f1cda5adcc2ce73d81de4d9b9988d7bb15cdabbbaaf66dcea17d331520f325` |
| register | 511949 | `00d22e4f918d6e413d804d8b7404bfa7050f6ab6ec28f7cd6a1521df06e5be90ba` | `a3de597dbac0371dbd44e4ea31ce8d0ba442d8df028d149b279a5524a82c201f` |
| mintLot | 511960 | `006a65c88fb4e45399c848c676c08fe21f223d205e28db4a068cf7a3fba413e5ad` | `2072a86762a19503ed84265bb76dacd5af3f86108d714b4a941c56b696538dba` |
| mintLot | 511969 | `000314d53fc557bd0dbf7c67f3530ae388cf3eb04faeecb99cc9c98d821f09474e` | `ad3ca06c7dbc2cc9aa65c5c393035cab887f564c4985381a249a95aed81231fd` |
| transferLot | 511982 | `001f95b19c21d944d17e02001f01d1342e5a338a08470da6956e1216e58d5399ef` | `12a40b909be39095e5c6aa336fb4db1f521108e2930aa4deeddb2e030288aaa9` |
| closeLot | 511991 | `00d24f5305f0a80bebc5970da27f793c2eef2b6bb9cc565edf245e8ee4bc040cae` | `038044ccd0a8bc2de1e0a1043df08f47204ee1f7d3f6e9edfe6f43debf6f03d8` |

At the transfer block, collection A token 1 was 7 on the registrar and 3 on the recipient, and collection B token 1 was still 4. Closing collection A then refused another mint and another transfer. Collection B stayed open. Zero amount, token 0, the wrong family, chain, contract, issuer, protocol, and verifier, stale state, replay, the wrong secret, an unregistered holder, a short transfer, a same-account transfer, and an unregistered recipient were refused and were not submitted. This is not ET qualification and not Token-1.

Independent indexer re-read of this contract shows one `ContractDeploy` and the calls above. No second deploy.

## Expressed terms on the same contract

Complete for ET records. No second deployment. Same contract as the SFT section.

| Call | Block | Lookup identifier | Indexer hash |
|---|---|---|---|
| registerType | 511999 | `00a854dbcf76c6c71d9498eb085f6082d1038fe4abb9eea512387999b767cc0e16` | `5024855b08d7dca0072c3506c6cb890dde057c222dbff6e1fa48909fea684ead` |
| putRecord | 512008 | `00c27f1015668b29d4a3da7859139cf0cc8e041af4f8706f18ea788df482ae69c7` | `226d0a0ea1a0112bcdf8c065548e9f968d512ed3a205515d73e6dbc19e3655b4` |
| retireRecord | 512017 | `0083c2054d7470462d36b58cc6b4a99642086bcd18812d25301347c4cae95521e3` | `92ba68b16f99d53b41743c502a34f65ef1f829dc0dabd6c6fe3a3f1a8fabeecc` |

A type was registered, one metadata commitment was stored, a second use of that commitment was refused, `moveRecord` was refused, and the record was retired. After retirement the lots were still 7, 3, and 4, and collection A stayed closed. Manifest `docs/step11-et-manifest.json` at `ad316bb` on `step8c-token1`. This is not an SFT mint and not Token-1.

## Midnight Preprod Suite & Preprod Hybrid-7

Separate Midnight Preprod testnet evidence (`evidence/preprod-suite.json`, run `49734027026`, and `evidence/preprod-hybrid7.json`, run `49395278106`). Preprod contracts check the constructor network word `preprod` (a `preview` word is refused).

| Profile | Preprod Contract | Indexed Operations & Scope |
|---|---|---|
| Hybrid-7 | `4118b4ae33b7092e817143d19490154e5f6f893f31ba1b0fc2c0dcdc0a446d4d` | Run `49395278106`; 2-of-3 committee verifier replace (`00c05531…`) and rollback (`00481510…`); holder balances preserved. Not ML-DSA, not mainnet. |
| token-1 | `b1a55cdb…` | Run `49734027026`; constructor word `preprod`; **issue and burn** indexed. |
| nft-1 | `eafe1b44…` | Run `49734027026`; collection-scoped NFT operations indexed on Preprod. |
| sft-et-1 | `2956a31a…` | Run `49734027026`; SFT lot and ET lifecycle operations indexed on Preprod. |
| fungible-1 / nft-auth-1 / governance-1 | `acd5bc20…` / `74c7bd3e…` / `2b463b81…` | Run `49734027026`; companion Preprod suite rows in `evidence/preprod-suite.json`. |

## Preview Mechanism Proofs (`evidence/three-gaps-preview.json`)

These Preview contracts are **mechanism proofs, not production authorization**:

| Contract | Address | Observed Indexed State & Limits |
|---|---|---|
| `move-pin` | `c8e63dc6…` | Calls `ed25519Verify` on `issue` (block `621754`), `transfer` (block `621812`), and `burn` (block `621884`). |
| `reader-7` | `91c9370f…` | `record` is **unauthenticated** (no Ed25519 check, no hash lock). Not production authorization. |
| `reader-link` | `c7454391…` | Admitted receipt `9198f9c7…` at block `622764` via `stored`; still 1-of-1. Block `622797` re-key was a 2-of-3 `VerifierKeyRemove` + `VerifierKeyInsert` of the same compiled key (`d88ff499…`, counter `1 -> 2`), with no `stored` call after replace. Not an authorized Hybrid-7 exit. |
| `continuity-pin` | `ac46d932…` | `bind` at block `622900` is an **unauthenticated** one-shot hash of Keel digest `faaffac2…` and Cardano Preprod tx `d35a603d…` (block `5543207`). Does not verify a Cardano, Mithril, or RISC Zero proof; still 1-of-1. Signed shield remains `d4f43d24…`. |

## Companion Preview Experiments (Non-Normative Reference)

The reference repository (`BikramBiswas786/qvitrn-mode1`) also records exploratory Midnight Preview contracts outside the normative MIP profile matrix (`Mode 1`/`2`, `Grade 2`, `hybrid-1`–`7`, `token-1`, `nft-1`, `sft-et-1`). They do not modify any frozen contract or normative requirement in this MIP, and are listed here for reviewer completeness:

| Contract | Preview Address | Evidence File | Scope (Non-Normative) |
| --- | --- | --- | --- |
| `qvitrn-hybrid-8` | `a23fa62f3ed27ef8be872024d5ee19b5060bfc794a5f51be085a605c16b21591` | `evidence/hybrid8-preview.json` | Note-commitment (`cm`) and nullifier (`nf`) prototype with atomic spend rotation and constructor-pinned `ed25519Verify` minter (deploy `00ecef6a…`, mint `00363011…`, block `595849`) |
| `qvitrn-exit-1` | `3f2287d297fd78526404362eefdc186b7805797a5b55f13b9e67e80b38f7afbd` | `evidence/exit1-preview.json` | 2-of-3 committee hash lock storing Keel digest `faaffac2…` (block `611045`) |
| `qvitrn-spend-pin` | `f06f745fcf290aa8f980ad13a848278d15672b90b10e4e9779894a27587b0d84` | `evidence/spend-pin-preview.json`, `evidence/spend-pin-committee.json` | Fresh 2-of-3 committee handoff, registration, and indexed spend (block `616188`) |
| `holder-exit` / `exit-book` / `exit-link` | `983782f0…` / `41c953aa…` / `dfd6d9f2…` | `evidence/gap-close-preview.json` | Cross-contract holder-exit and `admitFrom` proof (`qvitrn-hybrid-exit7`, blocks `620962`–`621391`) |
| `intent-pin` | `a44783ba…` | `evidence/gap-close-preview.json`, `evidence/unified-crosschain-receipt.json` | Packed 13-word cross-chain intent commitment and 2-of-3 verifier key rotation (blocks `621932`–`621966`) |
| `zk-bridge` | `d5b269810c1c7cad7d1642bba8a5958e0e30c640dd2baafa75495c6a352a1215` | `evidence/zk-bridge-preview.json` | `attest` storing RISC Zero journal `f503313e…` (Compact 0.37.0 does not verify RISC Zero receipts on chain) |

## How people build on this

Three kinds of reader. They do not do the same job.

**A community member or a holder** does not deploy and does not send. They open the desk, recompute `keyOf`, and read the Preview indexer. That is enough to see that a contract exists, that a 2-of-3 is seated, and that a spend or a refusal is a real transaction hash. No seed goes in a chat, an issue, or a log.

**An application developer** picks one published profile and integrates that profile's domain. They do not edit a deployed contract to add a later feature. A new behavior is a new address. Mode 1 (`f125cd8d…`) is the compatibility baseline if a wallet already speaks it. Hybrid-7 (`96da9258…` for the rehearsal, `0e088405…` for the Step 1 record) is the contract that already ran fungible, NFT, SFT, and data, then swapped its verifier. hybrid-9 (`9b7d97f6…`, and the second deployment `08bd95c4…`) is the contract that rotates the commitment and is born under a 2-of-3. token-1, nft-1, and sft-et-1 are the single-family contracts when the product is one asset type.

**An issuer who wants the upgrade seat** deploys, then hands maintenance to three Schnorr seats at threshold two before the first creating call. Two of those seats are what later installs a new verifier. An empty committee is a locked product. It is a valid choice only if the issuer has decided the rules never change.

The public checks, still with no transaction:

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git && cd qvitrn-mode1
npm install
npm test
npm run keyof
npm run read-preview
npm run check-evidence
npm run hybrid4:deploy-gate
```

`hybrid4:deploy-gate` exits 2. That exit is correct. hybrid-4 is not a profile to deploy. `npm run keyof` must print `ok c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1`.

A developer who is about to deploy hybrid-9 runs the gate first. It refuses an empty committee and a one-key committee.

```sh
node scripts/hybrid9-deploy-gate.mjs
# exits 2

node scripts/hybrid9-deploy-gate.mjs committee.json
# committee.json is { "length": 3, "threshold": 2 }
# exits 0 only then
```

Circuits compile with Compact 0.37.0. `npm run test:circuits` is separate from `npm test`. A green unit run does not mean the circuits ran. The desk is <https://qvitrn-mode1-desk.netlify.app/> and, locally, `npm run desk` at `http://127.0.0.1:8080/`. Send stays off until a separate Preview wallet is used on purpose. [SETUP.md](https://github.com/BikramBiswas786/qvitrn-mode1/blob/main/SETUP.md) steps 1 to 7 send nothing.

## What to use

| If the product needs | Use | Do not use |
|---|---|---|
| The wallet baseline already integrated | Mode 1 `f125cd8d…` | hybrid-9, as if it were an edit of Mode 1 |
| Four asset calls plus a proven verifier swap on one address | Hybrid-7 `96da9258…` (rehearsal) | hybrid-6, which cannot be re-keyed |
| The same interface, a second verifier, no new address | hybrid-7b, as a verifier on that Hybrid-7 contract | a second token contract |
| Rotation of the account commitment, 2-of-3 before the first coin, then the envelope | hybrid-9 `9b7d97f6…` or the later envelope `08bd95c4…` | Hybrid-7's commitment (it does not open hybrid-9) |
| Rotation, then no admin ever | hybrid-6 `58cd0ce8…` | any story that this address can take a later lattice verifier |
| One fungible family, versioned | token-1 | Hybrid-7 evidence cited as token-1 evidence |
| One collection | nft-1 | sft-et-1 |
| Lots and expressed-term records | sft-et-1 | a claim that an SFT close is an ET retire |
| A hash-only demonstration | hybrid-10 | a cover for hybrid coins |
| History only | hybrid-1, hybrid-2, hybrid-4, hybrid-4s | a new deployment |

There is no single best row. The best row is the constraint. A builder who already deployed the 10 December Hybrid-7 contract does not migrate to hybrid-9 to "become" post-quantum. That contract already has the envelope and the hatch.

## The concepts, one by one

**The account.** The durable name of a holder is Keccak-256 of a profile domain and a secret. The secret is a witness. It is not written. Shor's algorithm recovers discrete-log keys. It does not invert Keccak-256. That commitment is the post-quantum component, and the chain checks the preimage on spend. When a later profile adds a lattice signature check, it keeps this formula. The secret is not replaced because the signature algorithm changed.

**The gate.** Ed25519 is what Compact 0.37.0 can verify in-circuit today. On a hybrid spend it binds the intent: who sends, what moves, and which commitment comes next. It is the compatibility check, not the account name. A lattice signature in a wallet that the circuit does not verify is not a chain check.

**Rotation.** A rotating profile opens the current commitment and stores a different next one. An empty next key, or a next key equal to the current commitment, is refused. A seen opening is not a second spend. hybrid-6, hybrid-9, and hybrid-10 do this on their own addresses. token-1 does not. `nextSecret` on token-1 is unused.

**The envelope.** One contract can carry more than a balance. On Hybrid-7 the rehearsal issued, transferred, minted an NFT, minted a semi-fungible lot, and set a data record before it touched the verifier. hybrid-9's 24 December deployment did the same five creating calls under a 2-of-3 that was already seated. The families do not share a domain. A fungible authorization is not an NFT authorization.

**The receipt.** Receipt version 1 is Keccak-256 of 16 raw 32-byte blocks: label, then protocol, profile, version, chain, contract, issuer, family, asset, collection, object, schema, holder, state, nonce, verifier. Changing any block changes the hash. A receipt for one family does not authorize another. The client is `scripts/refclient/receipt.mjs`. It does not call a circuit.

**The hatch.** `VerifierKeyInsert` on today's ledger is authorized by classical Schnorr. This standard does not pretend otherwise. It sets three seats at threshold two before issuance, on the profiles that claim a hatch. Two seats can later install the verifier Midnight ships. Holders are not reissued. Balances are not burned. Hybrid-7 proved that on `96da9258…`: the application hash stayed, the swap went to hybrid-7b, the rollback returned to hybrid-7, and the balances moved only when a spend was accepted. hybrid-6's empty committee is the explicit refusal of this seat.

**hybrid-7b.** Same profile, same calls, same ledger layout, one extra witness constraint in `register`, `spend`, and `exit`. It is how a committee changes the checker without a new token and without a new holder list.

## After a lattice upgrade, what still stands

A free upgrade of the chain can replace the proof system or teach the ledger a lattice maintenance signature. It does not, by itself, install a 2-of-3, rotate a hash, or keep a million holder records attached to the same accounts.

What survives on a Q-VITRN contract that already has the hatch:

- The account id. It is the Keccak commitment, not the Ed25519 key. The lattice check replaces the gate. It does not rename the holder.
- The assets. Fungible balances, NFT owners, semi-fungible lots, and expressed-term records stay on the contract. The rehearsal already showed a verifier change that did not reset them.
- The committee seat. Two of three insert the new verifier key. The call interface does not have to change for the holders.
- The receipt format. A receipt bound to profile, chain, and contract still names the same object after the checker changes.

What does not survive unchanged:

- A spend that still requires Ed25519, on the day that check is no longer the one Compact verifies. That day is a new profile, or a verifier insert on a contract that was built to take one. It is not an edit of hybrid-6, and it is not an edit of a one-key Mode 1 address.
- An empty committee. hybrid-6 stays locked. That was the choice.
- A hash-approval gate of 32 or 64 bits. Those rows are capacity tests. They are not the lattice standard, and they do not authorize `VerifierKeyInsert`.

The 128-bit and 256-bit keygen numbers are the cost of putting a hash check inside a Compact circuit (prover about 1.31 GiB and 9.48 GiB of RAM at 128 bits; about 2.63 GiB and 14.76 GiB at 256 bits, no swap). They tell the Compact team what a hash-based approval costs. They are not a request to replace the committee with a 64-bit gate.

So the project is post-quantum in the piece that has to outlive the upgrade: the account name the ledger already checks. It is ready for the lattice gate in the piece that has to change: the 2-of-3 seat, already exercised. That is the difference between a contract that migrates and a contract that must be abandoned.

## Use, and why this is not an empty standard

The criticism that a hash account has no use is a criticism of a demo with no asset. These profiles already move assets, and the moves are on the indexer.

- **A community token whose member id survives the next signature.** Issue on Hybrid-7 or hybrid-9. The holder is the commitment. When the chain can check a lattice signature, the issuer inserts that verifier. There is no snapshot, no airdrop, and no second list of holders.
- **A collection and an inventory on one governed contract.** NFT mint and SFT mint already indexed on Hybrid-7 and on the hybrid-9 envelope. A drop and a semi-fungible run do not need two standards or two migrations.
- **A record that retires and is still there.** sft-et-1 registers a type, stores a metadata commitment, and retires the record. Retirement is not deletion. Lots on that contract stayed 7, 3, and 4 after the record was retired. That is the shape of a certificate, a warranty, or a lot's terms.
- **An issuer that must change its checker.** The Hybrid-7 rehearsal is the use. Replace, spend, roll back, balances still there. A dapp that hardcoded one verifier and threw away the deploy key cannot do this.
- **A receipt another contract can store.** exit-1 writes a receipt id and no balance. It is how a holder leaves a curve-gated contract without pretending a coin moved.
- **A bound authorization.** The 16-block receipt and the domain map stop a fungible authorization from being replayed as an NFT, and stop a Preview receipt from opening a Preprod contract.

Those are the utilities. They are issuance, transfer, collection, lot, record, governed upgrade, and exit. They are what a business puts on a chain when the thing being sold has to remain the same object after the cryptography changes.

## How a product on this standard earns, without inventing a coin

MIP #462 is a specification. It is not a sale. The reference circuits do not take a protocol fee. No number in this draft is revenue, and no mainnet deployment has been authorized.

A business built on the standard earns the way an issuer earns, once it is on a network where that issuer is allowed to operate:

- **Issuance.** A minter charges for the unit it creates: a membership, a ticket as an NFT, a lot of inventory as an SFT. The standard supplies the account, the rotation, and the hatch. The price is the issuer's, in the asset the chain already uses for fees, or in the token the issuer itself created. This draft does not set that price.
- **Terms.** An expressed-term record is something a counterparty can pay to register and later pay to retire: a certificate, a service record, a provenance note. The chain stores the commitment. The document stays off the chain.
- **Migration as a product.** When lattice verification arrives, every contract without a hatch has to reissue. A contract with the hatch does not. An issuer, a wallet, or a marketplace that already sits on Hybrid-7 or hybrid-9 sells continuity: holders stay, the checker changes. That continuity is the thing competitors who must airdrop a new token cannot offer on the same weekend.
- **Wallets and desks.** A wallet that speaks one profile speaks the domain, the intent, and the receipt. Integration and support are ordinary software work. The desk already reads Preview. It does not custody funds.
- **Review.** The evidence pack (indexer hashes, refusal codes, keygen sizes) is what a later audit reads. It does not replace the audit. It shortens it.

What this draft does not claim: a treasury, a fee switch, an institutional pilot in progress, or a mainnet volume. Those are later decisions. The $250,000 figure discussed for mainnet, a wallet, and an external audit is an ask. It is not money received, and it is not a valuation.

## How it competes after lattice verification is ordinary

A post-quantum dapp that starts the day Compact can verify ML-DSA or SLH-DSA still has to answer four questions. Q-VITRN answers them with indexed contracts, not with a roadmap slide.

| Question on that day | A fresh lattice token | A Q-VITRN contract that took the hatch |
|---|---|---|
| Who is the holder? | Usually a new key. Holders must move. | The same Keccak commitment. The lattice check is the new gate. |
| Do balances survive the checker change? | Only if the issuer built a migration. | Already shown. Hybrid-7 replace and rollback kept the application hash and the balances. |
| Can one contract carry a balance, a collection, a lot, and a record? | Often four apps, four migrations. | Hybrid-7 and the hybrid-9 envelope already did those calls under one committee. |
| Can the issuer change the checker again? | Only if they kept a governed seat. | Three seats, threshold two, set before issuance on Hybrid-7 and hybrid-9. |

It does not compete by claiming to be the only hash on a chain, or by claiming the Compact proof is a lattice proof. Compact 0.37.0 has no lattice verifier. The competition it is built for is the morning after that verifier ships. On that morning the issuers who kept a 2-of-3 keep their holders. The issuers who locked an empty committee, or who named the holder by a curve key, start over.

That is the long-run impact of this MIP, if the editors accept it and if builders deploy the governed rows: a business on Midnight can issue now, on the compiler that exists, and still be the same business when the consensus check becomes a lattice signature. The account was never the curve key. The seat for the new key was reserved before the first coin.

## What no profile in this draft does

No ML-DSA check. No Pretzel check. No native lattice verifier. No allowance. No claim that the Ed25519 point or the Compact proof is post-quantum. No Preprod walkthrough. No institutional pilot. No mainnet transaction. Not a third-party audit. The 8 December 2026 review at `docs/review/island-ghost-2026-12-08.md` is not an audit opinion. Preview token-1 burn (`af84a5e8…`) is not indexed (Preprod token-1 `b1a55cdb…` issue and burn are indexed separately in `evidence/preprod-suite.json`, run `49734027026`). Updating this text does not accept the proposal.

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
npm run desk
```

`npm test` sends nothing. Both halves must finish with fail 0. `npm run keyof` must print `ok c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1`. `npm run read-preview` only reads `https://indexer.preview.midnight.network/api/v4/graphql`. Balances there move when someone spends. The one-key committee on Mode 1 and Mode 2 is a known limit. Grade 2's committee length is 0.

Desk, same review build: <https://qvitrn-mode1-desk.netlify.app/> and <https://qvitrn-standard.netlify.app/>. Local desk is `npm run desk`, then open `http://127.0.0.1:8080/`.

Optional, still no transaction. Install Compact 0.37.0, then:

```sh
npm run test:circuits
```

That is the circuit run. A green `npm test` does not mean the circuits ran. On the commit named above, the local record is 53/53, 52/52, 66/66 in `docs/step6-receipt-manifest.json`. Its `result_commit` is `e0f9e4ffff074f2119b1fb11aefa8e6bb93ce6a3`. That record is not Preview evidence.

The full path is [SETUP.md](https://github.com/BikramBiswas786/qvitrn-mode1/blob/main/SETUP.md). Steps 1 to 7 there send nothing. Step 8 of that file is the only step that sends, and it is one Preview wallet. This proposal does not ask you to run it.

Custody rule for a Mode 1 spend, if you ever do one: the next secret is stored before the proof is broadcast. If that store fails, do not send. Loss of the next secret freezes the account. No issuer restore. Account `user` is retired. It was registered with the published test secret, so its hash lock is void.

`npm run check-evidence` re-reads the evidence index. Read the last line it prints. An older "found 80" or "found 111" line is not a new run. Primary evidence is the indexer transaction hash, not a private runner log.

## How to read it

- [Specification](https://github.com/BikramBiswas786/midnight-improvement-proposals/blob/qvitrn-hybrid-token/mips/mip-xxxx-post-quantum-hybrid-token.md)
- Sources: `contracts/qvitrn-hybrid-6.compact`, `contracts/qvitrn-hybrid-7.compact`, `contracts/qvitrn-hybrid-7b.compact`, `contracts/qvitrn-hybrid-9.compact`, `contracts/qvitrn-token-1.compact`, `contracts/qvitrn-nft-1.compact`, `contracts/qvitrn-sft-et-1.compact`
- Receipt client: `scripts/refclient/receipt.mjs`
- Worked vectors: [vectors-hybrid3.json](https://github.com/BikramBiswas786/midnight-improvement-proposals/blob/qvitrn-hybrid-token/mips/mip-xxxx-post-quantum-hybrid-token/vectors-hybrid3.json) and [vectors-grade2.json](https://github.com/BikramBiswas786/midnight-improvement-proposals/blob/qvitrn-hybrid-token/mips/mip-xxxx-post-quantum-hybrid-token/vectors-grade2.json)

## Commits

Mode 1 branch `step8c-token1`:

- `f47ab77` Token-1 deployment without an operation claim
- `911dde6` Indexed Token-1 register, issue, and transfer
- `27af64f` NFT owner read is the mint-block read
- `1825e74` sft-et-1 deployment without operations
- `51164a7` Indexed SFT lot operations
- `ad316bb` Indexed expressed-terms operations
- `5fca479` Note which SFT quantity read is before the close

MIP branch `qvitrn-hybrid-token` (83 commits, all SSH-signed and verified; head `53dfe25`):

- `413a22b` Separate the indexed SFT close from the refusals that were not submitted.
- `f48a81b` Align MIP title, Apache-2.0 waiver, cross-chain spec details, and 524d3a5 evidence
- `bc88b17` Pin qvitrn-mode1 reference to post-PR-69 main (ae5ac96)
- `ac364a6` State that the Keccak account survives the classical gate.
- `8dec539` docs(mip-xxxx): align onboarding, README Preprod suite, and Mode 2 vector
- `5854133` docs(mip-xxxx): fix remaining literal preview chain-word lines
- `4f84ced` Qualify the indexed Token-1 burn as the side probe, not the original address.
- `b6c5f2e` Record the indexed 2-of-3 auth-pin. The older reader and pin stay mechanism proofs.
- `53dfe25` Update pinned qvitrn-mode1 reference to c35b3715 (auth-pin and side-probe evidence)



