# Run log

9 December 2026. Phase tasks A–H are on main at `383896c`, tag `preview-phase-2026-12-09`. Completion-wave notes below are docs and package work. They are not a new chain result unless a row names a transaction.

## Done in this tree

- Hybrid-5 register, issue, transfer, nft, sft, data, and two seed-only recovery transfers are in evidence/runs.json. `check-evidence` target: found 111, missing 0. That is found 109 plus hybrid-6 register and issue. The phase tag printed found 106.
- Grade 2s `949d4b7a…` is deployed, one key, not usable for governance. Four verifier-key SHA-256 values. No register or mint. Do not deploy another copy. The deploy maintenance key was not saved.
- Throwaway `26a3cf6d…` read back a 3-key threshold-2 committee, refused one key, and a two-key update left an empty committee. The public JSON did not keep the node body for that one-key refusal.
- Negative cases are in evidence/negative.json. Local asserts are L3. The expired-TTL replay is a node rejection, not a new inclusion. The four L3 cases produced no proof, so they were not submitted.
- `npm test` on this integration: 29 pass, then 63 pass (92). `npm run test:circuits` is separate.
- Preprod read-only results are in docs/runbooks/preprod.md. No Preprod transaction.
- Audit scope is frozen at `preview-phase-2026-12-09`. No review has been done.
- prove-run #2 and #4 are triaged in docs/review/prove-prs.md. Not merged.
- Island-Ghost's 8 December review is answered in docs/review/island-ghost-2026-12-08.md. hybrid-6 is deployed at `58cd0ce8…`, locked empty, then register and issue 25 (runs 48310650017 and 48319799409). A self `sft-move` is an L3 circuit refusal. hybrid-5 at `8b6b569d…` was not edited. Creating operations are refused unless the committee is empty or a governed lock. Custody tests do not touch the host keychain when `dir` is set.

## Waiting on the owner

1. Set `QVITRN_WALLET_SEED`, `QVITRN_TESTER_JSON`, and `QVITRN_PASSPHRASE` on qvitrn-mode1 Actions. Use a fresh disposable Preview wallet. Do not paste a seed into chat or an issue.
2. Paste the MIP #462 comment. The integration gets a 403 there.
3. Post in the GitHub channel, the Midnight forum, and the Cardano forum, then the social posts. Agents do not post those.
4. Read reviewer replies on Friday, 12 December 2026, and say which points are confirmed. The checklist is docs/review/friday-2026-12-12.md. Friday has not happened.
5. Load a signing key if new commits should be signed.
6. A Blockfrost Midnight Preprod project token, and explicit authorization, before any Preprod transaction.
7. Brand, entity, license, pricing, hosted proving, counsel, and auditor. Scaffolds, if created before those choices, use the name `qvitrn` and a license placeholder.
8. A non-GitHub machine if the second measurement should be the owner's own. The Ubuntu 22.04 Actions job is not that machine.

- Persist probe (Agent 53): two throwaway runs recorded in evidence/persist-preview.json. First run 48252357403 exited 2 on verifier insert. Second run 48274475064 completed: handoff to 2-of-3, bump ran and kept the committee, one-key refused (node custom 244/136), two keys emptied the committee. Verifier-key insert did not land (ledger-v9 1.0.2 v3/v4 only; live keys are v7). L4 for the landed and node-rejected steps.
## Still not done

Independent audit. Preprod end-to-end. Institutional pilot. Mainnet. Replacing the committees on Mode 1, Mode 2, either hybrid-4s contract, or Grade 2s. A Grade 2s register, propose, or confirm. Hosted proving.


## 11 December 2026

hybrid-7 rehearsal run 48614647270 passed at L4. Contract `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`, deploy `00622761937470d35f94078327d0fab008626092020e73b14f66fd69597cbee925`, block 484487. The hardened record is evidence/rehearsal.json. This is not a reviewer defect and not a new indexed-contract edit. hybrid-6 was not changed.

Still not done: an independent audit, Preprod, an institutional pilot, mainnet, a real post-quantum proof system, and any replacement of the five lost-key committees.
