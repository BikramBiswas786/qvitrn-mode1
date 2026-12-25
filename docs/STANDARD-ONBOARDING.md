# Build on the Q-VITRN standard

One contract. One domain. This is what a new project compiles.

The older profiles stay as records. Do not mix them. A `qvitrn-hybrid-key7` secret does not open this contract. A `qvitrn-hybrid-key9` secret does not open it either.

## What is in this one contract

Taken from Hybrid-7, because that is the set nobody else had together:

- The account id is Keccak-256 (`qvitrn-account-seed4` / `qvitrn-account4`).
- Every accepted spend opens the current secret, requires a different next secret, and stores the next hash.
- The spend also checks an Ed25519 signature over the intent.
- One contract holds a fungible balance, an NFT, a lot, and a data record.
- `exit` is holder-signed. A fungible exit sets that balance to zero and writes a receipt. An NFT, lot, or record is locked to the `qvitrn-exited` sentinel.

Taken from hybrid-9, because Hybrid-7 did not force it:

- `scripts/standard-deploy-gate.mjs` exits 2 unless the committee file says length at least 3 and threshold at least 2. Seat that committee before the first coin.

`contracts/qvitrn-standard-b.compact` is the other checker for a later verifier swap. It is not a second token. Do not deploy it as a product. Two of three insert it, then can put the original checker back. Hybrid-7 already proved that path on `96da9258…` (replace `00aa4a28…`, rollback `00544789…`, application hash `7b127b61…`). This standard uses the same maintenance update. A swap is not true for a new address until replace and rollback are indexed on that address.

## What this is in a later lattice era

The account name is a hash. A quantum computer that runs Shor does not invert Keccak-256. The proof Compact 0.37.0 checks today is an elliptic-curve zk-SNARK. The spend gate it can check today is Ed25519. The committee seats are Schnorr.

When a lattice verifier exists, the 2-of-3 inserts that verifier key. The address, the account hashes, the balances, the NFTs, the lots, and the records stay. Holders do not re-register. Contracts that were locked empty cannot take that insert. This one can, because the committee is seated before the first coin.

That is the post-quantum property this standard actually has. It is not an end-to-end post-quantum spend, and it is not ML-DSA inside the circuit.

## Build

```bash
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git
cd qvitrn-mode1
npm install
npm test
node --experimental-strip-types --test scripts/standard-source.test.mjs
npm run compile:standard
npm run standard:deploy-gate
```

The last command must exit 2. That is the pass. Then:

```bash
printf '%s\n' '{ "length": 3, "threshold": 2 }' > /tmp/committee.json
npm run standard:deploy-gate -- /tmp/committee.json
```

That must exit 0. Generate three Schnorr seats off-chain. Deploy a new address. Hand the 2-of-3 to the contract before `register`. Then issue, transfer, and, if a holder must leave, `exit`.

Do not send users to `96da9258…`, `a88424f2…`, or any other evidence address. Those already have coins. Your deployment starts empty.

## What a builder does not get

- A phone that can build the spend proof. The prover key is hundreds of megabytes.
- A lattice check inside this circuit. That is a later verifier insert.
- A Hybrid-7 coin or a hybrid-9 coin. The domain is different on purpose.
- An audit, Preprod, or mainnet, until those are recorded separately.
