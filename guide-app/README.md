# Q-VITRN guide app

A static, read-only web app for Q-VITRN, the post-quantum hybrid token and asset standard on Midnight Preview (testnet). It renders the guide book, checks evidence receipts on the public Midnight Preview indexer, recomputes the published vectors in the browser and shows each profile's build and porting facts.

**This app never asks for a seed phrase, secret or key.** It has no wallet connection, sends no transaction and stores nothing in the browser. Its only network calls are read-only GraphQL queries to `https://indexer.preview.midnight.network/api/v4/graphql`, which allows cross-origin requests, so no server-side proxy is needed.

## What it shows

| View | What it does |
|---|---|
| Verify (default) | Three entry paths (no coding, Midnight developer, other-chain developer), a transaction lookup by 33-byte identifier or 32-byte hash, the live maintenance committee of Mode 1, Mode 2 and Grade 2, the key check summary and hover notes for Hash, Block, Dust/tDUST, committee 0 and committee 1 |
| Guide | The full guide book (`content/GUIDE.md`) with search, a copy button on every code block and rendered diagrams |
| Get a wallet | How to install Lace, switch to Preview and get test coins from the faucet (instructions only) |
| Evidence | Every transaction in `../evidence/runs.json`, with the recorded indexer hash and block, an explorer link and a live "Check this transaction" button. Times in IST with UTC alongside |
| Key check | Mode 1 `keyOf` (Keccak-256), `wordOf(25)`, the Mode 1 issue-25 intent and Mode 2 `keyOf` (SHA-256), plus the refusals, all from the published dummy inputs |
| Roadmap | The next milestones |
| Build, Hold, Prove (Advanced) | Profile table (hash, Ed25519 in the circuit, compile command, porting notes), wallet-to-transfer steps and proof-server steps |

## Build and test

```sh
cd guide-app
npm ci
npm test            # published vectors and the profile table
npm run build       # writes dist/
npm run serve       # http://127.0.0.1:8090/ with the same headers as dist/_headers
npm run check-live  # read-only: the 0064fea1 and 3a295c3d lookups on the Preview indexer
```

`npm run refresh-evidence` re-reads every identifier in `../evidence/runs.json` from the public indexer and rewrites `content/evidence-index.json` (recorded hash, block and time). It is read-only. The site re-checks each row live either way.

The app is self-contained in this folder and has its own `package.json`, so it does not change the repository's root dependencies or `npm test`.

## Deploy

`dist/` is a plain static folder. Publish it on any static host. `dist/_headers` sets a Content-Security-Policy that allows scripts only from the site itself and network calls only to the Preview indexer.
