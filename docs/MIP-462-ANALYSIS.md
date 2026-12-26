# MIP #462 Detailed Analysis

Companion to `docs/MIP-462-Q-VITRN.md`. Use this for the PR body on https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462.

Status: draft. Not accepted. Not mainnet. Not an audit. Not post-quantum end to end.

## Summary of the update (26 December 2026)

- `qvitrn-standard` is the default compile target for a new Keccak hybrid.
- It now has its own indexed replace + rollback on Preview (run [51938836093](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51938836093), contract `5daa61c3ef2e4686b5c2ae893f0d3133fad0c40d97d66dd124e6764ba68a0d94`).
- Hybrid-7 `96da9258…` remains the earlier agility record (evidence attached as `hybrid7-rehearsal-pass-2.json`).
- All other profiles stay separate selectable options. No row is deleted. A result on one does not retire another.

## Full profile table

| Profile | Purpose | Hash / auth | Governance | Preview / Preprod address | Evidence / test | Onboarding / build notes | Do not confuse with |
|---|---|---|---|---|---|---|---|
| Mode 1 / hybrid-3 | Compatibility baseline. Free-form names. Fungible, NFT, SFT, data. | Keccak-256 `qvitrn-hybrid-key3` + Ed25519 | One-key | Preview `f125cd8d…` | Mode 1 evidence | Use only if a wallet already speaks that `keyOf` | Mode 2 |
| Mode 2 / rev-3 | REV-shaped alternative | Compact `persistentHash` `qvitrn-rev-key3` | One-key | Preview `7e676d25…` | Mode 2 evidence | A Keccak secret does not open it | An upgrade of Mode 1 |
| Grade 2 | Two-officer freeze, supply cap | Two officer Keccak preimages `qvitrn-g2-*` | Two officers | Preview `8d15ef41…` | Grade 2 evidence | Two keys are not two institutions | Hybrid-7 or standard |
| hybrid-6 | Locked empty committee. Rotation then frozen. | Keccak + Ed25519 | Empty (locked) | Preview `58cd0ce8…` | Register + issue 25 | Cannot take a later verifier | A profile that can be re-keyed |
| Hybrid-7 | Earlier agility record. Envelope then replace + rollback. | Keccak + Ed25519 | 2-of-3 | Preview `96da9258…` (run 48614647270). Step 1 `0e088405…`. Preprod `4118b4ae…` | `hybrid7-rehearsal-pass-2.json`, `evidence/preprod-hybrid7.json` | Cite for the 10 Dec breakthrough. Do not redeploy to get the standard | hybrid-9 or standard |
| hybrid-7b | Variant verifier inserted on Hybrid-7 | Same interface | Same | Same address | Part of Hybrid-7 rehearsal | One extra witness constraint | Its own deployment |
| hybrid-9 | Rotation + 2-of-3 before any issue + envelope | Keccak `qvitrn-hybrid-key9` + Ed25519 | 2-of-3 | `9b7d97f6…` and envelope `08bd95c4…` | `evidence/hybrid9-envelopes.json` | Handoff before first coin | An edit of Hybrid-7 |
| hybrid-10 | Hash-only rotation (no Ed25519) | Keccak only | 2-of-3 | Preview `0bece586…` | Issue + transfer indexed | Selectable when the spend must not check Ed25519 | A hybrid |
| token-1 | One capped, burnable fungible family | Profile id + version | One-key / versioned | Preprod `b1a55cdb…` | Preprod suite run 49734027026 | Has supply cap and burn the envelope does not | Mode 1 or standard |
| nft-1 | One collection, token id scoped to collection | Profile id + version | One-key / versioned | Preprod `eafe1b44…` | Preprod suite | Collection model the envelope does not have | token-1 |
| sft-et-1 | Lots + expressed-term records + closeLot | Profile id + version | One-key / versioned | Preprod `2956a31a…` | Preprod suite | Lot book the envelope does not have | token-1 |
| fungible-1 | Issue and burn | Local | — | Preprod `acd5bc20…` | Preprod suite | Its own row | token-1 |
| nft-auth-1 | Grant + attach/detach | Local | — | Preprod `74c7bd3e…` | Preprod suite | Not Hybrid-7 | Hybrid-7 |
| governance-1 | Enroll and lock | Two officers | — | Preprod `2b463b81…` | Preprod suite | Not Grade 2 | Grade 2 |
| exit-1 | Hash-lock receipt. No Ed25519. Writes no balance. | Hash-lock | 2-of-3 | Receipt-id `97f47baf…` | Admit block 668194 | Not a bridge | A coin moving from Cardano |
| **qvitrn-standard** | **Default for a new Keccak hybrid.** Rotation, envelope, exit, 2-of-3 before first coin, proved replace + rollback. | Keccak `qvitrn-standard-key` + Ed25519 | 2-of-3 | **`5daa61c3ef2e4686b5c2ae893f0d3133fad0c40d97d66dd124e6764ba68a0d94`** (run 51938836093). Earlier envelope-only `0622b930…` | **`evidence/standard-swap.json`** (status passed) | `npm run compile:standard` + `npm run standard:deploy-gate` | Hybrid-7 or hybrid-9 |

