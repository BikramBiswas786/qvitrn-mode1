# Run log

## 2026-12-07

Agent 01, branch `agent/01-preprod`, base `8925c2d7aa3495f12d3e944191171c9488ffad7b`. Read-only Preprod qualification under `scripts/preprod/`. No transaction. No mainnet. Preview indexer evidence was not relabeled as Preprod. Official Blockfrost Preprod URLs and support-matrix versions are recorded in `scripts/preprod/config.json` with `status: unconfirmed` because no project token was used and no live probe was required. Command: `node --test scripts/preprod/health.test.mjs`.
