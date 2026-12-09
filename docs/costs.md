# Size and cost

What a hybrid spends in bytes, and why the prover key dominates. Signature sizes below are the FIPS 204 parameter sizes, not a measurement from this repo. Prover-key sizes are measurements already recorded here. Proving time is not re-measured in this change.

## Today

A spend on the profiles that define the standard is a Keccak-256 hash lock plus an Ed25519 signature in one Compact circuit ([docs/STANDARD.md](STANDARD.md), [docs/ENFORCES.md](ENFORCES.md)). The secret witness is `Bytes<32>` (`contracts/qvitrn-hybrid-3.compact`, `contracts/qvitrn-hybrid-5.compact`): 32 bytes. The proof is an elliptic-curve zk-SNARK, so a spend is not post-quantum end to end. The Ed25519 half is classical. Compact 0.37.0 does not verify ML-DSA.

## A later pairing, not this circuit

A later profile would pair the same hash lock with ML-DSA only once Compact can verify it. hybrid-5 does not. It stores the scheme tag `ed25519` and calls `ed25519Verify` only.

Running both, when a circuit can check both, means two signatures and larger public inputs: the classical signature and public key, plus the ML-DSA public key and signature, and two verifies inside the proof. That cost is the reason not to pretend the pairing is free. It is not a claim that Compact verifies ML-DSA today. The deployed hybrid-5 address cannot grow that second verify in place ([docs/agility.md](agility.md)).

In the 3 December 2026 stream Hoskinson described the same kind of hybrid cost in general terms: you have to break both, and you pay the cost of both (<https://www.youtube.com/watch?v=qXiUB42jSjY>). That sentence is not a measurement of this circuit, and it is not an endorsement of Q-VITRN.

## Table

| Object | Bytes | Source | Level |
|---|---:|---|---|
| Secret witness | 32 | `Bytes<32>` in the Compact sources cited above | file in repo |
| ML-DSA-65 public key | 1,952 | FIPS 204 | standard parameter, not measured here |
| ML-DSA-65 signature | 3,309 | FIPS 204 | standard parameter, not measured here |
| Mode 1 spend prover key | 553,678,623 | [docs/testing/03-hybrid-3-mode-1.md](testing/03-hybrid-3-mode-1.md), [SETUP.md](../SETUP.md) | measured earlier |
| hybrid-4s spend prover key | 553,678,182 | [docs/testing/08-hybrid-4s.md](testing/08-hybrid-4s.md), CI run 47751804222, compiler 0.37.0 | measured earlier |

ML-DSA-65 at those sizes is about 61 times the 32-byte secret on the public key (1,952 / 32) and about 103 times the secret on the signature (3,309 / 32). Next to the prover keys, both are small. 3,309 / 553,678,623 is about 0.0006%. The prover, not the signature size, is the bottleneck here.

The hybrid-4s figure is key generation, not proving. [docs/testing/08-hybrid-4s.md](testing/08-hybrid-4s.md) records 237.85 seconds on a runner using swap for that key generation, and says so. [SETUP.md](../SETUP.md) records 128 seconds to build the Mode 1 keys on a 16 GB Linux box, including `spend.prover` at 553,678,623 bytes. [docs/testing/03-hybrid-3-mode-1.md](testing/03-hybrid-3-mode-1.md) says each new proof takes several minutes. That sentence is not a timestamp, and neither [evidence/runs.json](../evidence/runs.json) nor [evidence/maintenance.json](../evidence/maintenance.json) stores a proving duration. **Proving time is not re-measured in this change.**

An older job's "about 1 hour 40 minutes" must not be reused. [docs/testing/05-grade-1.md](testing/05-grade-1.md) already says that timing was a different circuit.

## What this page is not

Not a claim that shipping both signatures is cheap enough for a phone. The Mode 1 spend key is about 528 MiB. A phone does not prove it ([docs/testing/03-hybrid-3-mode-1.md](testing/03-hybrid-3-mode-1.md)). Adding ML-DSA bytes to the public inputs would not remove that prover key.

Not post-quantum end to end. Not a third-party audit. Preprod is not ready. Mainnet is not authorized.

Cardano, Midnight, IOG, and the NSA do not endorse Q-VITRN. No ship date for Midnight, Nightstream, or Cardano is stated here. The 50-page draft roadmap Hoskinson pointed at on 3 December 2026 (<https://x.com/IOHK_Charles/status/2128512885680701484>) is a draft. **primary source not retrieved.**
