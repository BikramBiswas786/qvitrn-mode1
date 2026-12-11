# GitHub channel draft, not posted

The owner posts this. Do not add a seed.

hybrid-7 on Midnight Preview: a 2-of-3 maintenance authority replaced every verifier key on a live contract. The address stayed the same, the application-state hash did not change, and the old keys were restored. One key was refused (node custom error 136). An empty committee was refused (node custom error 134).

Run: https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270

This is the maintenance path Midnight describes for a later proof-system change. That change, and a post-quantum verifier, are still ahead. The circuit is Keccak-256 plus Ed25519. Not post-quantum end to end. Not an audit.
