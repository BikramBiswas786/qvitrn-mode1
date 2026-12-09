# Run log

9 December 2026. Phase tasks A–H are on `agent/39-phase`. This file is the waiting list. It is not a new chain result.

## Done in this tree

- Hybrid-5 register, issue, transfer, nft, sft, data, and a seed-only recovery transfer are in evidence/runs.json. `check-evidence` target: found 106, missing 0.
- Grade 2s `949d4b7a…` is deployed, one Schnorr key, four verifier-key SHA-256 values. No register or mint. Do not deploy another copy. The deploy maintenance key was not saved.
- Throwaway `26a3cf6d…` read back a 3-key threshold-2 committee, refused one key, and a two-key update left an empty committee.
- Negative cases are in evidence/negative.json. Local asserts are L3. The expired-TTL replay is a node rejection, not a new inclusion.
- `npm test` on this integration: 26 pass, then 63 pass.

## Waiting on the owner

1. Set `QVITRN_WALLET_SEED`, `QVITRN_TESTER_JSON`, and `QVITRN_PASSPHRASE` on qvitrn-mode1 Actions. Use a fresh disposable Preview wallet. Do not paste a seed into chat or an issue.
2. Paste the MIP #462 comment. The integration gets a 403 there.
3. Post in the GitHub channel, then the Midnight forum, then the Cardano forum.
4. Read reviewer replies on Friday, 12 December 2026, and say which points are confirmed.
5. Load a signing key if new commits should be signed.

## Still not done

Independent audit. Preprod. Institutional pilot. Mainnet. Replacing the committees on Mode 1, Mode 2, either hybrid-4s contract, or Grade 2s. A Grade 2s register, propose, or confirm. A second measurement machine.
