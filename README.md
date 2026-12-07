# Q-VITRN: post-quantum hybrid token and asset standard on Midnight (review repo)

Q-VITRN protects token and asset ownership against quantum attacks. A large quantum computer running Shor's algorithm can recover an elliptic-curve private key from its public key, which would let an attacker sign as the owner. Q-VITRN adds a one-time hash lock that Shor's algorithm does not break, so a stolen signing key alone cannot move an asset.

## Public claim

Q-VITRN is a post-quantum-resistant Keccak-256 hash-locked hybrid token and asset authorization standard for Midnight, with Preview evidence and a versioned migration path for future Midnight-supported lattice verification.

The current Compact proof system, the Ed25519 gate, the maintenance governance, and the Preview deployment are not fully post-quantum and are not mainnet-ready. The specification is [docs/qvitrn-token-1.md](./docs/qvitrn-token-1.md).


## Reviewer answers

Each answer names the profile it applies to. Mode 1 is the deployed Preview contract `f125cd8d…` (`contracts/qvitrn-hybrid-3.compact`). hybrid-4s is `contracts/qvitrn-hybrid-4.compact`. It has a key-generation measurement and no Preview transaction.

**What Keccak-256 protects.** Mode 1: the one-time secret preimage of `keyOf` (domain `qvitrn-hybrid-key3`). A 256-bit digest has about 128-bit Grover-style preimage security. It is not a signature. hybrid-4s: the same preimage check, domain `qvitrn-hybrid-key4`, and the account id is `accountOf(secret0)`.

**What Ed25519 still does.** Mode 1 and hybrid-4s: a classical signature over the 32-byte Keccak digest of the intent. Recovering that key does not open the hash lock.

**What the Compact proof assumes.** Mode 1 and hybrid-4s: Midnight's elliptic-curve zk-SNARK. That assumption is classical. It is not the hash lock.

**Who pays fees.** Mode 1 tester path: one fee wallet. hybrid-4s: not deployed, so there is no fee payer.

**Where secrets are stored.** Mode 1 desktop gate (`src/mode1/custody.ts`): the next secret is written to the OS keychain, or a mode-0600 file if the keychain write fails, and an AES-256-GCM backup is sealed, before a proof starts. hybrid-4s uses the same client rule. It has not been exercised on chain.

**If a secret is lost.** Mode 1: after the chain rotates, loss of both the stored next secret and the sealed backup freezes the account. There is no issuer restore. A crash before acceptance leaves the current secret usable. hybrid-4s: the same rule, not deployed.

**Can a phone prove a Mode 1 spend?** No. The Mode 1 spend key is 553,678,623 bytes. The hybrid-4s spend key measured on run 47695907648 is 553,678,182 bytes (key generation, 229.61 s, not a proof). A phone does not prove either profile.

**How a holder migrates.** Not automatic, on either profile. The holder spends the hash lock into a new contract. hybrid-4s does not rewrite `f125cd8d…`. A future lattice check is a new profile.

**What is recorded on chain.** Mode 1: the commitment, the Ed25519 point, and the asset state. The secret is a witness and is not written. hybrid-4s: the same shape, no deployment.

**What an evidence record proves.** For Mode 1, Mode 2, and Grade 2: the indexer has the listed Preview transactions. `npm run check-evidence` reports found 80, missing 0. It does not prove a hybrid-4s spend. There is none.

**What is Preview-only.** Every deployed contract. hybrid-4s is not deployed. Nothing here is mainnet.

**What is not audited.** Mode 1, Mode 2, Grade 2, and hybrid-4s.


This is a token and asset contract for **Midnight Preview** where every spend has to pass two checks:

1. **A hash lock.** Each account stores `keyOf = Keccak-256(domain, contract, account, secret)`. To spend, the holder proves they know `secret` (a private input to the proof) and commits to the next one, `nextKey = keyOf(..., nextSecret)`. The commitment rotates on every spend, so a secret opens the account once.
2. **An Ed25519 signature** over the same 13-field intent (chain, contract, account, asset, token, previous state, recipient, data, op, amount, nonce, next key).

Both are asserted inside the Compact circuit (`contracts/qvitrn-hybrid-3.compact`, `register` at line 83, `spend` at line 101). The hash half is the part meant to survive a quantum attacker who recovers the Ed25519 key. The proof system itself is not post-quantum (see Limits).

This repo is for review. It has the contracts, an independent `keyOf` checker, the desktop custody library with its tests, a read-only check of the live Preview contracts, and a local build of the desk page. **Setup and test steps are in [SETUP.md](./SETUP.md).** Custody rules and known issues are in [SECURITY.md](./SECURITY.md).

