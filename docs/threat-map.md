# Threat map

Evidence level: L0. This is a threat model, not a measurement and not an audit.

| Attack | What it needs | Hash lock | Ed25519 point | Compact proof | Maintenance authority |
| --- | --- | --- | --- | --- | --- |
| Shor recovery of an elliptic-curve private key from a published point | A cryptographically relevant quantum computer and the published point | Not inverted by Shor | Exposed | Still a classical proof system | A one-key authority is exposed the same way |
| Grover preimage search on Keccak-256 | Generic search. A 256-bit digest is modeled at about 128 bits | Exposed at that cost. The commitment dies on use | Not required | Unchanged | Unchanged |
| Stolen Ed25519 key without the preimage | The signing key only | Still required | Exposed | Still required | Unchanged |
| Maintenance key swap on a one-key committee | That one classical key | Bypassed if the verifier is replaced | Not the path | Replaced with the verifier | Exposed on Mode 1. Grade 2's empty committee is a recorded lock, not proof of two institutions |
| Prover or witness host compromise | The machine that holds the witness | The secret is the witness | May also be present | The chain still checks whatever proof is submitted | Unchanged. Out of scope of the chain check |
| Lost next secret after the chain rotated, and no seed backup | Both copies gone | Account does not open | Irrelevant | Irrelevant | No issuer restore |

Nightstream has said it is planned to be integrated into a ledger for Midnight; no timeline has been announced.
