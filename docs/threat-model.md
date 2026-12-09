# Threat-model additions

Addition only. The circuit assumptions stay in [docs/ENFORCES.md](ENFORCES.md). This page records the limits that follow from the lifecycle, agility, and cost notes. L0, except where a line cites a file in this repo.

## Limits that stay in force

- Not post-quantum end to end. The hash preimage is the part Shor's algorithm does not recover from the Ed25519 public key. The Compact proof is an elliptic-curve zk-SNARK, and the signature checked on chain is classical ([docs/ENFORCES.md](ENFORCES.md), [docs/STANDARD.md](STANDARD.md)).
- Not a third-party audit. [docs/AUDIT.md](AUDIT.md) is a read of this repository. It says so.
- Preprod is not ready. No Preprod indexer credential and no funded disposable Preprod wallet ([docs/release/READINESS.md](release/READINESS.md)).
- Mainnet is not authorized and has not been performed.

## Additions from this change

- Legacy profiles (hybrid-1 through hybrid-3, Mode 1, Mode 2, older Grade 2, and Grade 2 at `8d15ef41…`) remain verifiable and are not edited ([docs/lifecycle.md](lifecycle.md)). An attacker who wants those coins still has to meet the original profile. A client that silently retargets a signature onto a weaker profile would be a downgrade. The rule is to warn and to refuse that retarget. The desk does not implement this warning yet.
- Nothing migrates an account automatically, and there is no issuer override. Coins that never move stay the holder's problem, including a hybrid-1 account whose next preimage was not kept. That is a loss, not a back door for the issuer.
- hybrid-5's scheme tag names Ed25519. It does not verify ML-DSA. Treating the tag as if Compact already checked a lattice signature would overstate the threat that is covered ([docs/agility.md](agility.md)).
- hybrid-5 `8b6b569d…` does not assert `recipient != account` on `nft-move`, `sft-move`, or `data-move`. A self `sft-move` inserts the pre-debit lot plus the amount after the debit, so that lot increases. `transfer` does refuse the same account. The cursor stores the next key commitment, not the intent hash. The empty committee cannot take a replacement verifier key. Clients use `hybrid5SelfMoveRefused` and do not submit that call. Island-Ghost's 8 December 2026 review called the missing asserts SC-7. The count in that review (`found 92`) is the reviewer tag, not this tree.
- The size bottleneck is the prover key (553,678,623 bytes for Mode 1, 553,678,182 bytes for hybrid-4s), not an ML-DSA-65 signature of 3,309 bytes ([docs/costs.md](costs.md)). A break of the elliptic-curve proof system is outside the hash lock. Signature bulk does not fix that.
- External statements are context. The NSA release of 2 December 2026 (<https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/>, advisory PDF <https://media.defense.gov/2026/Dec/01/2004039413/-1/-1/0/CSA_Immediate_Actions_Push_Toward_PQC.PDF>) and Hoskinson's 3 December 2026 draft-roadmap broadcast (<https://x.com/IOHK_Charles/status/2128512885680701484>, <https://www.youtube.com/watch?v=bxMLaKIzETA>) and the same-day agility stream (<https://x.com/IOHK_Charles/status/2128327769633226930>, <https://www.youtube.com/watch?v=qXiUB42jSjY>) are not endorsements of Q-VITRN. The 50-page draft file: **primary source not retrieved.** No ship date for Midnight, Nightstream, or Cardano is taken from those sources into this repo.

## History anchor

A release tag should carry a hash of the evidence files so a later reader can see which history that tag claimed. The `1efe0e4` rows below did not cut a tag. The 9 December section is the tag for this tree. Old evidence rows are not rewritten.

Method: SHA-256 of the raw file bytes on `origin/main`.

As of commit `1efe0e4da84d07ef34e2abaeb2437259159e1f5c`:

| File | SHA-256 |
|---|---|
| evidence/runs.json | `904f407f46c0b7b4c1c600ddd36e3ad52f1c23a35e54c5b5794ffcf1e7258b86` |
| evidence/maintenance.json | `87c415204257de5d103fc3b4848e3da0a495558ec9dc747191c05b016c26a480` |

Recompute both hashes at the commit the tag points at. Do not reuse this row after either file changes.

## History anchor, 9 December 2026

The table above is commit `1efe0e4` only. These are the raw SHA-256 bytes of the evidence files in the tree that contains this paragraph. Tag `preview-phase-2026-12-09` is that tree. It does not move `preview-reviewer-2026-12-08`.

| File | SHA-256 |
|---|---|
| evidence/runs.json | `2b6e19478d70374ca8371552166f37aafb0b6b2a99db41db58e7f35b82a69bce` |
| evidence/maintenance.json | `912e23a278d1fda1bfa0df48773d2f285a2d6e60169d579db5b0d00dfe207b93` |
| evidence/negative.json | `4d77f9de289e9c9d1aa7c3f14533071162997f9dbc9dcf017a57a70a7ea58a6c` |
| evidence/handoff-preview.json | `40dd9cb434cba733dce015ee0367eafc3d25195f198907c18c53a23fdce8db6b` |
| evidence/hybrid5-complete.json | `4cc65687982b1222cf2c91da0f119c1b86922f9bc510bf66c6602bdc16e0570f` |
| evidence/hybrid5-recover-transcript.json | `8792534fda612a013d28e82fb47013ef07ac1ce3d10699ba6abc1b10cdeeccc5` |
