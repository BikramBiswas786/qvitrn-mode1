# hybrid-1 (archived, locked)

Contract: 7ee02b4c8dc1cd5df5f29e54e876df88c5be576254bcd865ff49f66ad6c23320 (Midnight Preview).

## What it is
The first Preview test of the hash-lock design. A register landed at block 377172 and an issue of 25 at block 377189. The commitment rotated, and the secret was never written on chain. The next preimage was not kept, so the account is locked.

## Status
Not in the evidence index. This is archived history, not a standard to build on.

## What you can test
- Level 2 (read-only): `npm run read-preview` does not include this contract. Query the indexer yourself:

```bash
curl -s https://indexer.preview.midnight.network/api/v4/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"query($a: HexEncoded!){ contract(address:$a){ address } }","variables":{"a":"7ee02b4c8dc1cd5df5f29e54e876df88c5be576254bcd865ff49f66ad6c23320"}}'
```

Confirm the address exists. A register landed at block 377172 and an issue of 25 at block 377189. The stored commitment no longer opens. No spend is possible.

## Why it matters
It shows why the later profiles derive every secret from a seed and write a journal before proving. hybrid-1's lock is the failure those features prevent.

## Limits
Pre-dates the account-id and issuer fixes. Do not use it as a reference for the current rules.
