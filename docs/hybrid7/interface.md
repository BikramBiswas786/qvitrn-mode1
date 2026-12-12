# hybrid-7 interface decision

L0. No 3,309-byte witness was compiled. The decision is that it should not be.

## Question

Can `spend` take a signature and a public key as fixed opaque bytes large enough for ML-DSA-65 (public key 1,952 bytes, signature 3,309 bytes), keep Ed25519 working, and stay inside an acceptable proof?

## Decision

No. `spend` and `exit` keep the typed Ed25519 path: `Ed25519Signature` and `Curve25519Point`.

A signature-scheme change is a new contract plus the exit in this profile. That is stated openly.

## Why

- A verifier-key replacement does not need a larger spend argument. The call interface stays the one this source already has. The committee inserts new verifier keys for the same circuits.
- ML-DSA-65 is about fifty times an Ed25519 signature. The hybrid-6 spend proving key already does not fit a phone. Widening every spend to carry a lattice signature would make the proof larger before Compact can even verify the signature.
- Compact 0.37.0 has no `mlDsa65Verify`. An opaque blob that the circuit cannot check would be theater.
- The wallet can already seal an ML-DSA-65 key beside the next secret (`src/mode1/successor.ts`). That key is not a chain check. It is the key a later contract can register when Compact can verify it.

## What stays identical across a proof-system re-key

The two builds in the rehearsal must have the same ledger layout and the same `register`, `spend`, and `exit` arguments. A comment or an additive constraint may change the verifier keys. The argument types may not.
