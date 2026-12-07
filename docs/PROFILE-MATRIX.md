# Q-VITRN Profile Matrix

Q-VITRN is one standard with more than one profile. A new profile is how the standard moves forward. An older deployed profile is a compatibility baseline: its source and its published Preview evidence stay unchanged so a reviewer can still reproduce them. That is not a stop on the standard, and it is not a claim that Mode 1 is the only profile people will use.

"Compatibility baseline" means:

- Do not silently edit `contracts/qvitrn-hybrid-3.compact` after `f125cd8d…` was indexed. A changed circuit would no longer match the published verifier keys and the published transactions.
- Ship the next behavior as a new profile id (`qvitrn-rev-3`, `qvitrn-token-1`, `qvitrn-hybrid-4`, `qvitrn-hybrid-4s`, Grade 2, and later profiles), with its own contract, tests, and evidence.
- Millions of users, if they come, use the profile that is actually specified, deployed, and evidenced at that time. They do not inherit READY from a different profile.

| Profile | Contract | Hash / domain | Where a reviewer starts | What is actually true |
|---------|----------|---------------|-------------------------|------------------------|
| Mode 1 / hybrid-3 | qvitrn-hybrid-3.compact | keccak256 `qvitrn-hybrid-key3` | [SETUP.md](../SETUP.md) in this repo | Deployed on Preview at `f125cd8d…`. Evidence is in EVIDENCE.md. Source is the compatibility baseline. |
| Mode 2 / rev-3 | qvitrn-rev-3.compact | persistentHash `qvitrn-rev-key3` | [qvitrn-mode2 SETUP](https://github.com/BikramBiswas786/qvitrn-mode2/blob/main/SETUP.md) | Deployed on Preview at `7e676d25…`. Compiles here with `npm run compile:mode2`. |
| Grade 2 | qvitrn-grade2.compact | `qvitrn-g2-*`, two officers, supply cap | [qvitrn-grade2 SETUP](https://github.com/BikramBiswas786/qvitrn-grade2/blob/main/SETUP.md) | Deployed on Preview at `8d15ef41…`. Compiles here with `npm run compile:grade2`. |
| Grade 1 | none yet | none | [qvitrn-grade1 SETUP](https://github.com/BikramBiswas786/qvitrn-grade1/blob/main/SETUP.md) | Not a token standard yet. No contract, no deployment, no evidence. |
| hybrid-4 | qvitrn-hybrid-4.compact | keccak `qvitrn-hybrid-key4` (proposed) | [qvitrn-hybrid SETUP](https://github.com/BikramBiswas786/qvitrn-hybrid/blob/main/SETUP.md) and `npm run compile:hybrid4` | Compiles. Not deployed. The file's own header says it is not a deployed profile. |
| hybrid-4s | qvitrn-hybrid-4s.compact | account seed from secret0 | [qvitrn-hybrid SETUP](https://github.com/BikramBiswas786/qvitrn-hybrid/blob/main/SETUP.md) and `npm run compile:hybrid4s` | Compiles. Original `ca9d320d…`: register, issue, then continue (register-holder, transfer 1, nft-mint). Second contract `36b1f29b…`: deploy, register, issue 25, transfer 1, nft-mint. Authority not replaced. hybrid-4 is still not this profile. |
| token-1 | qvitrn-token-1.compact | versioned, namespaced | `npm run compile:token1` and `npm test` | Compiles. Vectors refuse a missing, unknown, or downgraded profile. Not deployed. |
| Local asset models | qvitrn-fungible-1, nft, nft-auth, sft-et, governance | local simulations | `npm test` | Local vectors only. Not chain evidence for every profile. |

Rules:

- Do not rewrite the Mode 1 compatibility baseline to "add features". Add a profile.
- Do not relabel Preview evidence as Preprod, and do not relabel one profile's transactions as another's.
- Preprod, production operations, institutional pilot, and mainnet are not READY. See [docs/release/READINESS.md](release/READINESS.md).
- No mainnet without accepted-protocol status and explicit deployment authorization.
