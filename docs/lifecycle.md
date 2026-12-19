# Profile lifecycle: verify old, sign new

This page is the lifecycle rule for Q-VITRN profiles. It is L0 design, except where a line cites a file already in this repo. It is not a new measurement, not a tag, and not a client change.

Old profiles stay readable and verifiable. Their source and their published evidence are not edited. A new rule is a new profile, or, for the signature half only, the scheme tag on hybrid-5 ([docs/agility.md](agility.md)). Nothing on this page moves a balance by itself.

## Status

Each profile is **specified**, **active**, **legacy**, or **refused**. Specified means the source is the rule and no address exists yet. Active means a holder may register on a deployed address that matches that source. hybrid-6 is the one active address.

| Profile | Where it lives | Status |
|---|---|---|
| hybrid-1 | Preview `7ee02b4c…`. Not in the evidence index. | legacy |
| hybrid-2 | Preview `926856bd…`. Older commitment. In [evidence/runs.json](../evidence/runs.json). | legacy |
| hybrid-3 (Mode 1) | `contracts/qvitrn-hybrid-3.compact`, Preview `f125cd8d…`. | legacy |
| Mode 2 | `contracts/qvitrn-rev-3.compact`, Preview `7e676d25…`. | legacy |
| older Grade 2 | Preview `2cfa360b…` and `17e5377d…`. Committee length 1, as recorded in [docs/testing/06-grade-2.md](testing/06-grade-2.md). | legacy |
| Grade 2 | `contracts/qvitrn-grade2.compact`, Preview `8d15ef41…`. Empty committee. | legacy |
| hybrid-4 | `contracts/qvitrn-hybrid-4.compact`. Never deployed. `npm run hybrid4:deploy-gate` exits 2. | refused |
| hybrid-4s | `contracts/qvitrn-hybrid-4s.compact`, Preview `ca9d320d…` and `36b1f29b…`. | legacy |
| hybrid-5 | `contracts/qvitrn-hybrid-5.compact`, Preview `8b6b569d…`. | legacy |
| hybrid-6 | `contracts/qvitrn-hybrid-6.compact`, Preview `58cd0ce8…`. Locked empty. Register and issue 25 are run 48319799409. | active |

hybrid-1 through hybrid-3, Mode 1, Mode 2, and both Grade 2 generations above are the old profiles. They stay readable and verifiable. They are never edited and never redeployed in place. Grade 1 is a reserved name with no contract. token-1 has a Preprod address `b1a55cdb…` in [evidence/preprod-suite.json](../evidence/preprod-suite.json). That address is not a new lifecycle row and it is not a replacement for Mode 1.

Active means a holder may register and sign on that profile. hybrid-6 at `58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df` is that address. The indexed committee is empty. Register and issue of 25 are run 48319799409. A self `sft-move` is refused by the circuit (L3), not by a landed rejection. hybrid-5 at `8b6b569d…` is legacy: same account id, scheme tag, and a self-move defect the empty committee cannot patch ([docs/testing/09-hybrid-5.md](testing/09-hybrid-5.md)). hybrid-4s is legacy. Register, issue of 25, register-holder, and transfer of 1 on hybrid-5 are run `48142905520`. nft-mint, nft-move, sft-mint, sft-move, data-set, data-move, and a seed-only recovery transfer are runs `48179492391` and `48184308524`. All of those are in [evidence/runs.json](../evidence/runs.json). Each spend is one circuit.

Legacy means the history still verifies under the rules that created it. The client warns. It does not refuse a holder who still signs on that profile, and it does not retarget the signature onto another profile.

Refused means the client does not build, deploy, or submit. hybrid-4 is refused because Compact cannot bind a caller-supplied curve point to the account id ([docs/testing/07-hybrid-4.md](testing/07-hybrid-4.md)).

## What the client must do

These three rules are L0. This change does not edit the desk. The desk already warns when a committee is not an immutable lock or a governed lock (`desk/app.js`). That is a different warning. It is not this lifecycle warning.

