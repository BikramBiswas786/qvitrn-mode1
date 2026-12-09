# Pilot-partner outline

**Outline only. Not an offer, not terms, and not an agreement.** Preview only. No mainnet. No Preprod. No customer is named. No revenue is stated. No partner is described as a customer, a design partner, or an endorser. This outline does not say the work is first, only, or better than any other work.

The committee handoff result is not in this branch. Task C has not recorded a throwaway contract here. A pilot session must not be told that Midnight Preview accepts a 3-key, threshold-2 committee.

## Who

One unnamed party, called a pilot partner only inside this outline. The role is to watch a read-only Preview session and to say whether the written record matches what they saw. They are not asked to send assets, to take a Shamir share, or to put their name on a public claim.

## Network

Midnight Preview. Dust and tNIGHT, if a fee is spent at all, are testnet units. No mainnet address. No mainnet toolchain target. No production key. Existing public contracts may be read. They are not to be upgraded in the pilot. A new contract, if Task C has not landed, is out of scope; the session then stops at read-only indexer checks of contracts already listed in `EVIDENCE.md`.

## What the partner is given

- This outline and [key-manager-brief.md](key-manager-brief.md).
- Public transaction identifiers and contract addresses already in the repository.
- A checklist of indexer fields: committee length, threshold, counter.

## What the partner is not given

- A maintenance key, a Shamir share, a holder seed, a secret, or a preimage.
- A promise that a 3-key committee will succeed.
- A token allocation, a fee, or a revenue share.
- Permission to describe the session as adoption, a sale, or an endorsement.
- Any other party's name to use as a reference.

## Session

1. Read the indexer for one already-deployed contract. Write down length, threshold, and counter. Expected today, from the repository's own evidence, is length 1 on Mode 1 and the hybrid-4s contracts, and length 0 on Grade 2 `8d15ef41…` and hybrid-5 `8b6b569d…`. If the live numbers differ, record the live numbers. Do not "correct" them in the session.
2. Do not deploy. Do not call `replaceAuthority`. Do not run the tester lock. Those steps belong to Task C on a throwaway contract, after this outline, and only with keys that are not a partner's.
3. Walk the holder journal on paper: status `preparing`, then a fake `proving`, and `n` does not move until a chain commitment matches the next commitment. Use synthetic commitment strings. Exchange no seed.
4. Stop. One session. The record of the session is the indexer fields and the time they were read. A mismatch is a successful record of a mismatch, not a failed pilot to be talked over.

## Stop

Stop if anyone asks for mainnet, for real assets, for customer data, for a share of a live key, or for language that the partner is a customer or that the committee handoff has succeeded. Stop if a key, seed, or share would have to be shown to continue.

## After the session

File the public fields only. Do not file a seed, a secret, a preimage, or a private key. Do not open a follow-up that names the partner. Counsel questions in [counsel-questions.md](counsel-questions.md) stay unanswered by the session. HSM rows in [hsm-ed25519-checks.md](hsm-ed25519-checks.md) stay checks, not passes, unless a later note records a specific device, firmware, and mechanism list.
