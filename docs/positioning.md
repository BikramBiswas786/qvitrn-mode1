# Q-VITRN positioning

December 11, 2026. For the website, posts, and pitches. The Preview rehearsal has one L4 pass. An outside reviewer has not reproduced it.

## What it is

A token and asset standard for Midnight. The ownership check is a rotating Keccak-256 hash lock, which is the strongest quantum protection Compact can provide today. The Ed25519 signature and the Compact proof are classical. The profile is built so a later Midnight proof-system upgrade can be adopted by a committee re-key, without editing the account id or the ledger layout.

## Say

- A quantum-resistant ownership check, today, on Midnight Preview.
- Built for Midnight's upgrade path: versioned signatures and proof systems, and contracts that can be re-keyed through their maintenance authority.
- Open standard, open reference code, evidence you can check yourself.
- Designed so Midnight's upgrades can be adopted.

## Do not say

- "Fully post-quantum" or "fully quantum-secure".
- That a proof-system change already happened, or that a post-quantum verifier is live. The Preview rehearsal replaced verifier keys under the same proof system.
- "First", "audited", or anything that implies Midnight, Nightstream, or Cardano endorse this work.
- A date for a Midnight or Nightstream upgrade. The dated policy anchor is NIST's: quantum-vulnerable public-key algorithms deprecated after 2030 and disallowed after 2035.
- That Ed25519 adds quantum protection. It adds classical defense only.

## Layers

- Ownership check (the hash lock). Quantum-resistant today. It stays valid through a verifier-key replacement. This is the durable identity.
- Proof system. Classical today. A contract moves by receiving new verifier keys through its maintenance authority. The state layout stays the same.
- Signature (Ed25519). Temporary classical gate only. It is replaced by a later profile that keeps the same Keccak commitment and retires the curve check once Compact or Plutus can verify ML-DSA or SLH-DSA. This profile's exit is how a holder leaves for that profile. Ed25519 does not add quantum protection.
- Maintenance authority. Classical keys today, held by a committee of at least three, threshold two. Required on every profile meant to survive a proof-system or signature upgrade. Hybrid-6 is the explicit locked exception. It can rotate when Midnight offers a post-quantum authority.
- Consensus and VRF. Midnight's own upgrades. Not part of the standard. They do not erase the hash lock or the asset rules.

## What a business does now

Test on Preview. Deploy with a governed lock (at least three keys, threshold two or more). Keep the committee keys split. Watch the profile status in the client. Do not describe hybrid-6 as able to take a new verifier key.

## Roadmap, no dates

1. Now. Preview reviewer release. Hybrid-6 stays the locked exception. Hybrid-7 has a governed Preview pass. exit-1 is deployed on Preview (`3f2287d2…`, 2-of-3) with the Keel digest bound. See `evidence/exit1-preview.json`.
2. Next. The governed hybrid-7 rehearsal has one Preview pass. A second run and an outside reproduction are still ahead. Preprod is not authorized.
3. When Midnight ships a post-quantum proof system. Re-key contracts that have a committee. Rotate the authority when a post-quantum authority exists. A profile that pairs the hash lock with a post-quantum signature waits until Compact can verify one.
4. Later. Retire the classical signature half and mark legacy profiles as legacy.

## Copy

Q-VITRN gives the strongest quantum protection Compact can provide today, a rotating hash-locked ownership check, and is designed so Midnight's upgrades can be adopted. Preview only, unaudited. Evidence is in the qvitrn-mode1 repository.

Short post:

Q-VITRN: a Midnight token standard with a rotating hash-locked ownership check, the strongest quantum protection Compact can give today, built to follow Midnight's upgrades. Preview only, unaudited. Check it, don't trust it: github.com/BikramBiswas786/qvitrn-mode1
