# qvitrn-token-1

profile_id: qvitrn-token-1

authorization:

- Keccak-256 domain-separated secret-preimage commitment
- Ed25519 compatibility gate

asset families:

- fungible
- NFT
- semi-fungible
- data asset

ledger:

- Compact state transition on Midnight Preview

status:

- experimental Preview reference implementation

## What is protected

Keccak-256 is the post-quantum-resistant secret-preimage component. A 256-bit digest has approximately 128-bit generic Grover-style preimage security under the conventional model. Keccak-256 is not a digital signature.

Ed25519 remains a classical compatibility gate. The current Compact proof system is a separate classical assumption. The current deployment is Preview-only and unaudited.

Future lattice support is a new profile, not an unstated upgrade. A transition must fail if the profile identifier is absent, unknown, or silently downgraded. The next contract version carries a `verifier_version` or `authorization_profile` field for this.

## Public claim

On the published Mode 1 contract, a spend is a Keccak-256 secret preimage plus an Ed25519 signature in one Compact circuit. The preimage is the part Shor's algorithm does not recover from the Ed25519 key. The proof is an elliptic-curve zk-SNARK, the signature is classical, and Mode 1's maintenance committee is one key outside the circuit. The spend is not post-quantum end to end. Preview only. Not mainnet.

## Custody

The store-before-proof rule is: generate next secret, store and read back, seal and read back, write receipt, only then prove or broadcast, settle only after the indexer confirms key rotation.

Loss of the current and next secrets is irrecoverable when no recovery policy was selected. There is no issuer restore. An issuer who can restore a lost secret is an admin key.

## Migration

Assets do not move themselves to a future lattice contract. An automatic move would be an upgrade key. The holder spends the hash lock to a new contract when Compact can check the lattice signature. The address changes once. The key does not.

## What is not demonstrated

- Public mainnet deployment
- A completed and accepted MIP
- hybrid-4s now has transfer and nft-mint on `ca9d320d…` and on second contract `36b1f29b…`. Authority was not replaced. SFT and data spends are not in those runs. hybrid-4 is still not deployed.
- A lattice-enabled Midnight verifier in production
- An independent cryptographic or smart-contract security audit
- Phone-native Mode 1 proving
- Issuer-assisted holder recovery
- A production-grade institutional custody and governance process
- Formal resolution of the asset-namespacing, issuer-commitment-binding, and one-key maintenance-authority issues identified in the repository audit

## Launch gates

Preview reviewer release: READY with limitations

Institutional pilot: NOT READY

Mainnet: NOT READY

## Implementation

`contracts/qvitrn-token-1.compact` is the versioned profile. It compiles with `npm run compile:token1`. Mode 1 `contracts/qvitrn-hybrid-3.compact` is not modified. Constructor vectors accept only `qvitrn-token-1` at version 1 and refuse a missing profile, an unknown profile, a downgraded version, and an empty issuer. This contract is not deployed. Compilation is not Preview or Preprod evidence.
