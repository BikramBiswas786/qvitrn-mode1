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

`npm run spend` refuses a contract that is not an immutable lock or a governed lock. `--accept-one-key` is the only way past that refusal, and it prints a warning. The desk names the profile and the lock on every row. A 2-of-2 committee is refused the same way as a one-key committee.

The on-chain replacement has not been sent. The deploy keys for Mode 1, Mode 2, and the two hybrid-4s contracts are not in this environment, and the replacement is one-way. `scripts/tester/authority.mjs` only replaces a fresh 1-of-1 deploy with an empty committee. It does not build a 2-of-2 committee.

hybrid-5, a profile id and a signature-scheme tag on every intent, is not in this release. That change would alter the hybrid-4s commitment, so it is a new contract, new keys, and new spends. hybrid-4s has no clean signature upgrade.
