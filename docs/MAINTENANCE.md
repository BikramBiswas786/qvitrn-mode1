# Maintenance locks

A lock here is a Midnight Contract Maintenance Authority. It is not Mode 1 and it is not Mode 2.

Midnight's docs say the authority exists so a contract can survive a proof-system upgrade. It can insert a new verifier key, remove an old one, or replace itself. A contract deployed with an empty committee cannot do any of those. It is permanently non-upgradable. Multi-key authorities are planned; the current Midnight.js path installs a single signing key.

| Name | Committee | What it means |
|---|---|---|
| immutable lock | length 0 | Nobody can replace the verifier keys. No future proof-system upgrade on this address. One-way. |
| governed lock | length 3 or more, threshold 2 or more | A later verifier replacement needs the threshold. A 2-of-2 is not this. Multi-key is not settable on Midnight today. One-way when it is. |
| one-key committee | length 1, threshold 1 | The only Contract Maintenance Authority Midnight currently installs. That key can insert new verifier keys when the proof system upgrades. It can also replace the verifier keys. A spend warns and continues. |

Deployed contracts keep their code and their addresses. Replacing the authority does not change the circuit. It has not been done on Mode 1 (`f125cd8d…`), Mode 2 (`7e676d25…`), or either hybrid-4s contract (`ca9d320d…`, `36b1f29b…`). The deploy keys are not in this environment, and the replacement is one-way. Do not deploy a third hybrid-4s contract until that choice is on chain.

Grade 2 `8d15ef41…` is already an immutable lock. The rotation identifier is `00d86bed7b4681f1015d9d92189db133525e88b91a205aeab5d4a63ad185debe9c`. It is still one mint proof, not dual control, and it is not institutional-ready. A proof-system upgrade on that address requires a new contract.

`evidence/maintenance.json` records, for every contract in `evidence/runs.json`, the committee length, threshold, counter, and the SHA-256 of every verifier key. `npm run check-evidence` rejects a contract that is missing those fields, and it rejects a record whose live indexer values no longer match.

`npm run spend` warns on a one-key committee and continues. That is Midnight's current authority. It refuses a 2-of-2 committee, any other shape, and an authority the indexer did not return. The desk names the profile and the lock on every row.

`scripts/tester/authority.mjs` only replaces a fresh 1-of-1 deploy with an empty committee. It does not build a 2-of-2 committee.

## Signature scheme upgrade

hybrid-4s hardcodes `ed25519Verify` and writes `schemeOf = "ed25519"` at register. Compact 0.37.0 has no `mlDsa65Verify`. A later lattice check is a new circuit.

`contracts/qvitrn-hybrid-5.compact` compiles and is not deployed. `accountOf` uses the hybrid-4s domains, so the same secret is the same account id. The intent adds a scheme word. Key and register domains are the hybrid-5 strings, so a hybrid-4s commitment does not open a hybrid-5 spend. The circuit still checks Ed25519. `scripts/hybrid4s-circuit.test.mjs` checks the account match. `npm run compile:hybrid5` typechecks the contract.
