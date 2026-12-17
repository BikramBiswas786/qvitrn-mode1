# Status — 17 December 2026

Source only. Indexed Preprod contracts and live Cardano locks are unchanged.

## What is indexed

Midnight Preprod suite is indexed. Hybrid-7 replaced all three verifier keys at block 3844589 and rolled them back at 3844616. Holder data stayed. The three keys came from one script run.

Cardano Preprod silent recovery is real. Continuity locks at the live script are still open with the published preimages.

## What the next source closes

- Minter / registrar pin + Ed25519 signature on `register` for token-1, nft-1, sft-et-1, fungible-1, nft-auth-1.
- Officer key pin + signatures on governance-1 `enroll`.
- `authorizeMigration` on token-1 requires the pinned minter key.
- hybrid-5 `sftMove` refuses a self-move (live Preprod copy still has the bug).
- Network name is set in the constructor on the contracts that were edited this round and checked where a chain word is asserted.

## What is still open

- Live / indexed copies are the old bytecode. A new deploy is required before the pins protect anything.
- issue, transfer and burn on the token profiles still open on the Keccak preimage. The word `ed25519` on those paths is a label.
- Nine Preprod contracts still have a single maintenance key. Empty committee is true for hybrid-5 and hybrid-6 on Preview only.
- Midnight does not check the Cardano digest. Not a bridge.
- Compact proof is an elliptic-curve zk-SNARK. Not end-to-end post-quantum. Not ML-DSA. MIP #462 open. Not mainnet.

## Frozen

Mode 1 hybrid-3 `f125cd8d`, Grade 2 `8d15ef41`, hybrid-6 `58cd0ce8`, firewall `6a952eb4` were not edited.
