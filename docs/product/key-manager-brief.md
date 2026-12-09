# Deploy-time key manager

**Status: plan.** Task H groundwork. No key material is written here. Symbols only: secret `S`, coefficient `A`, shares 1, 2, and 3.

The committee handoff result is not in this branch. There is no `agent/33` branch on origin and no Task C record in this tree. This page does not claim that Midnight Preview accepts a 3-key, threshold-2 maintenance committee. That claim waits on a throwaway contract whose indexer readback is stored by Task C.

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

**Multi-key handoff.** A Hyperlane fork has been reported, outside this repository, to have installed a multi-key maintenance committee. That report is not in this tree, it was not re-run here, and it is not evidence. It stays untested until Task C records a throwaway Preview contract: deploy, replace the authority with three verifying keys and threshold 2, then read the indexer. `scripts/maintenance-record.mjs` would label length at least 3 and threshold at least 2 a "governed lock" if those numbers came back. The label is not a pass. A 2-of-2 committee is not that label.

## Readback

Submit is not the handoff. The handoff is the indexer returning length, threshold, counter, and the SHA-256 of every committee key, matching the intent. `npm run check-evidence` already compares stored maintenance records with the indexer. A Task C throwaway must not be folded into the canonical evidence until that comparison is clean. This branch does not contain that result.

## Holder seed chain and journal

Holders do not use the maintenance key. The planned L1 chain is on `origin/agent/11-seed-chain` in `src/mode1/seed.ts`. It is not on `origin/main`, and this branch does not vendor it. Keccak-256 below is Compact's concatenation of 32-byte fields, not NIST SHA3-256. `n` is a 32-byte little-endian integer. `secret_0` takes no account id.

```
secret_0   = keccak256(pad32("qvitrn-secret-0") || seed || contractId || slot)
secret_n   = keccak256(pad32("qvitrn-secret-n") || seed || contractId || account || n)   # n >= 1
accountSeed = keccak256(pad32("qvitrn-account-seed4") || secret_0)
account     = keccak256(pad32("qvitrn-account4") || accountSeed)
```

The holder journal on that branch is in memory only. It stores a status (`preparing`, `proving`, `confirmed`, `failed`) and the index `n`. It does not store a seed, a secret, or a commitment. `preparing` is written before a prove. `n` advances only when the chain commitment equals the next commitment. If both live copies and the seed are gone, recovery is `irrecoverable`.

`scripts/deploy-journal.mjs` on main is a different journal: the deployer's intent (address chosen once; phases `idle`, `planned`, `submitted`, `confirm-timeout`, `needs-operator`, `confirmed`). It is not the holder journal. Neither journal is a place for a maintenance key or a Shamir share.

## Not in this plan

No deploy of a 3-key committee onto Mode 1, hybrid-4s, Grade 2, or hybrid-5. No statement that Preview accepted threshold 2. No treatment of Shamir reconstruction as a committee signature. No real keys.
