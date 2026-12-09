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
| hybrid-5 | The comment said the account id matched hybrid-4s. The domains were `account-seed5` and `account5`, so it did not. | Domains are `qvitrn-account-seed4` and `qvitrn-account4`. Deployed at `8b6b569d…` with an empty committee. Register, issue, and transfer are recorded in evidence/runs.json run 48142905520. A lattice verifier cannot be inserted on this address. |
| Evidence | `check-evidence` still requires length, threshold, counter, and verifier-key SHA-256, and it compares them with the indexer. | Unchanged. |
| Preprod, institutional pilot, mainnet | No Preprod transactions. Grade 2 is one proof. MIP #462 is open, not accepted. No deployment authorization. | Not marked ready. |

## Still not done, and why

hybrid-5 is deployed and its committee is empty. Mode 1, Mode 2, and both hybrid-4s contracts are still 1-of-1. Replacing those needs the original deploy maintenance key, which was not saved and is not the fee-wallet seed. Grade 2s `949d4b7a…` is also one key, and that deploy key was not saved. A 3-key threshold-2 committee was read back only on throwaway `26a3cf6d…`, and a later two-key update emptied it. That is not a governed lock on any reference contract.
