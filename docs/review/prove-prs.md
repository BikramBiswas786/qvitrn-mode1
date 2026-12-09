# prove-run pull requests #2 and #4

Triage only. Neither pull request was merged from this pass.

## #2 harden/burn-dummy-user

Stacked on an old base. It burns the `0x07…07` user account and adds a dummy-user guard that overlaps `dummy-guard.mjs`. That guard already exists on prove-run main and refuses `0x07…07` and guessable patterns. Merging the pull request as it stands can delete `chain-*-user.mjs` files and conflict with main.

Recommendation: close it, or rebase it onto current main and drop the parts main already has. Do not merge it as it stands.

## #4 docs/prior-run-ids

Docs only. `SECRETS.md` prior-run ids from base `8216b47`. The notes say Mode 2's next rev-holder prior run is `47573209450`, and Mode 1 desk/holder prior run is `47565937779`.

Recommendation: the owner confirms those artifact ids, then the branch is rebased. Do not merge it if the rebase would revert a newer `SECRETS.md`.

Both stay open until the owner says otherwise.
