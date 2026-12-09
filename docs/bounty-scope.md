# Bug bounty scope (draft)

No bounty is open. No amounts are set. No review has been done. The owner decides whether a bounty exists at all.

Frozen against tag `preview-phase-2026-12-09` (`383896c`). Preview and other public test networks only. No mainnet. No value.

## In scope, once the owner opens it

- A spend that lands without opening the current commitment, or that stores an empty or reused next commitment.
- A `keyOf` implementation in this repo that disagrees with `c734ab74…` on the published vector.
- A maintenance label that calls a 2-of-2 committee a governed lock, or a one-key committee an immutable lock.
- Evidence that cites a transaction the indexer does not have.
- A committed seed, preimage, share, or private key.

## Out of scope

- Mainnet, or any request to deploy there.
- "Not post-quantum end to end." That is a stated limit, not a bug.
- Grade 2 and Grade 2s being one proof or one key. That is stated.
- Lost deploy keys on Mode 1, Mode 2, hybrid-4s, and Grade 2s. That is stated.
- A proof server that is not on loopback. The client already refuses it.
- Issues that need a seed to demonstrate. Describe the public inputs. Do not send the seed.

## Disclosure

Use a private GitHub security advisory on [BikramBiswas786/qvitrn-mode1](https://github.com/BikramBiswas786/qvitrn-mode1). This repo does not publish a disclosure email. Do not open a public issue for a live secret or a spend that moves a balance. Testnet phase means Preview, or Preprod after the owner has authorized Preprod. Do not test on mainnet.
