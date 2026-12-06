# Interface contract (Wave 0)

Normative for agents 01–29 on qvitrn-token-1. This file fixes the shared boundary. It does not change the deployed Mode 1 circuit, and it does not authorize a transaction.

Evidence level of this document: **L0** (design only; nothing was executed to produce it).

Historical Mode 1 (`contracts/qvitrn-hybrid-3.compact`, domain tag `qvitrn-hybrid-key3`) stays as recorded Preview history. Do not retag those commitments as this profile.

## Encoding

These rules apply to every formula and key in this file.

- `pad(32, s)` is the UTF-8 bytes of `s`, placed at the start of a 32-byte word, with every unused byte set to `0x00`. A tag whose UTF-8 form is longer than 32 bytes is rejected.
- A bracketed list of words is those words concatenated, with no length prefix and no separator.
- `keccak256` is Keccak-256 (256-bit Keccak). It is not NIST SHA3-256.
- A 32-byte little-endian word stores an integer with the least significant byte at index 0.
- `seed`, `secret0`, `secret_n`, `accountSeed`, `account`, `contractId`, `asset_id`, and every commitment are 32-byte strings.

`slot` is the account index, encoded as a 32-byte little-endian word. `n` is the same kind of word.

## Domain strings and formulas

`secret0` in the first formula is `secret_0` from the third formula. `secret_0` is an input to the account id. It must not take the account id as an input. Adding the account id there would be circular, because the account id is derived from `secret_0`.

```
accountSeed = keccak256([pad(32, "qvitrn-account-seed4"), secret0])
account = keccak256([pad(32, "qvitrn-account4"), accountSeed])
secret_0 = keccak256([pad(32, "qvitrn-secret-0"), seed, contractId, slot])
secret_n = keccak256([pad(32, "qvitrn-secret-n"), seed, contractId, account, n]) for n >= 1
```

`secret_n` for `n >= 1` does take `account`. Registration recomputes `account` from the witnessed `secret_0` and refuses the call when the recomputed id differs from the claimed account.

The rotating commitment for this profile is not the Mode 1 key tag. It does not include `asset_id`. One account has one secret chain:

```
commit4(secret) = keccak256([pad(32, "qvitrn-commit4"), contractId, account, secret])
```

Registration stores `commit4(secret_0)`. A later spend opens `commit4(secret_n)` and publishes `commit4(secret_(n+1))` as the next commitment.

## State-key layout

Every key below is `keccak256` of the listed words, in that order. `asset_id` is one of the words. It is immutable: the value stored under a key belongs only to the `asset_id` inside that key. No transition copies or rewrites that value onto a key that carries a different `asset_id`. An intent whose `asset_id` does not match the key it reads or writes is refused with `cross-asset`.

| Map | Words, in order |
|---|---|
| Fungible balance | `pad(32, "qvitrn-ft-bal4")`, `contractId`, `asset_id`, `account` |
| NFT ownership | `pad(32, "qvitrn-nft-own4")`, `contractId`, `asset_id`, `tokenId` |
| SFT lot | `pad(32, "qvitrn-sft-lot4")`, `contractId`, `asset_id`, `account`, `tokenId` |
| Data record | `pad(32, "qvitrn-data-rec4")`, `contractId`, `asset_id`, `recordId` |
| Data owner | `pad(32, "qvitrn-data-own4")`, `contractId`, `asset_id`, `recordId` |
| Issuer permission | `pad(32, "qvitrn-issuer4")`, `contractId`, `asset_id` |
| Replay | `pad(32, "qvitrn-replay4")`, `contractId`, `asset_id`, `account`, `nonce` |
| State | `pad(32, "qvitrn-state4")`, `contractId`, `asset_id`, `account` |

`tokenId`, `recordId`, and `nonce` are 32-byte words. `nonce` is a 32-byte little-endian integer. The first accepted spend of an `(account, asset_id)` pair uses nonce 0. Each accepted intent for that pair consumes that nonce and stores the next integer.

The issuer-permission value is the issuer account id together with the Ed25519 point bound for that `asset_id`. Binding it does not grant any other `asset_id`.

## Intent fields

A canonical intent is these eight 32-byte words, in this order, and no others:

1. Profile id: `pad(32, "qvitrn-token-1")`.
2. Signature-scheme id: `pad(32, "ed25519")`.
3. `account`.
4. `asset_id`.
5. `amount`, as a 32-byte little-endian word. The low 8 bytes are the `Uint<64>` value. The other 24 bytes are zero. An integer that does not fit in 64 bits is not encoded.
6. `nonce`, as a 32-byte little-endian word.
7. Next commitment: `commit4(secret_(n+1))`.
8. Contract id: the contract the intent is for. It must equal the contract that executes the intent.

