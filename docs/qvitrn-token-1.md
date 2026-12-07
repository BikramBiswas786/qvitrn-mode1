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

Q-VITRN is a post-quantum-resistant Keccak-256 hash-locked hybrid token and asset authorization standard for Midnight, with Preview evidence and a versioned migration path for future Midnight-supported lattice verification.

Do not claim that the current Compact proof system, Ed25519 gate, maintenance governance, or Preview deployment are fully post-quantum or mainnet-ready.

## Custody

The store-before-proof rule is: generate next secret, store and read back, seal and read back, write receipt, only then prove or broadcast, settle only after the indexer confirms key rotation.

Loss of the current and next secrets is irrecoverable when no recovery policy was selected. There is no issuer restore. An issuer who can restore a lost secret is an admin key.

## Migration

Assets do not move themselves to a future lattice contract. An automatic move would be an upgrade key. The holder spends the hash lock to a new contract when Compact can check the lattice signature. The address changes once. The key does not.

## What is not demonstrated

- Public mainnet deployment
- A completed and accepted MIP
- A complete hybrid-4s asset package. Preview register and issue are submitted on `ca9d320d58383b9d78caf4eb16b212620749a229e93d65a568739a82fc7d5b39`; authority was not replaced; a transfer spend is not included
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
