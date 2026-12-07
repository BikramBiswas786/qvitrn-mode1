# Integration status

Base commits: qvitrn-mode1 `dba729f49e57e1b4098fe86b0622dacea77d754d`, qvitrn-prove-run `bd959dae9a0339f2af4e6aff793a6f73037b4c2a`.

This report does not authorize mainnet and does not close a gate that lacks evidence.

| Gate | Status | Evidence |
| --- | --- | --- |
| Preview reviewer release | READY with documented limits | Re-run on this integration: `npm test` 92/92, `keyof` pass, `read-preview` pass, `check-evidence` found 83, missing 0, other-contract 0, unlisted 0. |
| Hybrid-4s proof package | READY for register and issue only | Contract `ca9d320d58383b9d78caf4eb16b212620749a229e93d65a568739a82fc7d5b39`. Register block 436643. Issue block 436694. No second deploy. Authority not replaced. Transfer spend not included. Next preimage is not public. |
| Preprod | NOT READY | No Preprod indexer credential and no funded disposable Preprod wallet. `scripts/preprod/qualify.mjs` refuses Preview and mainnet endpoints. |
| Production operations | NOT READY | `ops/audit-closure.json` is unsigned. Critical and high findings are not closed. |
| Institutional pilot | NOT READY | `ops/pilot-acceptance.json` is unsigned and not reproducible. |
| Mainnet | NOT AUTHORIZED / NOT PERFORMED | No accepted-protocol status and no explicit deployment authorization. |

New Compact profiles in this integration are local simulations. Compilation and vectors are not chain evidence. Mode 1 was not modified. MIP #462 was not modified. No seed, key, or preimage was published.
