# hybrid-5

Deployed profile: `qvitrn-hybrid-5`. Contract: [contracts/qvitrn-hybrid-5.compact](../../contracts/qvitrn-hybrid-5.compact). Midnight Preview `8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e`. Immutable lock. Not the normative circuit. [contracts/qvitrn-hybrid-6.compact](../../contracts/qvitrn-hybrid-6.compact) is deployed at `58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df` and locked empty (run 48310650017). It adds the same-account checks and stores the intent in `cursor`. No hybrid-6 spend has been sent. hybrid-4s is legacy.

L4 actions, all in evidence/runs.json:

| Action | Run |
|---|---|
| register, issue 25, register-holder, transfer | 48142905520 |
| nft-mint | 48179492391 |
| nft-move, sft-mint, sft-move, data-set, data-move | 48184308524 |
| seed-only recovery transfer | 48184308524 |
| second recovery, Ubuntu 22.04 | 48249070197 |

`accountOf` uses the hybrid-4s domains, so the same secret is the same account id. The intent carries a scheme word. Key and register domains are the hybrid-5 strings. The circuit still checks Ed25519. Compact has no lattice verify builtin, so this file does not pretend to check one.

```bash
npm run compile:hybrid5
npm run test:circuits
```

`test:circuits` includes the account-id match and the hybrid-4s refusal tests. It needs Compact 0.37.0. Nothing in this guide sends a transaction. The deploy, the maintenance update, register, issue, transfer, nft-mint, nft-move, sft-mint, sft-move, data-set, data-move, and both seed-only recovery transfers are in [EVIDENCE.md](../../EVIDENCE.md) and evidence/runs.json. Each of those calls is the `spend` circuit except `register`. Recheck them with `npm run check-evidence` (`found 111, missing 0, other-contract 0, unlisted 0`). Before register and issue the line was found 109. Before the hybrid-6 deploy and lock the line was found 107. Tag `preview-phase-2026-12-09` printed found 106. Local refusals are in evidence/negative.json. They are L3, not chain results, except the expired-TTL replay, which is a node rejection of an old identifier.