```
intent = keccak256([profileId, schemeId, account, asset_id, amount, nonce, nextCommitment, contractId])
```

The Ed25519 signature is over `intent`. The only profile word this contract accepts is `pad(32, "qvitrn-token-1")`. The only scheme word it accepts is `pad(32, "ed25519")`. A different scheme id is `downgrade`. A future lattice check is a new profile and a new contract, not a silent replacement of these two words.

## Refusal codes

Return the code and write no state. Spelling is fixed.

| Code | When |
|---|---|
| `absent-profile` | The intent has no profile id. |
| `unknown-profile` | The profile id is present and is not `qvitrn-token-1`. |
| `downgrade` | The call would accept a missing check, a previous profile, or a scheme other than `ed25519` in place of this profile. |
| `wrong-secret0` | The account recomputed from `secret_0` does not match the claimed account, or the witnessed `secret_0` is not the one registered for that account. |
| `issuer-mismatch` | An issuer-only action names an account or Ed25519 point other than the one bound for that `asset_id`. |
| `repeat-init` | Issuer setup or account registration is attempted again for an id that is already bound. |
| `reused-commitment` | The next commitment equals the commitment already stored, or it is already stored for another account. |
| `empty-next` | The next commitment is the all-zero word. |
| `overflow` | An addition, a mint, or an amount does not fit in `Uint<64>` or in the declared maximum supply. A cast is not the check. Refuse before the addition. |
| `underflow` | A subtraction exceeds the balance or lot held for that key. |
| `replay` | The nonce, intent, or replay key was already consumed, including the same intent on another contract or another `asset_id`. |
| `stale-state` | The presented state word or nonce is not the one stored for that `(account, asset_id)`. |
| `cross-asset` | The intent's `asset_id` is not the `asset_id` in the key it reads or writes. |
| `bad-committee` | The maintenance committee is not Mode A or Mode B under the rules in the next section. |

## File ownership

Branch name: `agent/NN-slug`. Each agent edits only its glob. A needed edit outside that glob is a handoff to agent 24, not a cross-edit.

Shared bans, in addition to the per-line ban: do not edit `contracts/qvitrn-hybrid-3.compact`; do not merge branches except agent 24 at Wave 4; do not edit MIP PR #462; do not delete `run-log.md` history (append a short dated public note only). `run-log.md` is not owned by one agent.

`contracts/qvitrn-hybrid-4.compact` is only the shell: constructor, issuer state, and account identity. Fungible, NFT/SFT, and data transitions live in the module files below. If the compiler cannot see a module, stop and hand the inclusion to agent 24.

