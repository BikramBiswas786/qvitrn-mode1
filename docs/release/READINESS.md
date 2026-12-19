# Integration status

Base commits: qvitrn-mode1 `dba729f49e57e1b4098fe86b0622dacea77d754d`, qvitrn-prove-run `bd959dae9a0339f2af4e6aff793a6f73037b4c2a`.

This report does not authorize mainnet and does not close a gate that lacks evidence.

| Gate | Status | Evidence |
| --- | --- | --- |
| The standard | Specified | Keccak-256 preimage plus Ed25519, in [docs/STANDARD.md](../STANDARD.md). Reference deployments are on Midnight Preview. Not post-quantum end to end. |
| Hybrid-4s proof package | READY for register, issue, transfer, and nft-mint on Preview | Original `ca9d320d…` plus second contract `36b1f29b…`. Authority not replaced. SFT and data are not in those runs. Next preimage is not public. hybrid-4 remains refused. |
| hybrid-5 | Deployed. Register, issue, and transfer recorded | `8b6b569d…`. Deploy hash `a6d39eab…` block 454399. Lock hash `7df9801a…` block 454403. Committee length 0. Register, issue, and transfer are in evidence/runs.json run 48142905520. |
| Preprod | Indexed, not a production network | Suite run 49734027026 in [evidence/preprod-suite.json](../../evidence/preprod-suite.json). Hybrid-7 replace and rollback in [evidence/preprod-hybrid7.json](../../evidence/preprod-hybrid7.json). Not ML-DSA. Not mainnet. The fee wallet from that run cannot sign again from this environment. |
| Production operations | NOT READY | `ops/audit-closure.json` is unsigned. Critical and high findings are not closed. |
| Institutional pilot | NOT READY | `ops/pilot-acceptance.json` is unsigned and not reproducible. |
| Mainnet | NOT AUTHORIZED / NOT PERFORMED | No accepted-protocol status and no explicit deployment authorization. |

New Compact profiles in this integration are local simulations. Compilation and vectors are not chain evidence. Mode 1 was not modified. MIP #462 was not modified. No seed, key, or preimage was published.
