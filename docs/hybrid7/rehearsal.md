# hybrid-7 rehearsal

The rehearsal is the only evidence that a live Preview contract kept its address, state, account ids, and commitments when its verifier keys were replaced by a 2-of-3 committee.

It has not been run. [evidence/rehearsal.json](../../evidence/rehearsal.json) has `"status": "blocked"`.

## Pass

Every step below holds, no secret appears in a log or artifact, and the record's status is `pass` with a transaction reference on each chain step.

1. Deploy contract A with three committee keys, threshold two. Run register, issue, transfer, NFT, SFT, and data. Record the address, the application-state hash, the account ids, the commitments, and every verifier-key hash.
2. Compile the same source to a second build whose verifier keys differ and whose layout and call interface do not.
3. One committee key is not enough. Record the node's refusal.
4. Two committee keys replace every verifier key. Record the transaction.
5. The address, application-state hash, account ids, and commitments are unchanged. The old artifacts fail the verifier-key check. The new artifacts spend, transfer, and recover from the seed.
6. Insert the old keys again. The old artifacts work. State written after step 4 is still there.
7. Replace the committee with a new three-key committee. The counter increments.
8. On a second contract with an empty committee, the same replacement cannot happen.
9. The client selects artifacts from the registry for steps 4 and 6 with no extra user choice.

## Fail

Record the step and the reason. Do not mark the record pass. Do not change the pass rule to fit a partial run.

## This environment

`node scripts/hybrid7/rehearsal.mjs` writes `blocked` and exits 2. It does not send a transaction. Owner inputs it does not have: three committee keys held off the repository, a Preview wallet with DUST, and authorization to publish.
