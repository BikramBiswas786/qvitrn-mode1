# Island-Ghost review of MIP #462, 8 December 2026

Source: [PEER_REVIEW_AND_SECURITY_AUDIT.md](https://github.com/Island-Ghost/midnight-improvement-proposals/blob/peer-review-security-audit/mips/mip-xxxx-post-quantum-hybrid-token/PEER_REVIEW_AND_SECURITY_AUDIT.md) on branch `peer-review-security-audit`. The same text is [BikramBiswas786/midnight-improvement-proposals#1](https://github.com/BikramBiswas786/midnight-improvement-proposals/pull/1). It reviewed mode1 at `b2f0978` (`preview-reviewer-2026-12-08`). This page is a response. It is not a third-party audit, and it does not adopt that report as one.

The reviewer's `check-evidence` line was `found 92`. This tree prints `found 109, missing 0, other-contract 0, unlisted 0`. Before the hybrid-6 deploy and lock the line was found 107. Circuit tests were 25/25 then and are still separate from `npm test`.

| ID | What this tree does |
|---|---|
| SC-1 | Open on frozen hybrid-3, Mode 2, and Grade 2. Closed for new work by `accountOf(secret0)` on hybrid-4s, hybrid-5, and hybrid-6. Those older deployed files are not edited. |
| SC-2 | hybrid-4 stays in this repo. `npm run hybrid4:deploy-gate` exits 2. Deleting it would hide the refusal. It is not in the MIP directory. |
| SC-3 | Overflow and fungible asset checks are in hybrid-4s, hybrid-5, and hybrid-6. hybrid-3 is not edited. |
| SC-4 | hybrid-5 and hybrid-6 `data-set` require the minter and an unset token. hybrid-3, hybrid-4s, and Grade 2 are not edited. |
| SC-5 | Grade 2 mint is still one proof with both officers' witnesses. Not dual control. Grade 2s is two circuits and was not registered. The MIP rule is two transactions. |
| SC-6 | Grade 2, hybrid-5, and hybrid-6 are empty committees. hybrid-6 was locked before any issue (run 48310650017). Mode 1, Mode 2, both hybrid-4s addresses, and Grade 2s are one-key, and those deploy keys were not saved. No transaction can lock them now. |
| C-1, C-2 | `prepareSpendCustody` does not call the host keychain when `dir` is set, unless `QVITRN_KEYCHAIN` is set. |
| SC-7 | Closed for new work by Preview `58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df` (run 48310650017). Committee length 0, threshold 1, counter 1. Deploy hash `4cb4b47c…`, lock hash `7dc13e70…`. A local Compact 0.37.0 compile of this source matched the indexed `register` verifier key (`eae05944…`, 3225 bytes). Spend keygen was OOM-killed on this machine; the deploy job compiled the same file. The circuit refuses a self-move (L3, `scripts/hybrid6-circuit.test.mjs`). No hybrid-6 spend has been sent yet, so this is not a landed rejection. `8b6b569d…` is unchanged and still has the defect. Clients refuse that call. |

MIP-0001 cleanup is on the PR head `qvitrn-hybrid-token`: the withdrawn #461 text, the logs, the scripts, and hybrid-4 are not in that directory. The integration gets a 403 on midnightntwrk#462. No comment was posted there.
