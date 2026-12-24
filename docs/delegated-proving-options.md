# Delegated proving — options only

Date: 24 December 2026. This file does not choose. MIP-0013 and MIP-0022 prefer a signature gate over a hash-preimage gate. token-1, nft-1, sft-et-1, and fungible-1 open a fixed preimage on spend. hybrid-9 rotates the commitment, checks Ed25519, and sets a 2-of-3 committee before the first issue. The Compact proof is an elliptic-curve zk-SNARK. Committee keys remain classical Schnorr.

A delegated prover sees the witness. For a static preimage, that witness is the account secret. For hybrid-9, the witness is the current preimage and the Ed25519 signature, and the next secret must already be stored by the holder before the proof is broadcast.

## (a) Document the limit

Cost: one paragraph in the specification and the public pages. No new contract. No new proof.

What it says: a static-preimage spend cannot be delegated without handing over the account secret. hybrid-9 can be proved by a party who is given one opening and one signature, and who does not receive the next secret if the holder stored it first. The proof system is still elliptic-curve.

## (b) Signature-checking profile for new deployments

Cost: hybrid-9 is already this profile on Preview (`9b7d97f6…`, exercise `4e004c8`). A new envelope (token, nft, sft-et) that copies that rule is a new contract, a new 2-of-3 handoff, and a new indexed issue, transfer, and refusal set. It does not edit the four older addresses. Engineering cost is one runner job per envelope, plus Dust for the fee wallet. It does not remove the elliptic-curve proof.

## (c) Mark static-preimage profiles local-proving-only

Cost: a label on token-1, nft-1, sft-et-1, and fungible-1. No chain transaction. Reviewers stop treating a hosted proof of those profiles as a holder-controlled spend. The indexed transactions that already exist stay indexed. The label does not make hybrid-9 local-only.

Do not edit the specification to pick one of these. The author decides.
