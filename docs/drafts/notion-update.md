# Draft update for the Notion paper (not posted)

This is matching text for the Q-VITRN token standard paper in Notion, for Grok Bot to review. It has **not** been pasted into Notion, and no Notion page was edited.

Use this wherever the paper talks about the Preview authority lock, Grade 2 mint, Mode 1 balances, or the Mode 1 `user` account. Owner decision: Mode 1 is not redeployed; the indexed evidence stays.

## Authority lock

The authority-lock claim is checked on Grade 2 contract `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a`. On 6 Dec 2026 (Asia/Calcutta), `npm run read-preview` in the review repo showed maintenance committee length 0, threshold 1, counter 1. An empty committee cannot sign a verifier-key replacement.

Mode 1 (`f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c`) and Mode 2 (`7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2`) are a known limit: each still has a one-key maintenance committee (length 1, threshold 1) on the same reading. That one key can still replace the contract's verifier keys. It cannot read a spend secret, but it is an upgrade path the holder has to trust.

Do not say the Mode 1 or Mode 2 maintenance authority was "destroyed". A committee of length 1 is a key replacement, not an empty committee. Mode 1 is not being redeployed.

## Grade 2 mint

In `qvitrn-grade2.compact`, circuit `mint` opens both pinned officers in the same proof. Officer A is opened with witnesses `pqSecret()` and `nextSecret()`. Officer B is opened with `officerBSecret()` and `officerBNext()`. Both Ed25519 signatures are checked over the same mint intent. The circuit requires both preimages and both signatures in that one proof. It does not check that the two officers are distinct parties, or that their secrets were held separately before the proof was built. The party who builds the mint proof therefore holds both officers' current secrets. That is a trust assumption, not something the circuit enforces.

## Evidence after the 6 Dec 2026 desk spend

Add this row after the 5 Dec 2026 desk spend (run 47535183818, balances 17 and 8). Do not delete earlier rows.

- Run [47565937779](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47565937779), profile `desk`, Compact 0.37.0, contract `f125cd8d…`.
- Identifier `0033e4740461ccceb839f5658d52a77c2f93276709b34a5c1889af69667819d8d8`.
- Indexer hash `c83ba695fe41fff3eb0b371fac6ae11bff767f76ace8c0b91cbdc09d78e5d043`.
- Block 413969, hash `c890176e9b0f53c08a938ae7493c0ebccf67ffdadd96d2c138892004ccc2b8bf`, 02:24:42 IST on 6 Dec 2026 (Asia/Calcutta).
- `account-user` sent 1 token to `account-a`.
- After the spend: `account-a` 18 (commitment `75093a6a…`), `account-user` 7 (commitment `8281ea05…`), `user` 0 (commitment `79ca3dd5…`). Mode 1 state sha256 `cc2fd4dd87bc1e86a65e8a2cdd9b19dea1a8cb27f8f5f70537edf890b392aeab`.
- The review repo's `npm run check-evidence` reports `found 79, missing 0, other-contract 0, unlisted 0`.

## Account `user` is retired

The Mode 1 account named `user` is retired. Its live commitment equals `keyOf(f125cd8d…, "user", 0x07…07)`, the published test secret from the worked vector, so the hash lock is void. A spend still needs the Ed25519 key, which is in the private `qvitrn-prove-run` history. It holds 0 tokens. Do not write "burned", and do not reuse a vector value as a secret.

## Unchanged

Classic ML-DSA-65 remains the default off-chain successor key. `provesHardware=false` and `qrng=false` are unchanged. The Compact proof is still an elliptic-curve zk-SNARK; end-to-end, a spend is not post-quantum until Midnight replaces its prover. Do not use "first", "only", or "better than" as a ranking claim. Do not add customer or revenue claims. Do not claim a spend path or a keychain path that the review app does not implement.
