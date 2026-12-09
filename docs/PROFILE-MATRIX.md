# Q-VITRN Profile Matrix

Q-VITRN is one standard with more than one profile. A new profile is how the standard moves forward. An older deployed profile is a compatibility baseline: its source and its published Preview evidence stay unchanged so a reviewer can still reproduce them. That is not a stop on the standard, and it is not a claim that Mode 1 is the only profile people will use.

"Compatibility baseline" means:

- Do not silently edit `contracts/qvitrn-hybrid-3.compact` after `f125cd8d…` was indexed. A changed circuit would no longer match the published verifier keys and the published transactions.
- Ship the next behavior as a new profile id (`qvitrn-rev-3`, `qvitrn-token-1`, `qvitrn-hybrid-4`, `qvitrn-hybrid-4s`, Grade 2, and later profiles), with its own contract, tests, and evidence.
- Millions of users, if they come, use the profile that is actually specified, deployed, and evidenced at that time. They do not inherit READY from a different profile.

| Profile | Contract | Hash / domain | Where a reviewer starts | What is actually true |
|---------|----------|---------------|-------------------------|------------------------|
| hybrid-1 | archived Preview test `7ee02b4c…` | early hash lock | [docs/testing/01-hybrid-1.md](testing/01-hybrid-1.md) | Archived and locked. Not in the evidence index. Not a profile to build on. |
| hybrid-2 | `926856bd…` | older keccak of domain and secret | [docs/testing/02-hybrid-2.md](testing/02-hybrid-2.md) | Legacy evidence. Account `a` reused hybrid-1's commitment. Not the standard. |
| Mode 1 / hybrid-3 | qvitrn-hybrid-3.compact | keccak256 `qvitrn-hybrid-key3` | [SETUP.md](../SETUP.md) and [docs/testing/03-hybrid-3-mode-1.md](testing/03-hybrid-3-mode-1.md) | Compatibility baseline at `f125cd8d…`. One-key committee. Free-form names. Source is not edited and the contract is not redeployed. |
| Mode 2 / rev-3 | qvitrn-rev-3.compact | persistentHash `qvitrn-rev-key3` | [docs/testing/04-mode-2.md](testing/04-mode-2.md) | Optional second spend mode at `7e676d25…`. Same shape as Mode 1, but a Mode 1 keccak commitment does not open it. One-key committee. Not redeployed. |
| Grade 2 | qvitrn-grade2.compact | `qvitrn-g2-*`, two officers, supply cap | [docs/testing/06-grade-2.md](testing/06-grade-2.md) | `8d15ef41…` is an immutable lock (empty committee). Rotation tx `00d86bed…`. Still one proof, not dual control. Not institutional-ready. |
| Grade 1 | none yet | none | [docs/testing/05-grade-1.md](testing/05-grade-1.md) | Not a token standard yet. No contract, no deployment, no evidence. |
| hybrid-4 | qvitrn-hybrid-4.compact | keccak of caller-supplied key bytes | [docs/testing/07-hybrid-4.md](testing/07-hybrid-4.md) | Key-bytes draft, superseded. `npm run hybrid4:deploy-gate` exits 2 permanently. Never deployed. |
| hybrid-4s | qvitrn-hybrid-4s.compact | account id from secret0 | [docs/testing/08-hybrid-4s.md](testing/08-hybrid-4s.md) | Legacy. `ca9d320d…` and `36b1f29b…`. Both still have a one-key committee. Not the current profile. |
| hybrid-5 | qvitrn-hybrid-5.compact | same account id as hybrid-4s, scheme word on the intent | [docs/testing/09-hybrid-5.md](testing/09-hybrid-5.md) | Deployed at `8b6b569d…`. Immutable lock. `nft-move`, `sft-move`, and `data-move` do not reject the same account. A self `sft-move` can increase the lot. Cursor stores the next key, not the intent. Clients refuse that call. The circuit was not edited, because the committee is empty. |
| hybrid-6 | qvitrn-hybrid-6.compact | account id unchanged; key, register, and intent domains are the hybrid-6 strings | `contracts/qvitrn-hybrid-6.compact` and evidence/maintenance.json | Active. Preview `58cd0ce8…`. Immutable lock before any issue (run 48310650017). Same-account refusal on every move. Cursor stores the intent hash. `data-set` is minter-only. No register and no spend yet. |
| token-1 | qvitrn-token-1.compact | versioned, namespaced | `npm run compile:token1` and `npm run test:circuits` | Compiles. Vectors refuse a missing, unknown, or downgraded profile. Not deployed. `npm test` does not run these circuit files. |
| Local asset models | qvitrn-fungible-1, nft, nft-auth, sft-et, governance | local simulations | `npm run test:circuits` | Local vectors only. Not chain evidence for every profile. Needs Compact 0.37.0. Not part of `npm test`. |

Rules:

- Do not rewrite the Mode 1 compatibility baseline to "add features". Add a profile.
- Maintenance settings are an immutable lock (empty committee) or a governed lock (at least 3 keys, threshold 2 or more). A 2-of-2 committee is neither. A one-key committee is the only authority Midnight installs today: a spend warns and continues. See [docs/MAINTENANCE.md](MAINTENANCE.md).
- `npm run check-evidence` rejects an evidence contract with no committee length, threshold, counter, and verifier-key SHA-256 in [evidence/maintenance.json](../evidence/maintenance.json).
- Do not relabel Preview evidence as Preprod, and do not relabel one profile's transactions as another's.
- Preprod, production operations, institutional pilot, and mainnet are not READY. See [docs/release/READINESS.md](release/READINESS.md).
- No mainnet without accepted-protocol status and explicit deployment authorization.
