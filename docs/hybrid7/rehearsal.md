# hybrid-7 rehearsal

The rehearsal is the evidence that a live Preview contract kept its address, state, account ids, and commitments when its verifier keys were replaced by a 2-of-3 committee.

It has been run. [evidence/rehearsal.json](../../evidence/rehearsal.json) has `"status": "pass"` at L4. The preserved copy is [evidence/rehearsal-run15.json](../../evidence/rehearsal-run15.json). The run is [48614647270](https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270), contract `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`, deploy `00622761937470d35f94078327d0fab008626092020e73b14f66fd69597cbee925`, block 484487.

One outside reviewer has not reproduced it. Do not describe the result as more than this run.

## Pass

Every step below holds, no secret appears in a log or artifact, and the record's status is `pass` with a transaction reference on each chain step.

1. Deploy contract A with three committee keys, threshold two. Run register, issue, transfer, NFT, SFT, and data. Record the address, the application-state hash, the account ids, the commitments, and every verifier-key hash.
2. Compile the same source to a second build whose verifier keys differ and whose layout and call interface do not.
3. One committee key is not enough. Record the node's refusal. Run 15 recorded custom error 136 and no included transaction.
4. Two committee keys replace every verifier key. Record the transaction.
5. The address, application-state hash, account ids, and commitments are unchanged. The old artifacts fail in the client (`proveTx`, `ZKArtifactNotFoundError`). That failure is not a node response. The new artifacts spend, transfer, and recover from the seed.
6. Insert the old keys again. The old artifacts work. State written after step 4 is still there.
7. Replace the committee with a new three-key committee. The counter increments.
8. On a second contract with an empty committee, the same replacement cannot happen. Run 15 recorded custom error 134.
9. The client selects artifacts from the registry for steps 4 and 6 with no extra user choice.

## Fail

Record the step and the reason. Do not mark the record pass. Do not change the pass rule to fit a partial run.

## This environment

`node scripts/hybrid7/rehearsal.mjs` does not send a transaction. If `evidence/rehearsal.json` already says `pass`, it prints that and exits 0. Otherwise it writes `blocked` and exits 2.

Committee length, threshold, counter, and on-chain verifier-key SHA-256 were not printed after every step of run 15. The record says so. Do not fill those fields in from memory.
