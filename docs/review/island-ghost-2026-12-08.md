# Island-Ghost review of MIP #462, 8 December 2026

Source: [PEER_REVIEW_AND_SECURITY_AUDIT.md](https://github.com/Island-Ghost/midnight-improvement-proposals/blob/peer-review-security-audit/mips/mip-xxxx-post-quantum-hybrid-token/PEER_REVIEW_AND_SECURITY_AUDIT.md) on branch `peer-review-security-audit`. The same text is [BikramBiswas786/midnight-improvement-proposals#1](https://github.com/BikramBiswas786/midnight-improvement-proposals/pull/1). It reviewed mode1 at `b2f0978` (`preview-reviewer-2026-12-08`). This page is a response. It is not a third-party audit, and it does not adopt that report as one.

The reviewer's `check-evidence` line was `found 92`. This tree prints `found 107, missing 0, other-contract 0, unlisted 0`. Circuit tests were 25/25 then and are still separate from `npm test`.

| ID | What this tree does |
|---|---|
| SC-1 | Open on frozen hybrid-3, Mode 2, and Grade 2. Closed on hybrid-5 by `accountOf(secret0)`. Those deployed files are not edited. |
| SC-2 | hybrid-4 stays in this repo. `npm run hybrid4:deploy-gate` exits 2. Deleting it would hide the refusal. Removing it from the MIP directory is an editorial change on the MIP PR, not a circuit change. |
| SC-3 | Overflow and fungible asset checks are in hybrid-4s and hybrid-5. hybrid-3 is not edited. |
| SC-4 | hybrid-5 `data-set` requires the minter and an unset token. hybrid-3, hybrid-4s, and Grade 2 are not edited. |
| SC-5 | Grade 2 mint is still one proof with both officers' witnesses. Not dual control. Grade 2s is two circuits and was not registered. |
| SC-6 | Grade 2 and hybrid-5 are empty committees. Mode 1, Mode 2, both hybrid-4s addresses, and Grade 2s are one-key, and those deploy keys were not saved. No transaction can lock them now. |
| C-1, C-2 | `prepareSpendCustody` does not call the host keychain when `dir` is set, unless `QVITRN_KEYCHAIN` is set. |
| SC-7 | Confirmed on `contracts/qvitrn-hybrid-5.compact`. `nft-move`, `sft-move`, and `data-move` have no same-account assert. A self `sft-move` can increase the lot. The cursor stores `nextKeyPublic`, and the next signature binds that value as `previous`. `8b6b569d…` is an immutable lock, so this file is not given a new circuit body. `hybrid5SelfMoveRefused` is the client refusal. |

MIP-0001 cleanup (withdrawn #461 text, logs, and scripts inside the MIP directory) is not done from this repository. The integration gets a 403 on midnightntwrk#462. No comment was posted there.
