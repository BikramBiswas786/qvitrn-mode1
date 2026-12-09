# Preprod, read-only

Not ready for a transaction. No Preprod transaction was sent. No Cardano indexer was used.

Midnight's network page, published 2026-12-05, says the Midnight-hosted Preprod hosts `rpc.preprod.midnight.network` and `indexer.preprod.midnight.network` were retired at 22:00 UTC on 9 October 2026, the RPC shut down on 18 November 2026, and Blockfrost is the public Preprod indexer and node RPC. Every Blockfrost request needs a Midnight Preprod project token. Local proving docs (8 December 2026) say public networks do not provide a proof server. The local proof server for ledger 9 is `midnightntwrk/proof-server:9.0.2`.

Checked from this environment, read-only, no token:

| Endpoint | Result |
|---|---|
| `https://rpc.midnight-preprod.blockfrost.io` | HTTP 403 `{"error":"Forbidden","message":"Missing project token. Please include project_id in your request.","status_code":403}` |
| `https://midnight-preprod.blockfrost.io/api/v0` | HTTP 403, same message |
| `https://rpc.preprod.midnight.network` | HTTP 410 `ENDPOINT_DECOMMISSIONED`, points at Blockfrost |
| `https://indexer.preprod.midnight.network/api/v4/graphql` | HTTP 410, decommissioned 2026-10-09 |
| `https://indexer.preprod.midnight.network/api/v3/graphql` | HTTP 410, decommissioned 2026-10-09 |
| `https://lace-proof-pub.preprod.midnight.network/version` | DNS failure (curl exit 6) |

Older notes that still list `lace-proof-pub.preprod` or `indexer.preprod` `/api/v3` are stale.

`scripts/preprod/qualify.mjs` refuses a Preview URL and a mainnet URL. It does not send a transaction. Do not weaken it.

## Blocker

End-to-end Preprod waits on the owner: a Blockfrost Midnight Preprod project token, and an explicit authorization before any Preprod transaction. Until both exist, Preprod evidence is this page. It is not an indexed transaction set.

Do not point a Preview wallet at these hosts. Do not use a mainnet host.
