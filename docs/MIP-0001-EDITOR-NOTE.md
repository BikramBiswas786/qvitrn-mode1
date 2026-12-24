# Note for the MIP-0001 editors

This environment cannot post on the Midnight improvement-proposals repository (403). Paste this under MIP-0001.

Question: is a hash-preimage asset standard acceptable beside MIP-0013, given delegated proving?

hybrid-9 (`9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e`) is the rotating both-checks profile. It set a 2-of-3 Schnorr committee before issuance, then indexed issue, transfer, and nft-mint. The spend opens a Keccak-256 commitment and checks Ed25519. The commitment rotates. Pins: hybrid-9 exercise `4e004c8`, exit-1 receipt admit `f1a440f` (block 668194).

The Compact proof is an elliptic-curve zk-SNARK. Committee keys are classical Schnorr. This is not ML-DSA, not end-to-end post-quantum, not mainnet, and not an accepted MIP. A 32-bit Lamport approve circuit is a contract-level capacity test only. It does not authorize `VerifierKeyInsert`.
