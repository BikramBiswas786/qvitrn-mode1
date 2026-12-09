# hybrid-5

Profile: `qvitrn-hybrid-5`. Contract: [contracts/qvitrn-hybrid-5.compact](../../contracts/qvitrn-hybrid-5.compact). Deployed on Midnight Preview at `8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e`. Immutable lock. Register, issue, and transfer are recorded in evidence/runs.json run 48142905520.

`accountOf` uses the hybrid-4s domains, so the same secret is the same account id. The intent carries a scheme word. Key and register domains are the hybrid-5 strings. The circuit still checks Ed25519. Compact has no lattice verify builtin, so this file does not pretend to check one.

```bash
npm run compile:hybrid5
npm run test:circuits
```

`test:circuits` includes the account-id match and the hybrid-4s refusal tests. It needs Compact 0.37.0. Nothing in this guide sends a transaction. The deploy and the maintenance update are already in [EVIDENCE.md](../../EVIDENCE.md). Register, issue, and transfer are recorded in evidence/runs.json run 48142905520. Recheck them with `npm run check-evidence` (`found 98, missing 0, other-contract 0, unlisted 0` on commit `1efe0e4`).
