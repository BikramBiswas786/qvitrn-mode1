# Repo audit, 8 December 2026

This is a read of this repository against Midnight's maintenance-authority docs. It is not a third-party audit.

## What Midnight's docs require

A Contract Maintenance Authority inserts a new verifier key when the proof system changes, removes an old one, or replaces itself. An empty committee cannot do any of those. Midnight.js currently installs one signing key. Multi-key committees are documented as planned, not as something a deploy can set today. The signing key is not derived from the wallet seed.

## What this repo does

| Surface | Finding | Change |
|---|---|---|
| Deployed profiles | Mode 1 `f125cd8d…`, Mode 2 `7e676d25…`, hybrid-4s `ca9d320d…` and `36b1f29b…` are one-key committees. Grade 2 `8d15ef41…` is an empty committee. | Left as deployed. Replacing an authority needs the deploy key, which is not in this environment, and emptying it removes the upgrade Midnight describes. |
| Spend client | It used to refuse every one-key contract. That blocks the only authority Midnight installs. | A one-key committee now warns and continues. A 2-of-2, any other shape, and an unreadable authority still exit 2. |
| hybrid-4 | `serialize` cannot bind a curve point to the account. | Deploy gate still exits 2. Not deployed. |
| hybrid-4s probes | Source text was the only check. | `scripts/hybrid4s-circuit.test.mjs` runs the compiled circuit: wrong secret, second register, reused next key, and an issue past `Uint<64>` are refused. |
| hybrid-5 | The comment said the account id matched hybrid-4s. The domains were `account-seed5` and `account5`, so it did not. | Domains are now `qvitrn-account-seed4` and `qvitrn-account4`. The test asserts the account ids match and the key domains do not. Not deployed: no proof server and no deploy key here. |
| Evidence | `check-evidence` still requires length, threshold, counter, and verifier-key SHA-256, and it compares them with the indexer. | Unchanged. |
| Preprod, institutional pilot, mainnet | No Preprod transactions. Grade 2 is one proof. MIP #462 is open, not accepted. No deployment authorization. | Not marked ready. |

## Still not done, and why

A new hybrid-5 deployment and a committee replacement are chain transactions. This environment has neither the proof server nor the deploy keys. Sending either without those would be a fabricated result.
