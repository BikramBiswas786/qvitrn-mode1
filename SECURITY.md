# Security and custody

This code is unaudited and runs on Midnight Preview only. Do not put real funds behind it.

## The custody rule (what the contract enforces)

A Mode 1 spend (`contracts/qvitrn-hybrid-3.compact`, `spend`) must open the current commitment with `pqSecret()` (line 130) and commit to the next one with `nextSecret()` (line 131). The next key cannot be empty (line 132) or equal to the current one (line 133). When the chain accepts the spend, `keyHash` for that account becomes `nextKey` (line 241).

So:

- **Before the chain accepts a spend**, the current secret still opens the account. A crash, a failed proof or a dropped transaction does not freeze anything.
- **After the chain accepts a spend**, only the next secret opens the account. If that next secret was not stored, the account is **frozen with no recovery**. There is no issuer override, no admin key in the contract, and no support recovery. This is intended.
- Mode 1 and Mode 2 on Preview still have a one-key **maintenance committee** (see `npm run read-preview`). That key could replace the contract's verifier keys. It cannot read a secret, but it is an upgrade path the holder has to trust. Grade 2 shows an empty committee.

A Preview account has already frozen this way: Mode 1 at `b458df18…` (per MIP #462, `custody-note.md`), where the next secret of an issue was not kept.

## The desktop gate (`src/mode1/custody.ts`)

`prepareSpendCustody({ account, passphrase })` must succeed before a sender proves:

1. Generate a 32-byte next secret (never all zero).
2. Store it in the OS keychain and read it back (`secret-tool` on Linux, `security` on macOS, PasswordVault on Windows). If that fails, write it to `~/.qvitrn/mode1/<account>.secret` with mode 0600, fsync, and read it back.
3. Cut an ML-DSA-65 key (`successor.ts`) and seal it with the next secret in one AES-256-GCM backup (PBKDF2 passphrase, at least 8 characters). Open the backup again and compare.
4. Write the backup, the ML-DSA key and a receipt (hashes only) as 0600 files, then re-verify everything with `confirmCustody`.

Any failure returns `{ ok: false }` and `mayBroadcast()` returns false. The CLI (`scripts/qvitrn-desk.mjs`) exits 2. The tests in `src/mode1/custody.test.ts` cover the refusals.

## Known issues

1. **Fixed: re-arming overwrote a pending next secret.** Before this change every `prepareSpendCustody` call generated a new next secret and replaced the stored secret, backup and receipt, so a retry after a timeout could freeze an account whose first transaction was later accepted. Now an armed (pending) secret is never replaced: a second call returns `reused: true` with the same secret, a pending record that does not verify is refused rather than overwritten, and `settleSpendCustody` promotes the pending secret to current only when the indexer shows `keyOf(pending)` for that account. Test: `src/mode1/custody-pending.test.ts` ("old bug: …") fails against the previous `custody.ts` (commit ce2db59) and passes now.
2. **The gate is wired into the tester spend path, but no transaction has gone through it yet.** `scripts/tester/mode1.mjs` calls `storeCurrentSecret` before `register` and `prepareSpendCustody` before every spend, and stops before proving on any failure. Checked: unit tests and preflight refusals (SETUP.md, "What was verified"). Not checked: a Preview run through this code. The 5 Dec 2026 Preview spend (job 47535183818) used its own inline store on a GitHub runner.
3. **macOS passes the secret on the command line.** The macOS branch runs `security add-generic-password … -w <secret>`, so the secret is briefly visible to other processes of the same user (`ps`). Linux and Windows pass it on stdin.
4. **Keychain paths are untested on real keychains.** The test uses a fake hook (`QVITRN_KEYCHAIN`). Only the 0600-file fallback was exercised on real storage.
5. **Fixed: `chainAccepted` is now set.** `settleSpendCustody` rewrites the receipt to `phase: "settled", chainAccepted: true` with the chain key it saw on the indexer.
6. **Phones cannot prove.** `phoneCanProve()` returns false. There is no remote prover: `scripts/midnight-proof-server-check.mjs` refuses any proof server that is not on loopback, because the proof server sees the private inputs.

7. **Account `user` on Mode 1 uses the published test secret.** Its live commitment `79ca3dd5…` equals `keyOf(f125cd8d…, "user", 0x07…07)`, the dummy secret from the worked vector (SETUP.md step 5). Its hash lock therefore protects nothing; only its Ed25519 key does. It holds 0 tokens. Treat it as a test account, and never reuse a vector value as a secret.

8. **Sealed CI backups expire.** The GitHub Actions workflow uploads only sealed custody files (90-day retention). If nobody restores them with `npm run custody:restore` before they expire, the accounts they cover are frozen. The passphrase is a repo secret and is never in the artifact.

## Reporting

This is a review repo. Open an issue in this repository, or say so in the review thread. Do not post secrets, preimages or passphrases in an issue.