The proposal text is MIP pull request [midnightntwrk/midnight-improvement-proposals#462](https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462) (open, not accepted).

## Deployed on Midnight Preview

| Profile | Contract | Source | Indexer reading on 2026-12-06 (IST) |
|---|---|---|---|
| Mode 1 | `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` | `contracts/qvitrn-hybrid-3.compact` | maintenance committee **1** key (length 1, threshold 1); accounts `account-a` (18), `account-user` (7), `user` (0, retired); minter `account-a` |
| Mode 2 (optional) | `7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2` | `contracts/qvitrn-rev-3.compact` | maintenance committee **1** key |
| Grade 2 | `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a` | `contracts/qvitrn-grade2.compact` | maintenance committee **0** (the authority-lock check) |

Recheck these yourself with `npm run read-preview` (SETUP.md step 5). Mode 1 was deployed with Compact 0.36.1 (`pragma language_version 0.28.0`, run log of job 47347481270); the compiler used for Mode 2 is not recorded in this repo. The files here carry `0.29.0` so they compile with Compact 0.37.0; that pragma line is the only difference from the copies in MIP #462. Grade 2 was deployed with Compact 0.37.0. For Mode 1, the `register` and `spend` verifier keys from compiling `contracts/qvitrn-hybrid-3.compact` with Compact 0.37.0 byte-match the ones stored on `f125cd8d…` (`npm run check-verifier-keys -- mode1`, SETUP.md step 5b). Mode 2 and Grade 2 were not compared.

The desk page from this repo is hosted at both <https://qvitrn-mode1-desk.netlify.app/> and <https://qvitrn-standard.netlify.app/>. They are the same review build. The public evidence for the Preview runs is the indexer transaction hash in [EVIDENCE.md](./EVIDENCE.md), re-checked with `npm run check-evidence` (`found 80, missing 0, other-contract 0, unlisted 0`). Links to the runner logs are labelled private and are not required to check the hashes.

## Layout

```
contracts/            Compact source: Mode 1 (qvitrn-hybrid-3), Mode 2 (qvitrn-rev-3), Grade 2
checker/              check-keyof.py and vectors-hybrid3.json, copied from MIP #462
scripts/keyof.mjs     the same checks in JavaScript (+ keyof.test.mjs)
scripts/read-preview.mjs        read-only indexer check of the three contracts
scripts/midnight-proof-server-check.mjs   refuses a non-loopback proof server, expects 9.0.2 on /version
scripts/qvitrn-desk.mjs         CLI for the custody library (store next secret + sealed backup)
scripts/serve-desk.mjs          serves desk/ on 127.0.0.1 (and forwards /proof-server/* to 127.0.0.1:6300)
scripts/build-desk.mjs          static copy of the desk for hosting (desk-site/)
scripts/check-evidence.mjs      looks up every identifier in evidence/runs.json, prints entryPoint, and flags indexed actions missing from the file
scripts/check-verifier-keys.mjs compares locally compiled verifier keys to a deployed contract
scripts/tester/                 tester spend path: single-wallet run (deploy, lock, one issue, one spend), single register/issue/transfer, guards, custody restore
scripts/evidence-verify.mjs     re-verifies evidence/runs-<date>.json on the indexer (used by check-evidence)
.github/workflows/tester-run.yml  manual Preview run of the single-wallet tester path on a GitHub runner (proof server 9.0.2 on loopback)
evidence/runs.json    transaction identifiers from the Preview run logs
src/mode1/            custody.ts, backup.ts, successor.ts and their tests
desk/                 review build of the desk page (index.html, app.js)
```

## Limits

- **Preview only.** Nothing here is on mainnet. Do not use real funds.
- **The Compact proof is an elliptic-curve zk-SNARK.** End-to-end, a spend is not post-quantum until Midnight replaces its prover. The Ed25519 half is classical.
- **No ML-DSA check on chain.** Compact cannot verify ML-DSA-65. `successor.ts` cuts and seals an ML-DSA-65 key off chain for a future exit; the contract does not check it.
- **Authority lock is checked on Grade 2.** Contract `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a` has maintenance committee length 0 (threshold 1, counter 1), as `npm run read-preview` shows. An empty committee cannot sign a verifier-key replacement.
- **Known limit: Mode 1 and Mode 2 keep a one-key maintenance committee.** On `f125cd8d…` and `7e676d25…`, `npm run read-preview` shows length 1 and threshold 1. That one key can still replace the contract's verifier keys. It cannot read a secret, but it is an upgrade path the holder has to trust. Mode 1 is not being redeployed; the indexed evidence stays.
- **Grade 2 mint trust assumption.** Circuit `mint` in `contracts/qvitrn-grade2.compact` (line 203) opens both officers in the same proof: officer A through witnesses `pqSecret()` / `nextSecret()`, officer B through `officerBSecret()` / `officerBNext()` (lines 236–237), and checks both Ed25519 signatures over the shared mint intent (lines 260–261). The circuit requires both preimages and both signatures in that one proof. It does not check that the two officers are distinct parties, or that their secrets were held separately before the proof was built. The party who builds the mint proof holds both officers' current secrets. That is a trust assumption, not something the circuit enforces.
- **Phones cannot prove a Mode 1 spend.** The spend proving key is about 529 MiB (553,678,623 bytes on the 5 Dec 2026 run). Proofs ran on an 8 GB GitHub runner with 10 GB of added swap. A separate hash-only circuit measured 412 MiB peak in the proof server; it is a different profile, not Mode 1, and was not run on a phone.
- **The desktop sender is step 8.** `scripts/tester/` uses `src/mode1/custody.ts` store-first for register and every spend. One fee wallet pays the fees. `npm run check-evidence` exits 1 unless that record says `feeWallets: 1` and `token` is `fungible`. The indexed Preview spends are in [EVIDENCE.md](./EVIDENCE.md).
- **Not audited.**

## Desk page

Both hosted URLs serve this page (deploy `6b14f1b9` on qvitrn-standard, 6 December 2026). It only shows what it does:

- Send stays disabled and says it is not built. The page does not prove, sign or submit.
- It holds no secret. There is no `localStorage` copy and no backup download.
- The keyOf checker uses the published vector inputs (`f125cd8d…`, `account-a`, `0x07…`) and computes the refusal lines.
- Balance is not read on the page. `npm run read-preview` does that.
- The sample is described as a sample.
- `@noble/hashes` is served from `vendor/` instead of a CDN.

## License

No license has been chosen yet. The source repositories have none. Until one is added, all rights are reserved by the author.
