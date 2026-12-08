# Mode 2

Contract: 7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2 (Midnight Preview).
Source: contracts/qvitrn-rev-3.compact.

## What it is
[fill: one line from the owner. The source name suggests it uses the earlier "REV" rule from PR #461 and not the hybrid-3 spend rule. Confirm before publishing.] The repo marks it optional.

## What you can test
- Level 2: `npm run read-preview`. Expected: maintenance committee of 1 key. `npm run check-evidence`.
- Level 3: `npm run compile:mode2`.
- Level 5: [fill: how a spend is run in this mode].

## Known limits
One-key maintenance committee (that key can replace verifier keys). Not redeployed. Not part of the current standard.
