# Mode 2

Contract: 7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2 (Midnight Preview).
Source: contracts/qvitrn-rev-3.compact.

## What it is
Optional second spend mode. The commitment is `persistentHash` of domain `qvitrn-rev-key3`, this contract, this account, and the secret. A Mode 1 keccak commitment does not open it. The repo marks it optional. Not the current standard.

## What you can test
- Level 2: `npm run read-preview`. Expected: maintenance committee of 1 key. `npm run check-evidence`.
- Level 3: `npm run compile:mode2`.
- Level 5: not wired in this repo. `npm run spend` and `npm run tester:run` are the Mode 1 tester. Do not point them at this contract. The indexed Mode 2 spends are already in EVIDENCE.md.

## Known limits
One-key maintenance committee (that key can replace verifier keys). Not redeployed. Not part of the current standard.
