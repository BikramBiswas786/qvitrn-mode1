# Integration surface

Package: `packages/qvitrn-core`, name `qvitrn-core`, version `0.1.0`. Not published to npm. A product installs the packed tarball or, after this directory is on `main`, packs it from a checkout of this repo. It does not copy `scripts/` or `contracts/`.

## What it exports

- `keyOf`, copied from `scripts/keyof.mjs`. Domain `qvitrn-hybrid-key3`. Worked vector `c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1`.
- `mode1IssueIntent`, the same 13-field concatenation that file uses for an issue of 25. Expected digest `9f89be7b2ded2fa22c6a7d2891141a77315828f4b1d10e30c72fe40df445b72a`.
- `MODE2_DOMAIN` `qvitrn-rev-key3`. Passing that string to `keyOf` is not a Mode 2 `persistentHash`. A Mode 1 commitment does not open Mode 2. The persistentHash formula stays in `contracts/qvitrn-rev-3.compact` and is not reimplemented here.
- Profile ids and statuses. `hybrid-6` is `active`: Preview `58cd0ce8…`, empty committee, register and issue 25 recorded. `hybrid-5` is `legacy`: it is the earlier Preview address, and it still has the self-move defect. `hybrid-4s` is `legacy`. `hybrid-4` and `grade-1` are `refused`.
- `lockName` and `maintenanceRecord`. The strings match `scripts/maintenance-record.mjs`, including `not an allowed maintenance state`.
- `hybrid5SelfMoveRefused(op, account, recipient)`. True for `nft-move`, `sft-move`, and `data-move` when the recipient bytes equal the sender. Deployed hybrid-5 does not check this. A self `sft-move` credits the lot with the pre-debit balance plus the amount. Callers refuse before they build a proof. This is not a change to `8b6b569d…`.
- `readMaintenance(address, { fetchImpl })`. It reads committee length, threshold, and counter from the public Preview indexer and returns the lock label. `verifierKeys` is empty. The SHA-256 of each raw verifier key stays in `scripts/check-evidence.mjs`, which has the ledger deserializer. This package does not fetch a seed and does not submit a transaction.

## Versions

Semantic versions. A change to a derivation, an intent field order, or a lock-name string is a breaking change and a new profile id. Old profile ids are not edited. Tag the repo when a version is cut. This file does not cut that tag.

## Check

From this repo: `npm run conformance`.

From a clean directory, after `npm pack` in `packages/qvitrn-core`:

```bash
npm install ./qvitrn-core-0.1.0.tgz
npm explore qvitrn-core -- npm test
```

`npm explore` runs the suite inside the installed package. Passing `node --test node_modules/qvitrn-core/test/...` does not, because Node's test runner skips that path. The suite does not need this repo's sources.
