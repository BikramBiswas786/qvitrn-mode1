# Keel half-quantum

Keel is a Cardano preprod dead-man treasury. Recovery after silence is a Winternitz leaf over blake2b-256. This repository is the Midnight asset standard. The link is a hash.

`attestKeel` on the Keel side stores the recovery digest and `keccak(vaultId || digest)`. Cardano continuity stores `blake2b` of the Q-VITRN profile. Same public bytes, each chain's native hash.

The chains have not upgraded. Cardano collateral is Ed25519. The Compact proof is an elliptic-curve zk-SNARK. The application layer is hash-based. That is half quantum. When the hosts ship a lattice verify, the same slots accept it.

Keel is continuity under silence, not a substitute for CIP-0206. CIP-0206 (Proposed) adds Plutus builtins for ML-DSA and SLH-DSA verification. Those builtins, when live, let a script check a lattice or hash-based signature on a live operator. They do not open a vault when the operator is silent. A free lattice signature on a living key does not replace the used-mask and the one-time leaf. Keel remains useful the day after lattice verification is free, because a dead operator is not a broken curve.

Not a bridge. Not an on-chain lattice check. Not mainnet. Not CIP-0206.

Source: [receipt-escrow](https://github.com/BikramBiswas786/receipt-escrow) `36f6e15`.
