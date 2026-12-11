# Forum draft, not posted

The owner posts this in the Midnight forum and the Cardano forum. Do not add a seed. Do not state a date for Midnight, Nightstream, or Cardano.

Q-VITRN is a public token and asset profile for Midnight Preview. The ownership check is a Keccak-256 hash lock plus an Ed25519 signature in one Compact circuit. That is not post-quantum end to end.

On Preview we replaced all verifier keys on a live governed contract through its maintenance authority. The address, state and balances stayed the same, and it rolled back cleanly. This is the mechanism Midnight describes for upgrades. A real proof-system change and a post-quantum verifier are still ahead.

Evidence: https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270
Source: https://github.com/BikramBiswas786/qvitrn-mode1

hybrid-6 stays locked. The five contracts whose deploy keys were not saved are not being re-keyed.
