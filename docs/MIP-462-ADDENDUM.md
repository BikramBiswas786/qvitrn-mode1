# MIP #462 addendum

Draft. Not submitted. Not a change to the open pull request body.

MIP #462 describes a Keccak-256 preimage plus an Ed25519 intent on Midnight Preview. This addendum names what was built beside that profile. It does not edit Mode 1 `f125cd8d…`, Grade 2 `8d15ef41…`, or hybrid-6 `58cd0ce8…`.

## What is already on chain

- 111 Midnight Preview records. `npm run check-evidence` still expects `found 111, missing 0`.
- Cardano preprod firewall `6a952eb4…`.
- Recovery `02b499a7…` of lock `75819d84…`.
- `midnightBound` `08a36527…`, packed as Word 9 of a Mode 1 intent. The intent was not submitted.

## What this addendum adds, as source

| Piece | Where | Status |
|---|---|---|
| Z3 leaf and bind invariants | `formal/ratchet_invariants.py` | 3 theorems UNSAT. Hash collision resistance is assumed, not proved. |
| Tamarin bind theory | `formal/quantum_migration_shield.spthy` | Source. Not a proof until `tamarin-prover` runs it. |
| hybrid-8 Keccak commitment and nullifier | `contracts/qvitrn-hybrid-8.compact` | New profile. Not compiled. Not deployed. |
| receipt-v1 | `packages/quantum-shield-sdk` | Word 9 must equal `midnightBound`. |
| Cardano inclusion coprocessor | `spec/zk-cardano-inclusion.md` | Spec. No SP1 or RISC Zero proof has been generated. |

## What is still not true

- The Compact proof is still an elliptic-curve zk-SNARK.
- Ed25519 is still the live hot path.
- There is no on-chain lattice verifier.
- The Cardano check is still indexer-attested.
- This is not mainnet.
