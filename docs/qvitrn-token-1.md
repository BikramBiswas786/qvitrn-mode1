# qvitrn-token-1

profile_id: qvitrn-token-1

authorization: Keccak-256 domain-separated secret-preimage commitment, plus an Ed25519 compatibility gate

asset families: fungible, NFT, semi-fungible, data asset

ledger: Compact state transition on Midnight Preview

status: experimental Preview reference implementation

## Authorization

Keccak-256 is the post-quantum-resistant secret-preimage component. A 256-bit digest has about 128-bit generic Grover-style preimage security under the conventional model. Keccak-256 is not a digital signature.

Ed25519 is a classical compatibility gate. The stored Ed25519 point is classical.

The Compact proof system is a separate classical assumption.

The deployment is Preview-only and unaudited.

## Profile binding

Future lattice support is a new profile, not an unstated upgrade.

The next contract intent includes authorization_profile. A transition fails if the profile id is absent, unknown, or silently downgraded.

## Public claim

Q-VITRN is a post-quantum-resistant Keccak-256 hash-locked hybrid token and asset authorization standard for Midnight, with Preview evidence and a versioned migration path for future Midnight-supported lattice verification.

## hybrid-4s key generation

hybrid-4s keygen is L2 key generation, not a proof and not a deploy. GitHub Actions run 47695907648 compiled with Compact compiler 0.37.0 and wrote spend.prover at 553,678,182 bytes. The run recorded submitted false. No transaction was sent.

## Custody

The store-before-proof rule is: generate next secret, store and read back, seal and read back, write receipt, only then prove or broadcast, settle only after the indexer confirms key rotation.

Loss of the current and next secrets is irrecoverable when no recovery policy was selected. There is no issuer restore. An issuer who can restore a lost secret is an admin key.

## Migration

Assets do not move themselves to a future lattice contract. Moving them by holder spend is a new contract, not a hidden upgrade of this one. The holder spends the hash lock to a new contract when Compact can check the lattice signature. The address changes once. The key does not.

## What is not demonstrated

- Public mainnet deployment
- A completed and accepted MIP
- A proof or a deploy for hybrid-4s (the citation above is key generation only, and no transaction was submitted)
- A lattice-enabled Midnight verifier in production
- An independent cryptographic or smart-contract security review
- Proving this profile on a phone
- Issuer-assisted holder recovery
- An institutional custody and governance process fit for a pilot
- Formal resolution of the asset-namespacing, issuer-commitment-binding, and one-key maintenance-authority issues identified in the repository review

## Launch status

Preview reviewer release: READY with limitations

Institutional pilot: NOT READY

Mainnet: NOT READY
