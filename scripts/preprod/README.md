# Preprod qualification (read-only)

This directory is a **Preprod** qualification package. It is **not** Preview.

Preview evidence must never be relabeled as Preprod. A hash, contract address, balance, or health result read from the Preview indexer is Preview evidence only. The official Preview indexer, which this package does **not** treat as Preprod, is:

`https://indexer.preview.midnight.network/api/v4/graphql` (`network=preview`)

That URL is also stored in `fixtures/preview-indexer.json` with `"network": "preview"`. `health.mjs` rejects it when the active network is `preprod` (hostname string check). It does not call that host in the test.

## What is confirmed, and what is not

`config.json` records values read from Midnight docs on 2026-12-07:

- Networks and environments: <https://docs.midnight.network/guides/networks-and-environments>
- Environments and endpoints: <https://docs.midnight.network/relnotes/network>
- Support matrix (Preprod, client versions as of 4 December 2026): <https://docs.midnight.network/relnotes/support-matrix>

| Field | Recorded value | Meaning |
| --- | --- | --- |
| `network` | `preprod` | Network id. Not `preview`. Not `mainnet`. |
| `indexer` | `https://midnight-preprod.blockfrost.io/api/v0` | Blockfrost GraphQL base. Needs `?project_id=<token>`. |
| `relay` | `wss://rpc.midnight-preprod.blockfrost.io` | Blockfrost node WebSocket. Needs the same token. |
| `proofServer` | `http://localhost:6300` | Documented local prover only (proof server 9.0.2). Not a public Preprod host. |
| `faucet` | `https://midnight-tmnight-preprod.nethermind.dev/` | Preprod faucet UI. This package does not request tokens. |
| `compiler` | `0.37.0` | Compact toolchain version from the Preprod support matrix. Not a URL. |
| `midnightJs` | `6.0.0` | Midnight.js version from the Preprod support matrix. Not a URL. |

`status` is **`unconfirmed`**. The hosts above are documented, but this package has no Blockfrost Midnight Preprod project token and does not send a live probe unless `PREPROD_INDEXER_URL` is set. **Preprod capability is not complete** until a real tokenized endpoint answers. Retired Midnight-hosted hosts (`indexer.preprod.midnight.network`, `rpc.preprod.midnight.network`) are not usable substitutes.

Nothing here targets mainnet. Nothing here broadcasts.

## Health check

`health.mjs` prints `config.json` and then:

- exits non-zero if `--broadcast` is passed, before any request
- exits `0` with `status: not-configured` when `PREPROD_INDEXER_URL` is unset (this does not fail the suite)
- exits non-zero if that URL, or the configured indexer or relay, is a Preview host while `network` is `preprod`
- otherwise sends one GraphQL POST `{ __typename }` and prints the HTTP status

No wallet, no seed, no submit, no proof witness.

There is no npm script. `package.json` is not part of this package. Run:

```bash
node --test scripts/preprod/health.test.mjs
```

To probe a real indexer later (still read-only; do not pass `--broadcast`):

```bash
PREPROD_INDEXER_URL='https://midnight-preprod.blockfrost.io/api/v0?project_id=<token>' node scripts/preprod/health.mjs
```

Do not put the token in the repo. The script redacts `project_id` in the line it prints.
