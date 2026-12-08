# Grade 2

Contract: 8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a (Midnight Preview).
Source: contracts/qvitrn-grade2.compact.

## What it is
The officer rule plus an authority lock. The maintenance committee is empty (length 0, threshold 1, counter 1). An empty committee cannot sign a verifier-key replacement, so nobody can swap the verifier on this contract.

## What you can test
- Level 2: `npm run read-preview`. Expected: maintenance committee length 0, threshold 1, counter 1. `npm run check-evidence`.
- Level 3: `npm run compile:grade2`.
- Check the history yourself: the rotation that emptied `8d15ef41…` is transaction identifier `00d86bed7b4681f1015d9d92189db133525e88b91a205aeab5d4a63ad185debe9c` (indexer hash `901f143280ace79c57c9b60f05e70f533421f1b33d9813dc3c2e4f05cf493c50`). `evidence/maintenance.json` stores the current verifier-key SHA-256 of `mint`, `register`, `allow`, and `spend`. No later verifier replacement is recorded. The earlier Grade 2 addresses `2cfa360b…` and `17e5377d…` still show committee length 1.

## Known limits
- Still one proof, not dual control. Two distinct officer identities do not show two independent people approved.
- Immutable: it can never be upgraded in place. A later profile is a new contract and a holder move.
- This is not institutional readiness.
