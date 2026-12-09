# Audit scope

Frozen at tag `preview-phase-2026-12-09`, commit `383896c1752c24e17c14556344038246b295e041`. No review has been done. This page is not an audit. The owner picks the auditor.

Anything committed after that tag is outside this freeze until the owner points a later scope at a later tag.

## Invariants

1. A Mode 1 spend opens the current Keccak-256 commitment and stores a different next commitment. Empty and reused next keys are refused. Source: `contracts/qvitrn-hybrid-3.compact`. Tests: `scripts/keyof.test.mjs`, `checker/check-keyof.py`.
2. `keyOf` for the published vector is `c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1`. A different contract, account, or domain does not produce it.
3. Maintenance labels match the committee: empty is an immutable lock, length at least 3 and threshold at least 2 is a governed lock, length 1 and threshold 1 is a one-key committee, and anything else is not an allowed maintenance state. A 2-of-2 is not a governed lock. Tests: `scripts/maintenance-record.test.mjs`.
4. Evidence rows resolve on the Preview indexer. `npm run check-evidence` at this tag: found 106, missing 0, other-contract 0, unlisted 0, then `negative.json ok`.
5. hybrid-6 `58cd0ce8…` is deployed and locked empty (run 48310650017, after this freeze). hybrid-5 `8b6b569d…` is an immutable lock and still checks Ed25519, not ML-DSA. Its `nft-move`, `sft-move`, and `data-move` branches do not reject the same account.
6. Grade 2 `8d15ef41…` is one mint proof, not dual control. Grade 2s `949d4b7a…` is one maintenance key. Neither is an institutional control.
7. A local circuit assert is L3. A node response or a landed transaction is L4. `evidence/negative.json` keeps that split.

## Trust assumptions

- The Compact proof is an elliptic-curve zk-SNARK. A spend is not post-quantum end to end.
- The Ed25519 signature is classical. The hash preimage is the part Shor's algorithm does not recover from that public key.
- Mode 1, Mode 2, both hybrid-4s contracts, and Grade 2s still have a one-key maintenance committee, and those deploy keys were not saved.
- The party who builds a Grade 2 mint proof holds both officers' secrets. The circuit does not check that they are different people.
- The proof server sees private inputs. The client refuses a proof server that is not on loopback.
- Indexer readings and Actions artifacts are what a reviewer can re-check. They are not an independent audit.

## Exclusions

Mainnet. Preprod transactions. Institutional pilot. Hosted proving. Replacing a committee whose key was not saved. Any claim that Compact verifies ML-DSA. Any claim that a third party has reviewed this repository.

## Choosing an auditor

The owner chooses. Criteria, not a ranking of firms:

- The auditor can read Compact 0.37.0 and a Midnight ledger-v9 maintenance update, or will say they cannot.
- The engagement states Preview only, no value, and no mainnet.
- The report is allowed to repeat the limits above, including "not post-quantum end to end" and "one proof is not dual control".
- The auditor does not receive a seed, a preimage, or a deploy key. Public evidence is enough to start.

Questions for counsel are already listed in [docs/product/counsel-questions.md](product/counsel-questions.md). This page does not add legal advice.

## Coverage map

| Invariant | Where it is checked | Level at this tag |
|---|---|---|
| 1, 2 | `npm test`, `npm run keyof`, `checker/check-keyof.py` | L1 |
| 3 | `scripts/maintenance-record.test.mjs`, `npm run read-preview` | L1, and L4 readback for the deployed addresses |
| 4 | `npm run check-evidence` | L4 lookups |
| 5 | evidence/runs.json, evidence/maintenance.json | L4 |
| 6 | docs and the Grade 2 / Grade 2s evidence rows | L4 deploy, not a dual-control proof |
| 7 | evidence/negative.json | L3 for the four local asserts; L4 for the expired-TTL replay |
