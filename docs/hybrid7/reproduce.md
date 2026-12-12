# Reproduce the hybrid-7 rehearsal

Preview only. Use your own fee wallet. Do not put a seed in the repository, a log, or an issue.

## What a pass is

The same nine steps as [rehearsal.md](rehearsal.md). The record status is `pass` only when each chain step has a public transaction reference, one committee key is refused, two keys replace every verifier key, the application state hash does not change, the old artifacts fail in the client, the new artifacts spend, rollback restores the old artifacts, the committee counter increments, and an empty committee refuses a later replacement.

The Actions conclusion must also be `success`. A cancelled job is not a pass.

One completed pass is not an outside review. Do not use a stronger word for this result until a reviewer has reproduced it.

## Run it

1. Clone `BikramBiswas786/qvitrn-mode1` at `agent/61-hybrid7` (`3955305953412e5b8fcef1287aa913245d9aee8f`), or this fork at `agent/71-evidence` once the owner has merged it.
2. Put a Preview fee-wallet file at `~/.qvitrn/wallet.json` with `network` set to `preview` and a 64-hex or 128-hex `seed`. That file stays outside the clone.
3. Install Compact 0.37.0 and run `sh scripts/hybrid7/compile-keys.sh` for `contracts/qvitrn-hybrid-7.compact` and `contracts/qvitrn-hybrid-7b.compact`.
4. Start proof server `midnightntwrk/proof-server:9.0.2` on `127.0.0.1:6300`.
5. From the private runner repository, apply `patch-rehearsal.py` in the mode1 directory. It retries indexer 503s and decodes ledger-v9 contract state. It does not change the pass rule. The patch file is not in the public canonical tree.
6. Run `node scripts/hybrid7/run-rehearsal.mjs`.
7. Read `evidence/rehearsal.json`. Status `pass`, `blocked`, or `fail` is the result. A tooling failure is `blocked`. A failed check is `fail`. Allow at most two retries, and fix tooling only.

The completed private CI pass is [run 48614647270](https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270), conclusion `success`.

[Run 48655237855](https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48655237855) is run 16. Its conclusion is `cancelled`, not `success`. It is not a second pass. An uploaded JSON from that job is not a completed reproduction.

## Client follow on a later network

`followVerifier(registry, verifierKeySha256, network)` in [src/mode1/artifact-registry.ts](../../src/mode1/artifact-registry.ts) is the production follow. `network` is `preview`, `preprod`, or `mainnet`. The client uses only rows published for that network, then selects the row whose verifier-key hash matches. A later network is the same call with another network id. It does not ask the holder to pick artifacts. `pickArtifacts` remains the unscoped check used by the Preview rehearsal.

## Known labels from run 15

Step 3 node code 136. Step 8 node code 134. Step 5 old artifacts failed in the client (`ZKArtifactNotFoundError`), not at the node. Committee length, threshold, counter, and on-chain verifier SHA-256 were not printed after every step.
