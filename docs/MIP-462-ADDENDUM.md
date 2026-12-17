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


## State layout (token-1, next source)

Ledger fields on the next token-1:

- `profileId: Bytes<32>` — fixed to `pad(32, "qvitrn-token-1")`
- `profileVersion: Uint<64>`
- `issuerCommitment: Bytes<32>`
- `minterAccount: Bytes<32>`
- `minterPk: Curve25519Point` — pinned in the constructor; checked on `register` when the account is the minter, and on `authorizeMigration`
- `keyHash: Map<Bytes<32>, Bytes<32>>`
- `nonceOf: Map<Bytes<32>, Uint<64>>`
- `cursor: Map<Bytes<32>, Bytes<32>>`
- `balances: Map<Bytes<32>, Uint<64>>`
- `maxSupply`, `issued`, `burned: Map<Bytes<32>, Uint<64>>`
- `migrationAuthorized: Boolean`

`Curve25519Point` is the Compact standard-library point `{ x: Field, y: Field }` on Curve25519. It is not a 32-byte compressed key. Encoding for an off-chain verifier is the two field elements, not a raw Ed25519 public key bytes string.

The same pin pattern (constructor key + `ed25519Verify` on the register message) is in the next source of nft-1, sft-et-1, fungible-1, nft-auth-1, and governance-1 `enroll`.

issue, transfer and burn on token-1 still open on the Keccak preimage only. The word `ed25519` on those paths is a label.
