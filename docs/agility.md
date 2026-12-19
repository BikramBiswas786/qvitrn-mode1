# Cryptographic agility

What can change without a new commitment formula, what needs a new profile, and what depends on Midnight. L0 design, except the circuit facts cited from files in this repo.

Agility here means a named signature algorithm can change without rewriting old history and without changing the account id. It does not mean the deployed circuits already verify more than one algorithm.

## Matrix

| Change | What happens | Profile |
|---|---|---|
| Signature half | Named by the scheme tag on hybrid-5. The account id stays the hybrid-4s id. | No new profile for the commitment. |
| Commitment formula | `keyOf` / `accountOf` domains, or Keccak-256 versus `persistentHash`. | New profile. Old profiles are not edited. |
| Prover, and any future in-circuit ML-DSA verification | The proof system, and a Compact verify this toolchain does not have. | Depends on Midnight. Not claimed today. |

## Signature half: the scheme tag on hybrid-5

hybrid-5 puts a scheme word on the intent and stores it at register. `contracts/qvitrn-hybrid-5.compact` writes `pad(32, "ed25519")` into `schemeOf`. `spend` requires the intent's scheme word to equal that stored tag, then calls `ed25519Verify`. `accountOf` uses the hybrid-4s domains `qvitrn-account-seed4` and `qvitrn-account4`, so the same `secret0` is the same account id as hybrid-4s. Key, register, and intent domains stay the hybrid-5 strings, so a hybrid-4s commitment does not open a hybrid-5 spend.

That tag is the signature half. Changing which algorithm the tag names does not change the commitment formula, so it is not a new account profile. The live circuit does not branch on the tag. There is no second verify. A different tag value fails the equality check unless the account was registered with that tag, and register only writes `ed25519`.

The deployed address `8b6b569d…` has an empty maintenance committee ([evidence/runs.json](../evidence/runs.json), run `48101188095`). An empty committee cannot take a new verifier key. A lattice check cannot be inserted on that address. The contract comment says a lattice check, when Compact has one, is a new profile. Read that with the row above: the new circuit may keep this account id and this scheme-tag shape, but it is a new deployment. It is not an edit of `8b6b569d…`, and it is not a new commitment formula.

## Commitment formula: a new profile

These already differ, and each difference is a profile, not a parameter:

- hybrid-2 hashes a domain and the secret. A Mode 1 key does not open it ([docs/testing/02-hybrid-2.md](testing/02-hybrid-2.md)).
- Mode 1 (`qvitrn-hybrid-3`) uses Keccak-256 domain `qvitrn-hybrid-key3`.
- Mode 2 uses `persistentHash` and domain `qvitrn-rev-key3`. A Mode 1 commitment does not open it ([docs/testing/04-mode-2.md](testing/04-mode-2.md)).
- hybrid-4s and hybrid-5 derive the account id from `secret0` under the hybrid-4s domains.

Changing any of those formulas is a new profile, a new contract, and a new address. The old address keeps verifying the old formula. See [docs/lifecycle.md](lifecycle.md).

## What depends on Midnight

The Compact proof is an elliptic-curve zk-SNARK. That prover is Midnight's. A spend is not post-quantum end to end while the proof system is classical ([docs/ENFORCES.md](ENFORCES.md)). Replacing the prover is a Midnight change. This repo does not claim that change, and it does not give it a date.

Any future check of ML-DSA inside the circuit also depends on Midnight: Compact 0.37.0 has no `mlDsa65Verify` ([docs/STANDARD.md](STANDARD.md)). A wallet-side ML-DSA signature is not a chain check. This page does not say Compact verifies ML-DSA today.

Running both a classical signature and ML-DSA, once a circuit can verify both, costs two signatures and larger public inputs. Sizes are in [docs/costs.md](costs.md). That pairing is a later profile, and only after Compact can verify ML-DSA. It is not hybrid-5 as deployed.

## Context, not an endorsement

In the 3 December 2026 stream (<https://www.youtube.com/watch?v=qXiUB42jSjY>, posted at <https://x.com/IOHK_Charles/status/2128327769633226930>), Hoskinson called cryptographic agility the ability to replace the algorithms inside a system while it keeps running, and said every algorithm needs to be replaceable. He described a hybrid of an old signature and a new one as something that requires breaking both, and said you pay the cost of both. The same-day draft roadmap broadcast is <https://www.youtube.com/watch?v=bxMLaKIzETA>, posted at <https://x.com/IOHK_Charles/status/2128512885680701484>. He called the document a draft and not ready for public consumption. **primary source not retrieved** for the document file.

The NSA's 2 December 2026 release tells National Security Systems to support cryptographic agility, including sufficient processing power, memory, and capacity for future algorithm updates: <https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/> and <https://media.defense.gov/2026/Dec/01/2004039413/-1/-1/0/CSA_Immediate_Actions_Push_Toward_PQC.PDF>.

Cardano, Midnight, IOG, and the NSA do not endorse Q-VITRN. This page states no ship date for Midnight, Nightstream, or Cardano.

## Exit profile: retire the classical gate

When Compact or Plutus can verify ML-DSA or SLH-DSA:

- Keep the hybrid-4s account formula (`qvitrn-account-seed4` / `qvitrn-account4`) and the Keccak-256 key commitment. That is the durable identity.
- Drop the `ed25519Verify` call. The scheme tag, if present, names the new algorithm.
- Ship as a new profile, a new contract, and a new address. It is not an edit of Hybrid-7, hybrid-6, or Mode 1.
- Require a governed maintenance authority (at least three keys, threshold two) so the next proof-system change can still replace verifier keys without moving holder state.
- Move holder state only through the exit receipt already present on Hybrid-7, or through a fresh register. Balances do not move by rewriting the old contract.
- Claims stay exact: hash lock + classical gate + upgrade hatch until the host path exists. Not end-to-end post-quantum. Not an on-chain ML-DSA verifier. Not a bridge.

Hybrid-6 remains the explicit locked choice: empty committee, cannot be re-keyed. Every other profile meant to survive a proof-system or signature upgrade must ship with the hatch Hybrid-7 already exercised.
