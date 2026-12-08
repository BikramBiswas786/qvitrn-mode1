# Q-VITRN: test guides for every model

Preview only. Unaudited. No value. Start here, then open the guide for the model you want to test.

Repo: https://github.com/BikramBiswas786/qvitrn-mode1
Audit page: https://app.notion.com/p/42fa7a14f4738100a0b5f1db24b3011c

## Which model is which

| Guide | Model | Contract (short id) | What it is | Evidence status |
|---|---|---|---|---|
| 01-hybrid-1.md | hybrid-1 | 7ee02b4c... | Early Preview test. Locked. | Not in the evidence index |
| 02-hybrid-2.md | hybrid-2 | 926856bd... | Full asset set, older commitment formula | In the evidence index (legacy) |
| 03-hybrid-3-mode-1.md | hybrid-3 = Mode 1 | f125cd8d... | Baseline, one-key maintenance committee | In the evidence index |
| 04-mode-2.md | Mode 2 | 7e676d25... | Optional second spend mode | In the evidence index |
| 05-grade-1.md | Grade 1 | none | Reserved name. Not specified. | Not in the evidence index |
| 06-grade-2.md | Grade 2 | 8d15ef41... | Officer rule plus empty-committee lock | In the evidence index |
| 07-hybrid-4.md | hybrid-4 | none | Key-bytes draft. Refused on purpose. | Never deployed |
| 08-hybrid-4s.md | hybrid-4s (Option S) | ca9d320d..., 36b1f29b... | Current profile. Account id comes from the secret. | In the evidence index, with proved spends |

Names answer different questions. A "hybrid" is the contract code. A "Mode" is how a spend is proven. A "Grade" is who can act. The immutable lock and the governed lock are maintenance settings, not models.

## What you need

- Node 22.6 or newer, npm, git, Python 3.
- To compile: Compact compiler 0.37.0 (language 0.29.0).
- To prove a spend: 16 GB of RAM or more, the Midnight proof server, and a disposable Preview wallet with tokens and DUST for fees. See SETUP.md.
- Never use a wallet that holds real value.

## The five levels (each model guide says which apply)

1. **Offline (about 10 minutes, no wallet):** `npm ci`, `npm test`, `npm run keyof`, `pip install -r checker/requirements.txt`, `python3 checker/check-keyof.py`. Without Compact, the first test process is 22 pass and the second process fails to load seven files that compile on import. That is a missing compiler. With Compact 0.37.0 those files run. keyof matches `c734ab74…` either way.
2. **Read-only Preview (network, no wallet):** `npm run read-preview`, `npm run check-evidence`. Expected: found 92, missing 0, other-contract 0, unlisted 0. The maintenance lines must match [evidence/maintenance.json](../../evidence/maintenance.json).
3. **Compile:** needs Compact compiler 0.37.0. A compile with `--skip-zk` only type-checks. It is not a proof. See [TESTING.md](../../TESTING.md) for the command list.
4. **hybrid-4 refusal:** `npm run hybrid4:deploy-gate` must exit 2. That is the correct result. There is no `scripts/hybrid4-guards.test.mjs`.
5. **Prove and submit on Preview:** needs proving hardware and a funded disposable wallet. Record the public transaction id. The desk page does not prove or submit.

## Reporting

Use this template in a GitHub issue or on MIP PR #462. Public transaction ids only. Never post a seed, secret, preimage or private key.

```text
Tester report
- Model and contract id:
- Level reached (1 to 5):
- Commit tested (git rev-parse HEAD):
- Machine, OS, RAM, swap used:
- Commands run and results:
- Transaction ids (Preview, public only):
- What failed or looked wrong:
- Suggestions:
```

Wallet runs with public transaction ids count as evidence once they are listed in the evidence index.
