# hybrid-7 post (draft, not posted)

The owner posts this. Do not add a seed.

On Midnight Preview we replaced all verifier keys on a live governed contract through its maintenance authority. The address, state and balances stayed the same, and it rolled back cleanly. This is the mechanism Midnight describes for upgrades. A real proof-system change and a post-quantum verifier are still ahead.

Contract `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`. Deploy `00622761937470d35f94078327d0fab008626092020e73b14f66fd69597cbee925`, block 484487.

https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270

Q-VITRN still checks a Keccak-256 preimage and an Ed25519 signature. A spend is not post-quantum end to end. Preview only. Not an audit.
