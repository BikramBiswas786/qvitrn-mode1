# Paste this on MIP pull request 462

This account cannot comment on that pull request. The owner pastes the text below. Do not add a seed.

---

hybrid-7 rehearsal on Midnight Preview passed at L4.

Contract `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`.
Deploy `00622761937470d35f94078327d0fab008626092020e73b14f66fd69597cbee925`, block 484487.
Run: https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270

A 2-of-3 committee replaced the verifier keys. The application-state hash did not change. One key was refused by the node (custom error 136). Rollback restored the previous keys. An empty committee refused a later replacement (custom error 134). The old-artifact failure after replacement was a client-side check, not a node response.

This is not a proof-system change and not a post-quantum verifier. Compact still checks Keccak-256 and Ed25519. The spend is not post-quantum end to end. hybrid-6 is unchanged.

Friday, 12 December 2026, is when reviewer replies are read. No reply is confirmed from this draft.
