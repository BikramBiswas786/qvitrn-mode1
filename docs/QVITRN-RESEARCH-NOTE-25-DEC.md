# Q-VITRN: The Hybrid Asset and Token Family for Midnight

**A research note for Midnight editors, Compact engineers, and builders**  
**Author:** Bikram Biswas  
**Date:** 25 December 2026  
**Proposal:** [MIP #462](https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462) (open, not accepted)  
**Code and evidence:** [BikramBiswas786/qvitrn-mode1](https://github.com/BikramBiswas786/qvitrn-mode1)  
**Compact:** 0.37.0  

This note is written so a reviewer can re-read every published contract on the public Preview indexer, understand why each profile exists as a separate choice, and decide what to build next. It does not retire earlier work. Mode 1, hybrid-6, Hybrid-7, hybrid-9, hybrid-10, token-1, and the rest are different options. A later contract is not an upgrade that replaces an earlier address.

---

## 1. The idea

A quantum computer that runs Shor’s algorithm recovers discrete-logarithm and elliptic-curve keys. It does not invert Keccak-256. That single fact is the foundation of Q-VITRN.

On a hybrid profile the account name is a Keccak-256 commitment. A spend opens the preimage of the current commitment and checks an Ed25519 signature over the same intent, then stores a different next commitment. The hash is the part that survives a cryptographically relevant quantum computer. The signature is the part Compact can check today. Both checks happen in one transition. If either fails, nothing moves.

Maintenance is a separate problem. Today’s ledger authorizes `VerifierKeyInsert` with classical Schnorr. A contract whose committee is empty, or whose only key was discarded after deploy, cannot install a new verifier when Midnight upgrades the proof system or the maintenance signature. A contract that is born under a 2-of-3 can. Two of three seats insert the new verifier. Holders are not reissued. Balances are not burned. That is the hatch.

The 2-of-3 is not automatic. It is a choice made at deploy time. Profiles that ship with it (Hybrid-7, hybrid-9, and the 24 December envelope of hybrid-9) already have the migration path. Profiles that ship without it (hybrid-6 with an empty committee, Mode 1 with a one-key committee) do not. That is why the catalog keeps every row.

---

## 2. Why the old rows stay

Each profile answers a different question. Deleting an earlier row to make the newest one look like the only option would destroy evidence people can still use and would hide the trade-offs a builder must see.

- **Mode 1 / hybrid-3** is the compatibility baseline. A wallet that already integrated it keeps working. Its committee is one key.
- **hybrid-6** rotates the commitment and then locks. Its committee is empty. A builder who wants no future admin chooses this on purpose.
- **Hybrid-7** is the agility profile. On 10 December 2026 a live 2-of-3 replaced its verifier keys, the application hash stayed, balances stayed, and rollback worked. One-key and empty committees were refused. That contract was not edited on 24 December.
- **hybrid-9** is the rotating hybrid that is born under a 2-of-3 before any coin exists, then issues fungible, NFT, semi-fungible, and data calls under that hatch.
- **hybrid-10** is hash-only. It is published so nobody confuses a rotating hash with a hybrid that also checks a signature.
- **token-1, nft-1, sft-et-1, fungible-1** are single-family options with fixed preimages. They are not failed hybrids. They are the rows for a builder who wants one asset type and does not need rotation.

A result on one row does not move another row to ready. The profile matrix freezes that rule.

---

## 3. The catalog, from the beginning

### Early experiments (hybrid-1, hybrid-2, hybrid-4)

hybrid-1 and hybrid-2 were testing notes. hybrid-1 is archived. hybrid-2 reused a commitment from hybrid-1 on one account and is legacy. Neither is a profile to build on.

hybrid-4 never compiled. The deploy gate exits 2 on purpose. hybrid-4s is a legacy measurement: account from secret0, register and issue only, one-key committee, not replaced. It is not the current profile.

These rows stay in the matrix so the history is visible. They are not recommended for new deployments.

### Mode 1 / hybrid-3 — the baseline

Source: `contracts/qvitrn-hybrid-3.compact`.  
Preview address: `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c`.  
Authorization: Keccak-256 domain `qvitrn-hybrid-key3` plus Ed25519.  
Governance: one-key committee (the authority Midnight installs).  
Assets: fungible, NFT, SFT, data under free-form names.

This is the compatibility baseline. Do not edit the source. Add a profile if you need different behavior. A Mode 1 commitment does not open Mode 2.

### Mode 2 / rev-3

Source: `contracts/qvitrn-rev-3.compact`.  
Preview: `7e676d25…`.  
Authorization: persistentHash domain `qvitrn-rev-key3`.  
Same proof system. A Mode 1 commitment does not open it. It is a separate authorization, not an upgrade of Mode 1.

### Grade 2

Source: `contracts/qvitrn-grade2.compact`.  
Preview: `8d15ef41…`.  
Two officer preimages on one mint, supply cap. Two keys in one prover are not two institutions. Empty committee. It does not inherit Mode 1 or Hybrid-7.

### hybrid-5 and hybrid-6

hybrid-5 puts a scheme word on the intent and keeps the hybrid-4s account id. Preview `8b6b569d…`. Its committee is empty on Preview, so it cannot take a later verifier. The next source refuses a self-move; the live Preprod copy still has the bug.

hybrid-6 is the locked rotating option. Preview `58cd0ce8…`. Register and issue of 25 are recorded. The committee is empty and immutable. A hybrid-6 commitment does not open hybrid-7. This profile cannot be re-keyed. That is the point of choosing it.

### Hybrid-7 — the 10 December breakthrough

This is the profile that proved the hatch on a live contract.

On 10 December 2026 the 2-of-3 at  
`96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`  
replaced its verifier keys. The application hash stayed  
`7b127b61390e6006f2980588f2af04678172b04c473967f894d988b634eae114`.  
Balances stayed. Rollback worked. A one-key committee was refused. An empty committee was refused. Runs 48614647270 and 48718620320.

The Step 1 Preview record is contract  
`0e08840588ea01fd61bbefbdcf12ecbf36d99f2a793808f588cde05f93af2659`,  
run 48933665960. Preprod Hybrid-7 is `4118b4ae…`, deploy block 3844461, replace `00c05531…`, rollback `00481510…`, evidence `evidence/preprod-hybrid7.json`.

**What happens if a builder selected only the 10 December upgrade?**  
That contract already has the 2-of-3. When Midnight ships a new proof system or Compact can check a post-quantum maintenance signature, two of three seats can insert the new verifier. Holders are not reissued. Balances are not burned. The hatch is already there. Hybrid-7 does not need hybrid-9 to exist in order to take a future verifier. hybrid-9 is a different option that also has the hatch and, in addition, rotates the commitment on every spend and was born under the 2-of-3 before any coin existed.

The 24 December node-refusal test (`f29d194b…`) is a new contract that repeated the idea against a saved old circuit. It is not an edit of Hybrid-7. On that address the Ed25519 pay moved the balance from 0 to 5, the Keccak verifier was inserted at block 681240, the balance stayed 5, and the already-proved old circuit was refused by the node as custom error 115. Indexer re-read: three Schnorr seats, threshold 2, counter 2.

### hybrid-9 — rotating hybrid born with the hatch

Source: `contracts/qvitrn-hybrid-9.compact`.  
First address: `9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e`.  
Deploy block 654042. Handoff to 2-of-3 at block 654071, before any issue.  
Then register-minter 662602, issue of 25 at 662858, transfer of 10 at 663828 (commitment rotated), nft-mint 664578.  
Wrong secret refused by the circuit before a proof existed. Replay refused as node 244. Expired intent refused as node 228.

Second deployment (24 December envelope, not an edit of the first):  
`08bd95c49056b9139f78ef873954e3d40571270f49547ab36dcdbdd6962f701e`.  
Deploy block 682694. Indexer re-read the same evening: three Schnorr seats, threshold 2, counter 1.  
register-minter 682767, issue of 25 at 682844, nft-mint 682924, sft-mint 683023, data-set 683114.  
Run 51617196388. Evidence `evidence/hybrid9-envelopes.json`.

This is the option for a builder who wants rotation, both checks, and the hatch from the first block.

### hybrid-10 — the hash-only counter-example

Source: `contracts/qvitrn-hybrid-10.compact`.  
Preview: `0bece586…`.  
Rotating Keccak, no Ed25519 in the circuit. Issue block 656852, transfer 656881.  
Published so a reviewer can see what a pure hash spend looks like and does not confuse it with a hybrid.

### Single-family profiles

token-1, nft-1, sft-et-1, fungible-1, nft-auth-1, and governance-1 are versioned single-family options. They open a fixed preimage. They do not rotate. Preprod run 49734027026 indexed issue and burn on token-1 (`b1a55cdb…`), createCollection on nft-1 (`eafe1b44…`), mintLot on sft-et-1 (`2956a31a…`), issue and burn on fungible-1 (`acd5bc20…`), grant on nft-auth-1 (`74c7bd3e…`), and enroll and lock on governance-1 (`2b463b81…`). These rows stay available. They are not replaced by hybrid-9.

### exit-1 and the pins

exit-1 is a hash-lock receipt. It writes no balance. It is not a hybrid and not a bridge. Receipt-id address `97f47baf…`, admit block 668194.  
spend-pin, move-pin, intent-pin, reader-7, and continuity-pin are evidence pins. Each one records which live contract it did not edit.

---

## 4. The hash-approval measurements

A separate contract-level one-time hash approval is not the committee and cannot authorize `VerifierKeyInsert`. It is the measured cost of checking a Lamport-Keccak relation inside a Compact circuit, and it is a building block for a later migrate circuit that does not want to depend on Schnorr.

| Bits | What was measured | Prover bytes | Peak RAM | On chain |
|---|---|---|---|---|
| 32 | Deploy, approve, and refusals (bit17, bit31, tamper, reuse, replay) | — | — | `039fc60d…`, deploy 671460, approve 671830 |
| 64 | Keygen, then deploy, approve, and refusals | 704,690,870 | ~4.75 GiB | `d8d2ab53…`, deploy 680947, approve 681008, replay node 244 |
| 128 | Keygen only | 1,409,379,031 | 9.48 GiB | not yet a submitted proof. Run 51402977272 |
| 256 | Keygen only, no swap | 2,818,756,165 | 14.76 GiB | not yet a submitted proof. Run 51553406737 |

The compiler log does not print the internal parameter `k`. The size step is consistent with k moving 19, then 20, then 21. That is an inference from size. 32-bit and 64-bit on-chain passes show refusals. 128 message bits is the width that matches classical second-preimage strength for this relation. 256 is the width named for 128-bit quantum second-preimage strength. Use the row that matches the claim you are willing to make.

These numbers are what we hand the Compact team: a hash check inside a circuit, priced, plus a 64-bit instance that already accepts one approval and refuses the wrong ones on a node.

---

## 5. Theory in one page

**Account identity.**  
The durable name of a holder is  
\[
C = \mathrm{Keccak\text{-}256}(\mathrm{domain} \parallel \mathrm{secret}).
\]
A quantum computer that recovers an Ed25519 private key does not recover the secret that opens \(C\). The next profile, when Compact can check ML-DSA or SLH-DSA, keeps the same commitment formula and retires the curve check. That is a new row, not an edit of an existing contract.

**Spend rule on a hybrid.**  
One transition must open the current commitment, verify Ed25519 over the intent, and store a different next commitment. An empty next key or a next key equal to the current commitment is refused. Replay after a proof exists is a node error (244). A wrong secret is a circuit error before a proof exists. Both leave state unchanged.

**The hatch.**  
Three Schnorr seats, threshold two, set before the first creating call. Two seats may later insert a verifier. An empty committee is locked and must be labeled locked. The ledger rule for `VerifierKeyInsert` stays Schnorr until Midnight changes it. The hatch is the seat the future check lands in.

**Why both checks.**  
The hash names the account. The signature binds the intent to a key the holder holds today. Compact 0.37.0 can verify Ed25519 in-circuit. That is why the hybrid profiles use it. It is not a claim that the whole spend is post-quantum end to end. It is a claim that the account name already is, and that the signature check is what the current compiler can enforce.

---

## 6. How to build

Clone and run the public checks. No seed is required to verify.

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git
cd qvitrn-mode1
npm install
npm test
npm run keyof
npm run read-preview
npm run check-evidence
npm run hybrid4:deploy-gate
```

`hybrid4:deploy-gate` exits 2. That is correct. hybrid-4 is not a deployable profile. Read the printed `check-evidence` line from the command you just ran.

For a new hybrid-9 deployment the gate refuses an empty or one-key committee:

```sh
node scripts/hybrid9-deploy-gate.mjs
# exits 2

node scripts/hybrid9-deploy-gate.mjs committee.json
# committee.json is { "length": 3, "threshold": 2 }
# exits 0 only then
```

Set the committee before any creating operation.

Compact 0.37.0:

```sh
curl --proto '=https' --tlsv1.2 -LsSf \
  https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh | sh
export PATH="$HOME/.local/bin:$PATH"
compact update 0.37.0
compact --version
```

Re-read any address on the public indexer. No key required.

```sh
curl -s -X POST https://indexer.preview.midnight.network/api/v4/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"query($a: HexEncoded!){ contract(address:$a){ address maintenanceAuthority { threshold counter committee { kind } } } }","variables":{"a":"ADDRESS"}}'
```

Addresses worth checking:  
Hybrid-7 breakthrough `96da9258…`, Step 1 `0e088405…`, hybrid-9 first `9b7d97f6…`, hybrid-9 envelope `08bd95c4…`, node-115 `f29d194b…`, 64-bit gate `d8d2ab53…`.

Checked on the evening of 24 December 2026: `08bd95c4…` returned threshold 2, counter 1, three SCHNORR seats. `f29d194b…` returned threshold 2, counter 2, three SCHNORR seats.

---

## 7. How this helps, and what it becomes

A free chain upgrade changes the host proof system or the committee signature scheme. It does not install a 2-of-3, rotate a hash on every spend, or preserve a million holders by itself. Contracts that already have the hatch can take the new verifier without burning balances. Contracts that do not cannot. That is the difference the standard is written to give.

If a builder selected only the 10 December Hybrid-7 contracts, those contracts already have the hatch. They benefit from a future verifier swap the same way hybrid-9 does. They do not get rotation on every spend unless the source they deployed already rotates. Hybrid-7’s account shape is the hybrid-4s formula with hybrid-7 domains and the Ed25519 gate. hybrid-9 is the later profile that rotates and sets the 2-of-3 before issuance. Both are valid choices. Neither retires the other.

When Compact can check a post-quantum maintenance signature, the same 2-of-3 is the seat it lands in. The hash-approval measurements already say what a hash-based check inside a circuit costs, from 48 bits through 256 bits of key generation, and what a 64-bit instance costs once a proof is submitted. The test procedure, the negative tests, and the evidence format are reusable the day Midnight ships the real post-quantum maintenance key.

The account hash does not need to be reissued. Holders of a hybrid profile keep the same commitment formula. A later profile that adds ML-DSA or SLH-DSA verification keeps that formula and retires the curve check. That is a new row, not an edit of Hybrid-7, hybrid-9, hybrid-6, or Mode 1.

---

## 8. What we ask the Midnight team

Keep MIP-0013 as the custody standard. Consider this family as the asset-account standard beside it. They do not occupy the same seam. An application can use both.

When Compact can check a post-quantum maintenance signature, and when the proof system moves, the profiles that already have a 2-of-3 (Hybrid-7 at `96da9258…` and `0e088405…`, hybrid-9 at `9b7d97f6…`, and the 24 December envelope at `08bd95c4…`) can install the new verifier. Holders of those profiles are not reissued. Profiles that chose an empty committee (hybrid-6) stay locked, which is what their builders chose.

The hash-approval table is the cost report. 128-bit keygen is 1.31 GiB of prover key and 9.48 GiB of RAM. 256-bit keygen is 2.63 GiB and 14.76 GiB with no swap. The 64-bit instance already accepts one approval and refuses the four wrong ones on a node.

Acceptance of MIP #462 is an editor decision. Acceptance does not deploy mainnet and does not change Compact. No profile in this document is mainnet. No profile is an external audit. The evidence is on the public indexer. Anyone can re-read it.

---

## 9. Suggested pull-request description

Paste this in place of the current body of [PR #462](https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462).

---

Q-VITRN is a family of hybrid asset and token contracts for Midnight. The account is a Keccak-256 commitment. A hybrid spend opens that commitment and checks an Ed25519 signature, then stores the next commitment. The hash is the part a quantum computer does not invert. The signature is the part Compact checks today. Profiles that are born under a 2-of-3 can later install a new verifier without reissuing holders.

This is indexed on Midnight Preview. Earlier profiles stay as options.

- Mode 1 `f125cd8d…` is the compatibility baseline.
- hybrid-6 `58cd0ce8…` rotates and then locks (empty committee).
- Hybrid-7 `96da9258…` (10 December): replace and rollback on a live 2-of-3, balances unchanged. Step 1 record `0e088405…`. Not edited since.
- hybrid-9 `9b7d97f6…`: 2-of-3 before any issue, then register, issue, transfer with rotation, nft-mint. Wrong secret refused before a proof. Replay refused as 244. Expired intent refused as 228.
- 24 December envelope `08bd95c4…`: second deployment of hybrid-9. Schnorr 2-of-3, then register-minter, issue of 25, nft-mint, sft-mint, and data-set.
- Node-refusal contract `f29d194b…`: Ed25519 pay, Keccak verifier inserted at block 681240, balance stayed 5, saved old circuit refused as custom error 115.
- Hash approval gate: 32-bit `039fc60d…` and 64-bit `d8d2ab53…` on chain, with wrong-signature, tamper, reuse, and replay refusals. Key generation measured at 128 bits (prover 1,409,379,031 bytes, peak 9.48 GiB) and 256 bits (prover 2,818,756,165 bytes, peak 14.76 GiB, no swap).

token-1, nft-1, sft-et-1, and fungible-1 remain the single-family options. hybrid-10 is the hash-only counter-example. None of these rows replaces another.

Please treat the 2-of-3 as the migration seat for the day Compact can check a post-quantum maintenance signature and Midnight ships the next prover. The hash-approval numbers are the cost of a hash-based check inside a Compact circuit. They are not a request to replace `VerifierKeyInsert` with a 64-bit gate.

Full note: `docs/MIP-462-Q-VITRN.md` and `docs/QVITRN-RESEARCH-NOTE-25-DEC.md` in [qvitrn-mode1](https://github.com/BikramBiswas786/qvitrn-mode1).

---

## 10. Choosing a hybrid: purpose, differences, and which to use

Every row is a different tool. None is a replacement for another. The question is what the builder needs.

| Profile | Purpose | Best when you want | What you give up |
|---|---|---|---|
| hybrid-1 / hybrid-2 | Archived / legacy test notes | Nothing. History only. | — |
| Mode 1 / hybrid-3 `f125cd8d…` | Compatibility baseline. Keccak `qvitrn-hybrid-key3` + Ed25519. Fungible, NFT, SFT, data. | A wallet that already speaks Mode 1. | One-key committee. No rotation in the published row. Cannot take a later verifier without a new profile. |
| Mode 2 / rev-3 | Same families, different hash (`persistentHash`). | A separate authorization domain. | A Mode 1 commitment does not open it. One-key. |
| Grade 2 | Two officer preimages on one mint, supply cap. | An experiment with two openings in one proof. | Two keys in one prover are not two institutions. Empty committee. |
| hybrid-4 / hybrid-4s | Experimental / legacy measurement. | Nothing for production. | hybrid-4 does not compile. hybrid-4s is register/issue only, one-key. |
| hybrid-5 | Legacy. Scheme word on intent. | Historical comparison. | Empty committee. Self-move not refused on the live copy. |
| hybrid-6 `58cd0ce8…` | Locked rotating account. | No future admin. Rotate, then freeze the checker forever. | Cannot take a later verifier. Empty committee is the point. |
| Hybrid-7 `96da9258…` / `0e088405…` | Asset envelope and verifier agility on one contract. Rehearsal did register, issue, transfer, nft, sft, and data, then replaced the verifier with hybrid-7b and rolled back to hybrid-7. Balances stayed. | A governed contract that already has both the four asset calls and the hatch. | hybrid-7b is a verifier on that address, not a second token. It does not rotate the way hybrid-9 does. |
| hybrid-9 `9b7d97f6…` / `08bd95c4…` | Rotating hybrid born with the hatch. Both checks. Full asset envelope. | Rotation on every spend + 2-of-3 from the first block + fungible, NFT, SFT, and data under that hatch. | Committee seats are classical Schnorr until Compact checks something else. |
| hybrid-10 | Hash-only rotating fungible. | A published counter-example so nobody confuses pure hash with a hybrid. | No Ed25519. Do not use if you need a signature check. |
| token-1 / nft-1 / sft-et-1 | Single-family fixed-preimage. | One asset type, versioned, with Preprod evidence. | No rotation. Not a hybrid spend. |

**Which is best?**  
There is no single best. The best is the one that matches the constraint.

- Need the proven replace/rollback path and already have a 2-of-3: Hybrid-7 (10 December). Those contracts already get the migration benefit.
- Need rotation on every spend, both checks, and the hatch before any coin exists, then a full envelope: hybrid-9.
- Need a locked rotating account with no future admin: hybrid-6.
- Need the compatibility baseline a wallet already integrated: Mode 1.
- Need one asset family with fixed preimage and Preprod records: token-1, nft-1, or sft-et-1.

A builder who selected only the 10 December Hybrid-7 contracts is not left behind. Those contracts have the hatch. They can take a future verifier. They do not automatically get hybrid-9’s rotation behavior, because they are a different source. Both remain valid choices.

---

## 11. 10 December breakthrough versus 24 December work

| | 10 December (Hybrid-7) | 24 December (hybrid-9 + supporting tests) |
|---|---|---|
| Contract | `96da9258…` (live) and Step 1 `0e088405…` | hybrid-9 first `9b7d97f6…`; envelope `08bd95c4…`; node-115 `f29d194b…`; 64-bit gate `d8d2ab53…` |
| What was proven | Replace and rollback on a live 2-of-3. Application hash stayed. Balances stayed. One-key and empty refused. | Rotating spend under a 2-of-3 set before issue; full envelope (register, issue, nft, sft, data); node refused saved old circuit as 115; 64-bit hash gate on chain with refusals. |
| Account | Hybrid-4s formula, hybrid-7 domains, Ed25519 gate. | Explicit open-current + check-Ed25519 + store-next. |
| Hatch | Present. Exercised. | Present. Set before any creating call. Confirmed on indexer. |
| Does it replace the other? | No. | No. |
| Migration help | Already has it. | Already has it. |

The 10 December work showed that a governed contract can change its checker without stranding holders. The 24 December work showed that the same hatch can sit on a profile that also rotates, that the node refuses an old circuit after a real swap, and that a hash check inside a Compact circuit has a measured cost through 256-bit keygen. Both are part of the standard. Neither deletes the other.

---

## 12. Status

The hash account, the rotating spend, the hatch, the refusal of an old circuit, and the cost of a hash check through 256-bit key generation are measured and, where a proof was submitted, indexed. Hybrid-7 remains the agility record. hybrid-9 remains the rotating hybrid born under the hatch. Mode 1 remains the baseline. hybrid-6 remains the locked choice. The earlier experiments remain in the matrix so the history is visible. MIP #462 is open. It is ready for editors to read, re-query, and discuss.

The 2-of-3 hatch is already on the contracts that chose it. That is the help a free chain upgrade does not give by itself.

The long PR body that includes every hybrid, the rehearsal evidence, and the onboarding commands is `docs/MIP-462-PR-BODY.md`.

