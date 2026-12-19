# Keel half-quantum

Keel is a Cardano preprod dead-man treasury. Recovery after silence is a Winternitz leaf over blake2b-256. This repository is the Midnight asset standard. The link is a hash.

`attestKeel` on the Keel side stores the recovery digest and `keccak(vaultId || digest)`. Cardano continuity stores `blake2b` of the Q-VITRN profile. Same public bytes, each chain's native hash.

The chains have not upgraded. Cardano collateral is Ed25519. The Compact proof is an elliptic-curve zk-SNARK. The application layer is hash-based. That is half quantum. When the hosts ship a lattice verify, the same slots accept it.

Keel is continuity under silence, not a substitute for CIP-0206. CIP-0206 (Proposed) adds Plutus builtins for ML-DSA and SLH-DSA verification. Those builtins, when live, let a script check a lattice or hash-based signature on a live operator. They do not open a vault when the operator is silent. A free lattice signature on a living key does not replace the used-mask and the one-time leaf. Keel remains useful the day after lattice verification is free, because a dead operator is not a broken curve.

Not a bridge. Not an on-chain lattice check. Not mainnet. Not CIP-0206.

The same public digest is what the Mithril light client names. `coprocessor/mithril-light` verified that Preprod recovery `02b499a7…` sits in block `56414fd3…`, and that a Mithril certificate chain accepts that block at a depth past `k = 2160`. Evidence: [evidence/mithril-light-preprod.json](../evidence/mithril-light-preprod.json). That check does not spend the vault and does not replace CIP-0206.

Preview exit-1 `3f2287d297fd78526404362eefdc186b7805797a5b55f13b9e67e80b38f7afbd` stores this digest in `bindKeel` (block 611045): `faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f`. The exit and the silence vault share those public bytes. Evidence: [evidence/exit1-preview.json](../evidence/exit1-preview.json).

Source: [receipt-escrow](https://github.com/BikramBiswas786/receipt-escrow) `36f6e15`.