1. On a legacy profile, warn before the holder signs. Say which profile it is and that a newer profile exists. Do not hide the warning after the first time in a session.
2. Never downgrade silently. Do not rewrite an intent from hybrid-5 or hybrid-4s onto Mode 1, Mode 2, hybrid-2, or hybrid-3. Do not drop the scheme tag. Do not swap a Keccak-256 commitment for a `persistentHash` commitment, or the reverse.
3. Moving funds is a holder-signed action on the profile that holds them. The client may prepare a transaction. It may not submit one the holder did not sign. A warning is not a migration.

## Unmigrated accounts

Nothing moves automatically. There is no issuer override.

On hybrid-5, `transfer` checks the spending account's own key hash and its own Ed25519 key (`contracts/qvitrn-hybrid-5.compact`). `issue` only increases the minter's own balance. The minter does not spend another account. That is one circuit, not a proof about every older profile. The rule for every profile is the same: an issuer, a maintenance key, or a later profile cannot take a balance the holder did not sign away.

Funds in an account that is never migrated stay the holder's responsibility. A lost preimage stays lost. hybrid-1 is the recorded case: the commitment rotated and the next preimage was not kept, so that account does not open ([docs/testing/01-hybrid-1.md](testing/01-hybrid-1.md)). No later profile repairs it. No committee spends it.

Leaving an account on a legacy profile is allowed. The coins stay under that profile's original checks. They are not frozen by this policy, and they are not swept.

## What "verify old, sign new" means here

Verify old: a verifier checks a historical transition with the profile, the commitment formula, and the signature scheme that transition used. Those checks do not change when a newer profile exists.

Sign new: a new authorization uses an active profile. On hybrid-5 the signature half is named by the scheme tag. Today that tag is Ed25519. It is not a license to edit an old profile so that it verifies a different algorithm.

This is a Q-VITRN rule. It is not a statement that any other network has adopted it.

## Context, not an endorsement

On 3 December 2026 Charles Hoskinson posted "A Post-Quantum Migration Roadmap for Cardano", pointing at a broadcast: <https://x.com/IOHK_Charles/status/2128512885680701484> and <https://x.com/i/broadcasts/2MEWPNPgNbaANj> (YouTube copy: <https://www.youtube.com/watch?v=bxMLaKIzETA>). In that broadcast he described a 50-page document as a draft roadmap. He said it was in draft form, not a final document, and not yet ready for public consumption, and that it would be shared with technical committees and core developers. The document file itself was not published. **primary source not retrieved.** This page does not fill that gap from news recaps, and it does not treat his draft as a Q-VITRN specification.

Earlier the same day he posted the longer stream "Midnight and Cardano's Response to the NSA Announcement": <https://x.com/IOHK_Charles/status/2128327769633226930> and <https://x.com/i/broadcasts/2evmkOJLjzEAZv> (YouTube: <https://www.youtube.com/watch?v=qXiUB42jSjY>). In that stream he described cryptographic agility as the ability to replace algorithms while a system keeps running. In the draft-roadmap broadcast he asked what to do about accounts that are not migrated yet, because you can't force-migrate people. Q-VITRN's "no issuer override" rule is this repo's rule. It is not his rule applied to this repo by him.

On 2 December 2026 the NSA told National Security Systems owners, operators, and vendors to accelerate the move to post-quantum cryptography, and said systems should support cryptographic agility, including enough processing power, memory, and capacity for later algorithm updates: <https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/>. The advisory it links is <https://media.defense.gov/2026/Dec/01/2004039413/-1/-1/0/CSA_Immediate_Actions_Push_Toward_PQC.PDF>.

Cardano, Midnight, IOG, and the NSA do not endorse Q-VITRN. Nothing here is a ship date for Midnight, Nightstream, or Cardano.

## Honest limits

Not post-quantum end to end. Not a third-party audit. Preprod is not ready. Mainnet is not authorized. See [docs/threat-model.md](threat-model.md).
