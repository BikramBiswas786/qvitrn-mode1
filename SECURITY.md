# Security and custody

This code is unaudited and runs on Midnight Preview only. Do not put real funds behind it.

## The custody rule (what the contract enforces)

A Mode 1 spend (`contracts/qvitrn-hybrid-3.compact`, `spend`) must open the current commitment with `pqSecret()` (line 130) and commit to the next one with `nextSecret()` (line 131). The next key cannot be empty (line 132) or equal to the current one (line 133). When the chain accepts the spend, `keyHash` for that account becomes `nextKey` (line 241).

So:

- **Before the chain accepts a spend**, the current secret still opens the account. A crash, a failed proof or a dropped transaction does not freeze anything.
- **After the chain accepts a spend**, only the next secret opens the account. If that next secret was not stored, the account is **frozen with no recovery**. There is no issuer override, no admin key in the contract, and no support recovery. This is intended.
- **Authority lock is checked on Grade 2** `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a`, which has maintenance committee length 0 (threshold 1, counter 1; `npm run read-preview`). An empty committee cannot sign a verifier-key replacement.
- **Known limit: Mode 1 and Mode 2 keep a one-key maintenance committee.** `f125cd8d…` and `7e676d25…` each show length 1 and threshold 1. That key could replace the contract's verifier keys. It cannot read a secret, but it is an upgrade path the holder has to trust. Mode 1 is not being redeployed; the indexed evidence stays.
- **Grade 2 mint is a trust assumption, not a circuit-enforced split.** `mint` in `contracts/qvitrn-grade2.compact` takes both officers' current secrets and next secrets as witnesses of one proof (`pqSecret` / `nextSecret` for officer A, `officerBSecret` / `officerBNext` for officer B) and checks both Ed25519 signatures over the same intent. The party who builds that proof therefore holds both officers' secrets. The circuit does not check that the secrets were held by two separate parties beforehand.

A Preview account has already frozen this way: Mode 1 at `b458df18…` (per MIP #462, `custody-note.md`), where the next secret of an issue was not kept.

## The desktop gate (`src/mode1/custody.ts`)

`prepareSpendCustody({ account, passphrase })` must succeed before a sender proves:

1. Generate a 32-byte next secret (never all zero).
2. Store it in the OS keychain and read it back (`secret-tool` on Linux, `security` on macOS, PasswordVault on Windows). If that fails, write it to `~/.qvitrn/mode1/<account>.secret` with mode 0600, fsync, and read it back.
3. Cut an ML-DSA-65 key (`successor.ts`) and seal it with the next secret in one AES-256-GCM backup (PBKDF2 passphrase, at least 8 characters). Open the backup again and compare.
4. Write the backup, the ML-DSA key and a receipt (hashes only) as 0600 files, then re-verify everything with `confirmCustody`.

Any failure returns `{ ok: false }` and `mayBroadcast()` returns false. The CLI (`scripts/qvitrn-desk.mjs`) exits 2. The tests in `src/mode1/custody.test.ts` cover the refusals.

## Known issues

1. **Re-arming overwrites a pending next secret.** Every call to `prepareSpendCustody` generates a new next secret and replaces the stored secret, backup and receipt. Nothing records that an earlier secret was already used in a proof or broadcast. If a sender proves and submits with next secret N1, then arms again (for example after a timeout) before knowing whether the first transaction was accepted, N1 is overwritten. If the first transaction is then accepted, the chain expects N1 and the account is frozen. Reproduce: run step 7 of SETUP.md twice and compare `sha256sum custody/account-test.secret`. Fix needed: keep the previous armed secret until the chain shows which commitment is live, and record a "submitted" phase.
2. **The gate is not wired into a spend path.** Nothing in this repo proves or submits a transaction, and no spend has been made through `prepareSpendCustody`. The 5 Dec 2026 Preview spend (job 47535183818) used its own inline store: a 0600 file on a GitHub runner, which has no keychain.
3. **macOS passes the secret on the command line.** The macOS branch runs `security add-generic-password … -w <secret>`, so the secret is briefly visible to other processes of the same user (`ps`). Linux and Windows pass it on stdin.
4. **Keychain paths are untested on real keychains.** The test uses a fake hook (`QVITRN_KEYCHAIN`). Only the 0600-file fallback was exercised on real storage.
5. **`chainAccepted` is never set.** The receipt is written with `phase: "armed", chainAccepted: false`. Nothing updates it after a spend, so `confirmCustody` cannot tell a fresh gate from a used one.
6. **Phones cannot prove.** `phoneCanProve()` returns false. There is no remote prover: `scripts/midnight-proof-server-check.mjs` refuses any proof server that is not on loopback, because the proof server sees the private inputs.

7. **Account `user` on Mode 1 is retired.** Its live commitment `79ca3dd5…` equals `keyOf(f125cd8d…, "user", 0x07…07)`, the published test secret from the worked vector (SETUP.md step 5). The hash lock is therefore void. A spend still needs the Ed25519 key, which is in the private `qvitrn-prove-run` history. It holds 0 tokens. Do not reuse a vector value as a secret.

## Reporting

This is a review repo. Open an issue in this repository, or say so in the review thread. Do not post secrets, preimages or passphrases in an issue.
