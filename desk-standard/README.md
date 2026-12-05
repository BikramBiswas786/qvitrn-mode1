# qvitrn-standard desk (source + fixes)

The page at https://qvitrn-standard.netlify.app/ had no source in any repo. This
folder holds it.

- `original/`: the files as deployed on 2026-12-06 (Netlify deploy
  `6b14167bc7c8d6d8b965dfaf`, published 2026-12-05 19:21 IST), fetched read-only
  over HTTPS. `index.html` and `sample.html` include the Netlify-injected comment
  and HUD script exactly as served. Kept for audit only; do not deploy.
- `site/`: the fixed page. `node scripts/build-desk-standard.mjs` writes
  `desk-standard/dist/` (git-ignored) with `@noble/hashes` vendored and a
  `_headers` CSP.

## What was wrong in `original/` and what `site/` does

| Problem in original | Fix in site |
| --- | --- |
| keyOf checker hashed `f125cd8d…` / `0x…01` / `0x…02` and compared to the vector for `0x11…` / `account-a` / `0x07…`, so it always showed **FAIL** | Hashes the vector's real inputs (same as `scripts/keyof.mjs`): **PASS**, `c734ab74…` |
| "empty next / reused / cross-contract: refused" were fixed strings | Computed from `keyOf` each load |
| On load, wrote a random "next secret" to `localStorage["qvitrn:next"]` | Writes nothing to localStorage, sessionStorage or IndexedDB. Removes any `qvitrn:*` key an older version left, and says so |
| "Download backup" exported that value as plaintext JSON | Removed. The page never creates, holds or downloads a secret |
| Send fetched `/proof-versions` and then said "Next secret rotated. Old secret cannot open this account." No proof, no transaction | Send is always disabled and labelled display-only. Clicking it says nothing was proved, signed or submitted |
| Balance showed the word "live" | Says balances are not read here (`npm run read-preview`) |
| Keccak loaded from `esm.sh` at runtime (third-party code with no integrity pin) | Served from this origin (`vendor/noble-hashes`), CSP `script-src 'self'` |
| Inline scripts; no CSP | Scripts in `app.js` / `sample.js`; CSP, `nosniff`, `no-referrer` via `_headers` |
| "A builder wrote this book" (claims a third party) | "A sample share book read from the published Grade 2 contract" |

The value the old page put in `qvitrn:next` (and any downloaded
`qvitrn-backup.json`) was random and never registered on chain, so clearing
it loses nothing.

## Check

```
npm ci
node scripts/build-desk-standard.mjs
PLAYWRIGHT_DIR=<dir with node_modules/playwright> CHROME=/usr/bin/google-chrome \
  node scripts/check-desk-standard.mjs                 # fixed: pass
node scripts/check-desk-standard.mjs desk-standard/original   # old: fails
```

## Deploy

Not deployed. The live site is unchanged. A deploy (draft first:
`netlify deploy --dir desk-standard/dist --site cb195478-579a-4836-a666-7eaef801b560`,
then `--prod`) waits for Grok Bot's go.
