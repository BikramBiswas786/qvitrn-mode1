# MIP #462 update (posted)

This update was posted on [midnightntwrk/midnight-improvement-proposals#462](https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462) on 6 Dec 2026 (Asia/Calcutta). After the update the PR head is `ccced54a2665662be7b4d461fa31e521534a05e3` (44 commits; last commit 09:46 IST). What changed on the PR:

- The description now opens with a **How to test** section: the public review repo <https://github.com/BikramBiswas786/qvitrn-mode1>, a link to its SETUP.md, the read-only commands (`npm install`, `npm test`, `npm run keyof`, `npm run read-preview`, `npm run check-evidence` with the expected `found 80, missing 0, other-contract 0, unlisted 0`), and the note that primary evidence is the indexer hash per run; links to `qvitrn-prove-run` are private runner logs.
- The title is now "Q-VITRN: Keccak-256 preimage and Ed25519 asset standard on Midnight Preview". It no longer claims chain-enforced post-quantum security.
- Sections 1 to 4 below were applied to `mips/mip-xxxx-post-quantum-hybrid-token.md`. The line numbers refer to that file at `ccced54a…` (they are the same as at the earlier head `ea33441f…`, where this draft was written).

Still open on the MIP: the How to test section says the single-wallet tester step is coming in review-repo PR #2 and is not merged yet. Once PR #2 is merged, that line can point to SETUP.md step 8 instead. That edit needs the owner's go, like every MIP edit.

Owner decision: Mode 1 is not redeployed. The indexed evidence stays; new rows are added after it.

## 1. Authority lock: point it at Grade 2; do not say "destroyed" for Mode 1 or Mode 2

Status: applied (lines 123 and 197).

The maintenance-authority section already records the chain fact (around line 123): on `f125cd8d…`, `b458df18…`, and `7e676d25…` the indexer shows threshold 1, counter 1, and one Schnorr key; the log word "destroyed" is not a chain check; `8d15ef41…` is the address whose committee length is 0.

That conflicts with the "Verifier freeze" paragraph (around line 197), which still says a conforming deploy "destroys it" before `issue`. Replace that paragraph along these lines:

> **Verifier freeze.** Midnight installs a one-key classical Schnorr maintenance authority at deploy. That key can replace the spend verifier, which would remove the hash lock. The authority-lock claim is checked on Grade 2 `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a`, which has maintenance committee length 0 (threshold 1, counter 1; `npm run read-preview` in the review repo). An empty committee cannot sign a verifier-key replacement. Mode 1 (`f125cd8d…`) and Mode 2 (`7e676d25…`) are a known limit: each still has a one-key maintenance committee (length 1, threshold 1). A committee of length 1 is a key replacement, not an empty committee. Mode 1 is not being redeployed; the indexed evidence stays. A later prover change on an address that still has one key is a new deployment and fresh registers, not an in-place upgrade.

Sweep the rest of the MIP for "destroys" / "destroyed" used about the Mode 1 or Mode 2 maintenance key, and use the wording above instead. Keep the existing sentence that the log word "destroyed" is not a chain check.

`grade2.md` and `institutional.md` already describe Grade 2's empty committee as a chain fact, not as a claim that a secret was thrown away. Leave that wording.

## 2. Grade 2 mint: say the builder holds both officers' secrets

Status: applied (line 242).

`grade2.md` and `institutional.md` already state this accurately, and it matches `qvitrn-grade2.compact` circuit `mint` (line 203): officer A opens through witnesses `pqSecret()` / `nextSecret()`, officer B through `officerBSecret()` / `officerBNext()`, and both Ed25519 signatures are checked over the same mint intent. Keep that text, including:

> Both openings are witnesses of that one proof, so the machine that builds the mint holds both preimages and both next secrets. The two Ed25519 signatures do not split those witnesses.

If the main MIP body describes the two-officer mint more briefly (around line 242, "each opening a Keccak-256 preimage in the same mint"), add the same trust-assumption sentence there: the party who builds the mint proof holds both officers' current secrets; that is a trust assumption, not something the circuit enforces. The circuit does not check that the two officers are distinct parties, or that the secrets were held separately before the proof was built.

## 3. Evidence: add desk spend `0033e474…` after run 47535183818

Status: applied (line 148).

In the Mode 1 evidence row (around line 148), after the 5 December 2026 holder spend in run 47535183818 (block 410759, `account-a` 17, `account-user` 8, commitment `edf2278d…`), append:

> Later desk spend, 6 December 2026 (Asia/Calcutta): run [47565937779](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47565937779), profile `desk`, Compact 0.37.0. Identifier `0033e4740461ccceb839f5658d52a77c2f93276709b34a5c1889af69667819d8d8`, indexer hash `c83ba695fe41fff3eb0b371fac6ae11bff767f76ace8c0b91cbdc09d78e5d043`, block 413969, block hash `c890176e9b0f53c08a938ae7493c0ebccf67ffdadd96d2c138892004ccc2b8bf`, 02:24:42 IST. `account-user` transferred 1 fungible to `account-a`. Balances moved from 17 and 8 to `account-a` 18 (commitment `75093a6a2f39d971ae887866e17ed010ee8fdf7e42e4c83c585dcc2f50179e8c`, unchanged) and `account-user` 7 (new commitment `8281ea051076a098cf9b0813166401791670fdff568ce0bb7e45ce18b86ca32d`). `user` remains 0 (commitment `79ca3dd5…`). Mode 1 state sha256 `cc2fd4dd87bc1e86a65e8a2cdd9b19dea1a8cb27f8f5f70537edf890b392aeab`. Mode 1 is not redeployed; this is a further spend on `f125cd8d…`.

The review repo's `npm run check-evidence` then reports `found 80, missing 0, other-contract 0, unlisted 0`.

## 4. Use "retired", not "burned", for account `user`

Status: applied (line 148).

Where the MIP describes the Mode 1 account named `user` (registered with the published `0x07…07` vector secret; live commitment `79ca3dd5…` equals `keyOf(f125cd8d…, "user", 0x07…07)`), say the account is **retired**. The hash lock is void. A spend still needs the Ed25519 key, which is in the private `qvitrn-prove-run` history. It holds 0 tokens. Do not write "burned".

## 5. Unchanged

Classic ML-DSA-65 remains the default off-chain successor key. `provesHardware=false` and `qrng=false` are unchanged. Do not claim the Compact proof is post-quantum. Do not use "first", "only", or "better than" as a ranking claim. Do not add customer or revenue claims. Do not claim a spend path or a keychain path that the review app does not implement.

MIP #462 check (6 Dec 2026, rechecked at `ccced54a…`): all 44 commits on midnightntwrk/midnight-improvement-proposals#462 are authored and committed by BikramBiswas786 using the noreply address or biswasbikram786@gmail.com, both linked to the account, and license/cla shows SUCCESS. The unlinked bikram@qvitrn commits exist only in the private qvitrn-prove-run and never reach the MIP.
