# Grade 2

Contract: 8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a (Midnight Preview).
Source: contracts/qvitrn-grade2.compact.

## What it is
The officer rule plus an authority lock. The maintenance committee is empty (length 0, threshold 1, counter 1). An empty committee cannot sign a verifier-key replacement, so nobody can swap the verifier on this contract.

## What you can test
- Level 2: `npm run read-preview`. Expected: maintenance committee length 0, threshold 1, counter 1. `npm run check-evidence`.
- Level 3: `npm run compile:grade2`.
- Check the history yourself: find the rotation transaction that emptied the committee, and compare the verifier key hashes at deploy time with the current ones. A single update could change both, so look at both. [fill: script name if `scripts/grade2-history.mjs` exists]

## Known limits
- Still one proof, not dual control. Two distinct officer identities do not show two independent people approved.
- Immutable: it can never be upgraded in place. A later profile is a new contract and a holder move.
- This is not institutional readiness.
