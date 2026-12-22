# hybrid-9

Preview `9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e`. Deploy block 654042. Committee handed to 2-of-3 at block 654071, before any issue. Not an edit of hybrid-6 `58cd0ce8…`, token-1, nft-1, sft-et-1, or fungible-1.

## What this closes on our side

- token-1, nft-1, sft-et-1, and fungible-1 open a fixed Keccak-256 preimage on spend and do not rotate. hybrid-9 spend opens the current commitment and a different next commitment, checks Ed25519, and stores the next commitment.
- hybrid-6 rotates, but its committee is empty, so that address cannot take a later verifier. hybrid-9 is a new address. The deploy gate refuses an empty committee and a one-key committee. Issue waits on length at least 3 and threshold at least 2.

## What this does not close

- Committee keys are classical. Compact 0.37.0 has no post-quantum maintenance signature. A 2-of-3 lock means one broken key is not enough. It does not make the keys post-quantum.
- No external audit. Testnet evidence is not an audit.
- The Compact proof is an elliptic-curve zk-SNARK. A spend is not post-quantum end to end.
- Not mainnet.

## Deploy

```sh
node scripts/hybrid9-deploy-gate.mjs
# exits 2

node scripts/hybrid9-deploy-gate.mjs committee.json
# committee.json is { "length": 3, "threshold": 2 }
# exits 0 only then
```

Set that committee before any creating operation. Do not lock the address empty.