## Hybrid-7 evidence summary (from attached hybrid7-rehearsal-pass-2.json)

- Contract: `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`
- Deploy: `00622761…` block 484487
- Application hash stayed: `7b127b61390e6006f2980588f2af04678172b04c473967f894d988b634eae114`
- Envelope steps (register minter/holder, issue, transfer, nft-mint, sft-mint, data-set, further transfers) all passed.
- One-key refused.
- Replace: `00aa4a28…` (followed to hybrid-7b).
- Rollback: `00544789…` (followed back to hybrid-7). State after replace still there.
- Authority rotation and empty-committee contrast also passed.
- This remains the earlier agility record. The standard does not edit it.

## Standard evidence summary (26 December 2026)

- Contract: `5daa61c3ef2e4686b5c2ae893f0d3133fad0c40d97d66dd124e6764ba68a0d94`
- Run: https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51938836093
- Replace to standard-b: `00c89cee7b322d05beda88e80dc38d424b523b682299d3bbecc0089e8d2d51f4cb`
- Rollback to standard: `000c8da5440b318ae4791543d1661727ab16398f731b9569f701548ab13ee7b922`
- Keys matched on the indexer after both steps.
- Application hash and balances stayed.
- Evidence file: `evidence/standard-swap.json`
- This is the current default-path demonstration of the hatch.

## How to build and onboard (per option)

### Standard (default for a new project)

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git && cd qvitrn-mode1
git checkout main
npm install
npm test
node --experimental-strip-types --test scripts/standard-source.test.mjs
npm run compile:standard
npm run standard:deploy-gate
```

- Exit code 2 with no committee file = pass.
- Exit code 0 with a valid `{ "length": 3, "threshold": 2 }` file.
- Deploy a new address. Seat the three seats before `register`.
- `npm test` and the deploy-gate send nothing.
- Full path: `docs/STANDARD-ONBOARDING.md`.
- The proved swap is already recorded; do not re-run unless you need a fresh contract.

### Hybrid-7 (cite the earlier record)

- Do not redeploy to obtain the standard.
- Cite contract `96da9258…`, run 48614647270, and the attached evidence JSON.
- Preprod copy: `4118b4ae…`, evidence `evidence/preprod-hybrid7.json`.

### hybrid-9

- Cite `9b7d97f6…` or the envelope `08bd95c4…`.
- Evidence: `evidence/hybrid9-envelopes.json`.
- Handoff must precede any issue.

### hybrid-6 (locked)

- Cite `58cd0ce8…`.
- Empty committee. Cannot take a later verifier.
- Use only when the rules must never change.

### hybrid-10 (hash-only)

- Cite `0bece586…`.
- No Ed25519 in the circuit.
- Selectable when the spend must not depend on Ed25519.

### Mode 1 / Mode 2 / Grade 2 / single-family

- Mode 1: only if a wallet already speaks the published `keyOf`.
- Mode 2: only for REV / Compact `persistentHash`.
- Grade 2: two-officer freeze only.
- token-1 / nft-1 / sft-et-1: when the product needs the single-family model (cap+burn, collection-scoped id, or lot book + closeLot) and does not need the other families in one contract.

### General public checks (no seed)

```sh
npm install
npm test
npm run keyof
npm run read-preview
npm run check-evidence
npm run hybrid4:deploy-gate   # exits 2 (expected)
```

Compact 0.37.0 is required for the circuits. Proof server for live runs: `midnightntwrk/proof-server:9.0.2`.

## What is important

- Durable account name = Keccak-256 commitment (Shor does not invert it).
- Compatibility gate = classical Ed25519 (Compact 0.37.0 can check it today).
- Hatch = 2-of-3 classical Schnorr committee that can later insert a new verifier without reissuing holders.
- Standard is the default a new project compiles and now has its own proved hatch exercise.
- Hybrid-7 remains the earlier agility record.
- hybrid-6 is the explicit locked choice.
- hybrid-10 is the explicit hash-only choice.
- Single-family contracts stay because each has a model the envelope does not.
- No profile is mainnet. No profile is an external audit. No profile is end-to-end post-quantum. Committee keys remain classical Schnorr. The Compact proof is an elliptic-curve zk-SNARK.

## Limits (repeat for the PR)

- Not post-quantum end to end.
- Not ML-DSA.
- Not an audit.
- Not mainnet.
- Not an edit of any earlier address.
- Profiles stay separate. Choose the row that matches the constraint.

## References

- MIP PR: https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462
- Code: https://github.com/BikramBiswas786/qvitrn-mode1
- Standard swap run: https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51938836093
- Hybrid-7 earlier run: https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270
- Profile matrix: docs/PROFILE-MATRIX.md
- Main MIP text: docs/MIP-462-Q-VITRN.md
