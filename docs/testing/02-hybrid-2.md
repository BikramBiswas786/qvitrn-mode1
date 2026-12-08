# hybrid-2 (legacy evidence)

Contract: 926856bddaa9260693e2a9221ebc7c8c297c98b26a654de2e92a1a24b321287a (Midnight Preview).
CI run: https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47115974375

## What it is
The first full run over every asset family: deploy, two registers, and every spend, including data and a second key. Ledger after the last call: issuer 19 and SFT 4, user 6 and SFT 3, NFT back with the issuer, data record with the user. The fee was DUST. No tNIGHT moved.

## Status
In the evidence index as legacy evidence. It uses the older commitment formula (keccak256 of a domain and the secret), so account `a` reused hybrid-1's commitment. The current formula binds the contract id. It is not the standard.

## What you can test
- Level 2: `npm run read-preview` and `npm run check-evidence`. Compare the balances above with the indexer.
- Level 1: read `claim-audit.md`. It lists every spend and what each one shows.
- The `keyof` check covers the current formula, not this older one.

## Limits
Older formula, one-key maintenance committee [confirm on indexer], free-form names. Not redeployed.
