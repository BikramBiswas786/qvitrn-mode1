# MIP 462 — one contract to build

The standard is `contracts/qvitrn-standard.compact`. A new project compiles that file. It does not compile Hybrid-7 and hybrid-9 and try to use both.

## Why this contract

Hybrid-7 is the only profile that already had rotation, the envelope (balance, NFT, lot, record), holder exit, and a proved verifier replace and rollback, on one address (`96da9258…`, also Preprod `4118b4ae…`). hybrid-9's unique piece was the deploy gate that refuses an empty or one-key committee before any coin. Those two pieces are now one source, on one domain (`qvitrn-standard-key`). A key7 secret does not spend here. A key9 secret does not spend here.

`contracts/qvitrn-standard-b.compact` is the other checker for a later swap. It is not a second token.

The older profiles stay in the repository as records for the jobs they already did. They are not deleted. They are not what a new builder starts from.

## What a builder gets

- Keccak-256 account id. Shor does not invert it.
- Every accepted spend rotates the commitment and checks Ed25519.
- Fungible, NFT, lot, and data record in one contract.
- Holder exit. A fungible exit zeroes the balance and writes a receipt.
- A 2-of-3 that must be seated before the first coin. `scripts/standard-deploy-gate.mjs` exits 2 otherwise.
- A later lattice verifier is a key insert by that 2-of-3. Holders, balances, and the address stay. The insert is a maintenance update. It is not in this circuit today.

## What a builder does not get

- An end-to-end post-quantum spend. Compact 0.37.0 proves an elliptic-curve zk-SNARK and checks Ed25519. Committee seats are Schnorr until Compact has a post-quantum maintenance signature.
- The proved swap from `96da9258…` moved onto a new address. A new address has a proved swap only after its own replace and rollback are indexed. Until then, `96da9258…` remains that record.
- A phone prover. The spend prover key does not fit on a phone.

## Onboarding

[docs/STANDARD-ONBOARDING.md](docs/STANDARD-ONBOARDING.md)

```bash
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git && cd qvitrn-mode1
npm install && npm test
node --experimental-strip-types --test scripts/standard-source.test.mjs
npm run compile:standard
npm run standard:deploy-gate
```

Exit code 2 with no committee file is the pass. A file `{ "length": 3, "threshold": 2 }` exits 0. Deploy a new address. Seat the three seats before `register`.

Not an audit. Not mainnet. Not an accepted MIP until the editors say so.
