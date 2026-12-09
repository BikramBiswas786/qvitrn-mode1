# Deploy-time key manager

**Status: plan, plus one recorded throwaway.** No key material is written here. Symbols only: secret `S`, coefficient `A`, shares 1, 2, and 3.

Task C is recorded in [evidence/handoff-preview.json](../../evidence/handoff-preview.json) and [docs/runbooks/maintenance.md](../runbooks/maintenance.md). Preview run 48178714263 deployed throwaway `26a3cf6de6e100292175429c9a80ec05312bd2b5260258cf93874c91d36dbff2`. The handoff read back length 3, threshold 2, counter 1, and the three committee-key SHA-256 values matched (identifier `00536f983af43fabfead81f9c8bde5681cf5b1a221a40ad2a02db278486e0d674e`). One key was refused (`Transaction submission error`, no transaction, readback unchanged). Two keys landed (identifier `007340ec0bfbbb7381f6079da5a90b95d56e26e348239eb8e1a2b530f1fcbd480b`) and the readback became length 0, threshold 1, counter 2. That is an empty committee, not a second 2-of-3. Shamir restore from two shares passed. One share failed. A wrong share failed. This does not change Mode 1, Mode 2, either hybrid-4s, Grade 2, or hybrid-5. Grade 2s `949d4b7a…` is still one key. Its deploy maintenance key was not saved in the public artifact, so it cannot be handed off.

## Two keys, not one

The maintenance signing key and the holder seed are different secrets.

Midnight.js samples a maintenance signing key at deploy unless the caller passes one. The [keys and addresses](https://docs.midnight.network/concepts/keys-and-addresses) page says that key is not derived from the wallet seed, and that a committee verifies Schnorr or ECDSA over secp256k1. The key can insert a verifier key, remove one, or replace the authority. It cannot open a holder secret.

The holder seed feeds the seed chain below. It does not go in this manager. An operator who can rebuild holder secrets is an admin key. That is out of scope.

## Generation

Generate the maintenance key in the process that will submit it, using the library call Midnight documents (`sampleSigningKey`), until a secp256k1 Schnorr or ECDSA HSM check is recorded. The Ed25519 checks in [hsm-ed25519-checks.md](hsm-ed25519-checks.md) are for the holder signature, not for this key.

Before any authority change, seal the key and read it back, as `scripts/tester/deploy-key.mjs` already does for a fresh tester contract: PBKDF2-SHA-256 and AES-256-GCM, mode `0600`, refuse if the decrypt does not match. Plaintext is not the handoff artifact. This plan does not change that script.

## Shamir split (2-of-3 example)

The split is an off-chain backup of one secret. It is not an on-chain committee and it is not a ledger threshold.

Over a field large enough for a 32-byte string, choose a non-zero `A` and set share `i` to `S + A·i` for `i` in {1, 2, 3}. Any two shares recover `S`. One share does not. The three roles are deploy operator, second holder, and cold holder. Reconstruct in memory, use the secret for one maintenance transaction, then zeroize it. Do not write shares into git, evidence files, or either journal.

Two shares still reconstitute one key. They do not make the ledger require two signatures.

## Handoff: two possibilities

**Single maintenance key.** This is what Midnight publications describe today. The [updatability guide](https://docs.midnight.network/guides/updatability) says only single-key authorities with threshold 1 are supported, and that multi-key threshold authorities are planned. The published `replaceAuthority` example takes one new signing key. The handoff this repo has actually run is narrower: `scripts/tester/authority.mjs` replaces a fresh 1-of-1 with an empty committee and reads the indexer. Grade 2 `8d15ef41…` and hybrid-5 `8b6b569d…` are that empty shape (length 0). Mode 1 `f125cd8d…`, Mode 2 `7e676d25…`, and both hybrid-4s contracts are still length 1. Emptying the committee is one-way: nobody can insert a later verifier key on that address.

**Multi-key handoff.** A Hyperlane fork has been reported, outside this repository, to have installed a multi-key maintenance committee. That report is not evidence. The evidence is the throwaway above: Preview did accept three keys and threshold 2 on `26a3cf6d…`, then a two-key update replaced that committee with an empty one. `scripts/maintenance-record.mjs` would label length at least 3 and threshold at least 2 a "governed lock" if those numbers came back. The label is not a pass. A 2-of-2 committee is not that label. The throwaway is not in evidence/runs.json. `npm run check-evidence` does not count it.

## Readback

Submit is not the handoff. The handoff is the indexer returning length, threshold, counter, and the SHA-256 of every committee key, matching the intent. `npm run check-evidence` compares stored maintenance records in evidence/maintenance.json with the indexer. The throwaway readback is in evidence/handoff-preview.json. It is not folded into evidence/runs.json, because its final committee is empty and its script-captured `tx` fields are null; the lookup identifiers are in the runbook table.

## Holder seed chain and journal

Holders do not use the maintenance key. The planned Mode 1 chain is on `origin/agent/11-seed-chain` in `src/mode1/seed.ts`. It is not on `origin/main`, and this branch does not vendor it. hybrid-5 recovery uses `scripts/hybrid5/seed-chain.mjs`. The public transcript is `evidence/hybrid5-recover-transcript.json`. It contains no seed. Keccak-256 below is Compact's concatenation of 32-byte fields, not NIST SHA3-256. `n` is a 32-byte little-endian integer. `secret_0` takes no account id.

```
secret_0   = keccak256(pad32("qvitrn-secret-0") || seed || contractId || slot)
secret_n   = keccak256(pad32("qvitrn-secret-n") || seed || contractId || account || n)   # n >= 1
accountSeed = keccak256(pad32("qvitrn-account-seed4") || secret_0)
account     = keccak256(pad32("qvitrn-account4") || accountSeed)
```

The holder journal on that branch is in memory only. It stores a status (`preparing`, `proving`, `confirmed`, `failed`) and the index `n`. It does not store a seed, a secret, or a commitment. `preparing` is written before a prove. `n` advances only when the chain commitment equals the next commitment. If both live copies and the seed are gone, recovery is `irrecoverable`.

`scripts/deploy-journal.mjs` on main is a different journal: the deployer's intent (address chosen once; phases `idle`, `planned`, `submitted`, `confirm-timeout`, `needs-operator`, `confirmed`). It is not the holder journal. Neither journal is a place for a maintenance key or a Shamir share.

## Not in this plan

No deploy of a 3-key committee onto Mode 1, hybrid-4s, Grade 2, hybrid-5, or Grade 2s. The throwaway is the only recorded 3-key threshold-2 readback, and the two-key update emptied that committee. Shamir reconstruction is not a committee signature. No real keys. No claim that an HSM supports Ed25519 until a check in [hsm-ed25519-checks.md](hsm-ed25519-checks.md) is filled in.
