# hybrid-3 (Mode 1): the compatibility baseline

Contract: f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c (Midnight Preview).
Source: contracts/qvitrn-hybrid-3.compact. Do not edit it: this contract is indexed.

## What it is
A spend opens a Keccak-256 secret preimage, checks Ed25519 over the same intent, and rotates the commitment. Indexer reading on 2026-12-06: maintenance committee of 1 key (length 1, threshold 1); accounts account-a (18), account-user (7), user (0, retired); minter account-a.

## Proof size
The Mode 1 spend prover key is 553,678,623 bytes (about 528 MiB). A phone does not prove it. The proved spend on the books is CI run 47535183818 (store-before-proof).

## What you can test
- Level 1: `npm ci && npm test && npm run keyof`.
- Level 2: `npm run read-preview` (confirm length 1, threshold 1) and `npm run check-evidence`.
- Level 3: `npm run compile:mode1` with Compact 0.37.0.
- Level 5: a Preview spend through the desktop client. [fill: command or screen] Each proof takes several minutes.

## Known limits
- The one maintenance key can still replace the contract's verifier keys.
- First-come account names. The issuer's commitment was not pinned at deploy.
- Fixed by hybrid-4s. This contract is not redeployed.
