# Maintenance locks

A lock here is a Midnight maintenance authority. It is not Mode 1 and it is not Mode 2.

| Name | Committee | What it means |
|---|---|---|
| immutable lock | length 0 | Nobody can replace the verifier keys. This is one-way. |
| governed lock | length 3 or more, threshold 2 or more | A later verifier replacement needs the threshold. A 2-of-2 committee is not this: one lost key freezes it. This is one-way. |
| one-key committee | length 1, threshold 1 | Not an allowed maintenance state. That key can replace the verifier keys. |

Deployed contracts keep their code and their addresses. Replacing the authority does not change the circuit. It has not been done on Mode 1 (`f125cd8d…`), Mode 2 (`7e676d25…`), or either hybrid-4s contract (`ca9d320d…`, `36b1f29b…`). Pick the immutable lock or the governed lock before doing it. Do not deploy a third hybrid-4s contract until that choice is on chain.

Grade 2 `8d15ef41…` is already an immutable lock. The rotation identifier is `00d86bed7b4681f1015d9d92189db133525e88b91a205aeab5d4a63ad185debe9c`. It is still one mint proof, not dual control, and it is not institutional-ready.

`evidence/maintenance.json` records, for every contract in `evidence/runs.json`, the committee length, threshold, counter, and the SHA-256 of every verifier key. `npm run check-evidence` rejects a contract that is missing those fields, and it rejects a record whose live indexer values no longer match.

The desk warns when a shown contract is a one-key committee. A spend on that contract is not in an allowed maintenance state.
