# Quote request — template

Date: 24 December 2026. No auditor is named. No quote has been requested. No audit has been performed.

Send this only after the owner picks a firm. Do not attach a seed, a preimage, a deploy key, or a signing key.

## Scope to price

1. Spend circuits that check both a Keccak-256 preimage and Ed25519, including rotation of the stored commitment. Preview profile hybrid-9, contract `9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e`.
2. The dual gate: what the circuit checks, what the node checks, and what a forged elliptic-curve proof would bypass.
3. The Hybrid-7 maintenance hatch: Schnorr 2-of-3 replace and rollback of verifier keys, balances unchanged. Preview contract `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`.
4. The Keel evidence bind on the receipt-keyed exit, contract `97f47baf09d551ef20ee5c69cb706eac80d164db2729a426cd1ea36e947a97ce`. `admit` stores a receipt id and writes no balance.

Network: Midnight Preview only. No mainnet. No value.

The existing freeze note is [docs/audit-scope.md](audit-scope.md). Anything after that tag is in scope only if the owner says so in the engagement letter.

## Ask

- Fixed fee, or a cap, for the four items above.
- Whether Compact 0.37.0 and ledger-v9 maintenance updates are in the firm's competence.
- How many weeks from public evidence to a written report.
- Confirmation that the report may say the proof is an elliptic-curve zk-SNARK and that committee keys are classical Schnorr.

## Do not claim

Do not write that an audit is underway, scheduled, or paid for until the owner has a signed letter.
