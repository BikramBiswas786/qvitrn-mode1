# Status note (draft, not posted)

`npm test` is 92 pass (29, then 63). `npm run test:circuits` is separate and needs Compact 0.37.0. `npm run check-evidence` prints found 111, missing 0, other-contract 0, unlisted 0, then `negative.json ok`. Before register and issue the line was found 109. Before the hybrid-6 deploy and lock the line was found 107. Tag `preview-phase-2026-12-09` printed found 106.

hybrid-5 `8b6b569d…` is the current profile. hybrid-4s is legacy. Grade 2s `949d4b7a…` is deployed, one key, not usable for governance. Grade 2 `8d15ef41…` is one proof, not dual control.

One hybrid-5 recovery on a GitHub-hosted ubuntu-latest runner: wall 19m53s, peak RSS 3,541,096 kB, process swaps 0, host swap already in use. That is not a minimum.

The Cardano preparedness document described on 3 December 2026 is a draft roadmap, not a published roadmap. The document file was not retrieved. This note does not add a workshop date, and it does not state a date for Midnight, Nightstream, or Cardano.

Not posted. Not an endorsement. Preview only. No audit, no Preprod transaction, no pilot, no mainnet.

## 11 December 2026, not posted

hybrid-7 rehearsal on Midnight Preview passed at L4. Contract `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`, deploy `00622761937470d35f94078327d0fab008626092020e73b14f66fd69597cbee925`, block 484487. Run: https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270

On Midnight Preview we replaced all verifier keys on a live governed contract through its maintenance authority. The address, state and balances stayed the same, and it rolled back cleanly. This is the mechanism Midnight describes for upgrades. A real proof-system change and a post-quantum verifier are still ahead.

The ownership check is still Keccak-256 plus Ed25519. It is not post-quantum end to end. hybrid-6 is unchanged. Not an audit, not Preprod, not a pilot, not mainnet.
