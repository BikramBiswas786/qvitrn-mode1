# Custody rehearsal

Preview only. No key is written into this file.

## Local, L1

`node --experimental-strip-types --test scripts/hybrid7/custody.test.mjs` generates a 2-of-3 committee with `generateCommittee` in `scripts/committee/keys.mjs`, splits each signing key with `scripts/committee/shamir.mjs`, writes the three pieces into three temporary directories (mode 700), restores from the first two directories, refuses one directory, and signs one local maintenance update with those two restored keys. The update is not submitted. The directories are deleted before the function returns. The result contains no key.

## Not done on chain

A maintenance update signed by two distinct holders, named by the owner and stored apart, has not been sent. The throwaway committee inside the CI rehearsal is not that flow. The on-chain step stays blocked until those holders are named.
