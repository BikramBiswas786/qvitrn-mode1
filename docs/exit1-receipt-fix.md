# exit-1 receipt-id keying (23 December 2026)

## What changed in source

`admitted` was keyed on the account. One account could admit only one receipt, even for a second asset.
The source now keys `admitted` on the receipt id (`admitId`, domain `qvitrn-hybrid-exit7`).

- Two assets on one account are two receipt ids.
- The same receipt cannot be replayed (`!admitted.member(receipt)`).
- `admit` still does not write `balances` and does not rotate the key.
- `issue` still does not read `admitted`. Under-issue, over-issue, and a second issue are minter trust, not a circuit check.

## What did not change on chain

Indexed Preview `3f2287d297fd78526404362eefdc186b7805797a5b55f13b9e67e80b38f7afbd` (block 610915) was deployed from the account-keyed source. This file is not that bytecode. A new deploy is required before a second receipt is accepted there.

`compact compile --skip-zk` succeeded on the patched source. `scripts/exit-1-source.test.mjs` locks the keying and the two-id formula. There is no proof transcript: nothing is listening on `127.0.0.1:6300`.

## What this is not

exit-1 is hash-lock, not hybrid. It does not call `ed25519Verify`. The Compact proof is still an elliptic-curve zk-SNARK. Not ML-DSA. Not a bridge. Not mainnet.