```
01 | scripts/preprod/** | must-not-edit: contracts/**, src/**, evidence/**, scripts/runner/**, docs/interface-contract.md
02 | scripts/runner/** | must-not-edit: contracts/**, scripts/preprod/**, evidence/runs.json, docs/interface-contract.md
03 | contracts/qvitrn-hybrid-4.compact | must-not-edit: contracts/qvitrn-hybrid-3.compact, contracts/hybrid4/**, src/mode1/**, docs/interface-contract.md
04 | checker/issuer/** | must-not-edit: contracts/qvitrn-hybrid-3.compact, contracts/qvitrn-hybrid-4.compact, contracts/hybrid4/**
05 | src/profile/** | must-not-edit: contracts/qvitrn-hybrid-3.compact, contracts/qvitrn-hybrid-4.compact, contracts/hybrid4/**
06 | contracts/hybrid4/fungible.compact | must-not-edit: contracts/qvitrn-hybrid-3.compact, contracts/qvitrn-hybrid-4.compact, src/mode1/**
07 | contracts/hybrid4/nft-sft.compact | must-not-edit: contracts/qvitrn-hybrid-3.compact, contracts/qvitrn-hybrid-4.compact, src/mode1/**
08 | contracts/hybrid4/data.compact | must-not-edit: contracts/qvitrn-hybrid-3.compact, contracts/qvitrn-hybrid-4.compact, src/mode1/**
09 | scripts/invariants/arithmetic/** | must-not-edit: contracts/qvitrn-hybrid-3.compact, src/mode1/**
10 | scripts/invariants/replay/** | must-not-edit: contracts/qvitrn-hybrid-3.compact, src/mode1/**
11 | src/mode1/custody.ts, src/mode1/custody*.test.ts | must-not-edit: contracts/**
12 | src/mode1/keychain/** | must-not-edit: contracts/**
13 | src/mode1/backup.ts, src/mode1/recovery/** | must-not-edit: contracts/**
14 | scripts/tester/deploy.mjs, scripts/tester/deploy*.test.mjs | must-not-edit: contracts/**
15 | src/governance/** | must-not-edit: src/mode1/**, src/profile/**, contracts/hybrid4/**
16 | contracts/qvitrn-grade2.compact, scripts/grade2/** | must-not-edit: src/mode1/**, src/profile/**, contracts/hybrid4/**, contracts/qvitrn-hybrid-3.compact, contracts/qvitrn-hybrid-4.compact
17 | scripts/check-evidence.mjs, scripts/evidence-schema.* | must-not-edit: evidence/runs.json
18 | evidence/validators/** | must-not-edit: evidence/runs.json
19 | package.json, package-lock.json | must-not-edit: contracts/**, src/**
20 | .github/workflows/supply-chain*.yml, scripts/supply-chain/** | must-not-edit: contracts/**, package.json, package-lock.json
21 | docs/qvitrn-token-1.md, docs/audit/** | must-not-edit: docs/interface-contract.md, docs/threat-map.md, docs/sources.md, docs/repo-map.md
22 | README.md, SECURITY.md, SETUP.md, docs/drafts/mip-*.md | must-not-edit: docs/interface-contract.md, docs/qvitrn-token-1.md, contracts/**
23 | desk/** | must-not-edit: contracts/**, docs/interface-contract.md
24 | docs/interface-contract.md, docs/release/** | must-not-edit: contracts/qvitrn-hybrid-3.compact
25 | implementations/second/** | must-not-edit: contracts/**, src/**
26 | docs/repo-map.md | must-not-edit: every path other than docs/repo-map.md
27 | specs/**, docs/institutional/** | must-not-edit: contracts/**, desk/**
28 | docs/threat-map.md, docs/sources.md | must-not-edit: docs/qvitrn-token-1.md, contracts/**
29 | docs/benchmarks.md, scripts/bench/** | must-not-edit: contracts/**, evidence/**
```

Agents 03–10 do not edit the historical hybrid-3 file. Agents 11–14 do not edit Compact contracts. Agents 15–16 do not edit custody or asset-state code. Agents 17–18 do not rewrite historical evidence rows. Agents 19–20 do not change cryptographic semantics. Agents 21–23 state only what code and tests already show. Only agent 24 edits the release manifest (`docs/release/**`).

## Evidence levels

Name the level on every claim in a report, README, public page, or MIP note.

| Level | Definition |
|---|---|
| L0 | The design is written down. Nothing was run. |
| L1 | A model test passed (JavaScript or another model). That shows the design is internally consistent. It is not a compiled-circuit proof. |
| L2 | The Compact compiler accepted the contract. State whether this was a type-check (`--skip-zk`) or full key generation, and name the compiler and language versions. |
| L3 | Tests executed the compiled circuit on a local network. |
| L4 | The contract was deployed on Preview or Preprod. Cite public transaction ids. Do not relabel one network as the other. |
| L5 | An independent review or audit exists, and the report is published. |

A test that does not import the code it claims to test is a sketch. Label it as a sketch. A compile is not a proof. A JavaScript check is not a Compact proof. A Preview deployment is not a mainnet release.

## Maintenance modes

Decide in this order. The first match wins. Any refusal uses `bad-committee`.

1. `threshold == 0` → refuse.
2. `length == 1` → refuse. A single key is not a destroyed key and it is not a mode.
3. `length == 0` and `threshold >= 1` → **Mode A** (immutable). Accept it even though the threshold is greater than the length. Nobody can sign, so the verifier keys cannot be replaced. This is the empty-committee lock.
4. `length >= 2` and `threshold == 1` → refuse.
5. `length >= 1` and `threshold > length` → refuse.
6. `length >= 2` and `threshold >= 2` and `threshold <= length` → **Mode B** (governed).
7. Anything else → refuse.

Mode B members are named. Changes are written to a public log. The record states that rotation to a post-quantum maintenance authority waits until Midnight provides one. Until then a Mode B committee is a classical trust point. "Verifier keys have not changed" is not the same claim as "the contract is immutable."

Do not describe a length-1 committee as destroyed, empty, or Mode A.
