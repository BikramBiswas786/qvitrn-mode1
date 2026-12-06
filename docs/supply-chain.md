# Supply chain

Recorded on base `8925c2d7aa3495f12d3e944191171c9488ffad7b` after `npm ci` and `npm audit --omit=dev` (Node 22.23.3, npm 10.9.9):

```
1 high severity vulnerability
```

The finding was `ws` `8.0.0 - 8.22.2`, hoisted from the direct pin `8.18.3`. `npm audit fix --force` was not run. It would have installed `ws@8.23.1` and reported that version as outside the exact pin.

## ws advisories

| Advisory | Severity | Vulnerable range on 8.x | Patched in |
| --- | --- | --- | --- |
| GHSA-58qx-3vcg-4xpx | moderate (grouped under the high `ws` finding) | `>=8.0.0 <8.20.1` | 8.20.1 |
| GHSA-96hv-2xvq-fx4p | high | `>=8.0.0 <8.21.0` | 8.21.0 |
| GHSA-37g9-w4hg-h9qr | high | `>=8.0.0 <8.23.0` | 8.23.0 |

## Disposition

Updated, not deferred. The direct pin changed from `8.18.3` to `8.23.0`. That is the minimum 8.x release that covers all three advisories. It is not a major bump, and it stays inside the ranges the parent packages already accept:

- `@polkadot/x-ws@14.0.3` depends on `ws@^8.18.0` (wallet SDK → Polkadot RPC)
- `smoldot@2.0.26` depends on `ws@^8.8.1`
- `graphql-ws@6.4.3` peers `ws@^8`
- `@midnightntwrk/midnight-js-indexer-public-data-provider@6.0.0` depends on `ws@^8.23.0`

No Midnight package was upgraded. The indexer’s already-resolved nested copy `ws@8.23.1` was left as it was; it was outside the vulnerable range before this change. Cryptographic packages, Compact contracts, and MIP #462 were not edited.

`ws` is the socket client used by the Midnight wallet and indexer packages for local Preview development. This repository does not claim a production deployment.

After the pin change, `npm audit --omit=dev` reported `found 0 vulnerabilities`.

## License

This repository is source-available review material until the owner publishes a license.

Nothing in this change scans secrets by uploading them.
