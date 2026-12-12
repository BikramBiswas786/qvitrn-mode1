# Questions for Midnight

Draft for the owner to send. Not sent from this repository.

## Contracts that cannot migrate

Ledger issue 796 asks how old verification keys are replaced or retired, who authorizes that, and what happens to a contract that cannot migrate. hybrid-6 on Preview is an empty committee, so it cannot take a new verifier key. hybrid-7's rehearsed path is a 2-of-3 maintenance authority and an unchanged ledger layout. Is that the migration Midnight will support for contracts deployed before a proof-system upgrade, and is a contract with an empty committee expected to stay on its original verifier keys permanently?

## Call interface

A proof-system re-key on hybrid-7 keeps the Ed25519 argument types. Widening `spend` to an ML-DSA-65 public key (1,952 bytes) and signature (3,309 bytes) was rejected at design time: Compact 0.37.0 has no lattice verify, and the proof is already too large for a phone. If Midnight adds a lattice verify later, is the supported path a new contract that the holder exits to, rather than a new argument list on an already deployed contract?

## Rehearsal review

When the Preview rehearsal has a public result, please review the transaction references: one-key refusal, 2-of-3 replacement, unchanged address and state hash, rollback, and the empty-committee contrast. The result is not a production migration until Midnight says so.
