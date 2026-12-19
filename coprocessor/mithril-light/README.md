# Mithril light client

Verifies that the Keel Preprod recovery is inside a Mithril-certified Cardano block whose certified tip is at least `k = 2160` blocks later.

```
cargo run --release --manifest-path coprocessor/mithril-light/Cargo.toml -- evidence/mithril-light-preprod.json
cargo run --release --manifest-path coprocessor/mithril-light/Cargo.toml -- --case packages/recovery-check/cases/keel-preprod.json --out evidence/mithril-light-preprod.json
```

The first form checks the published Keel recovery. The second form checks the vault in the case file. Both refuse a network other than preprod and a `k` under 2160. Neither form takes a seed.

Run it from the repository root. It reads the release-preprod aggregator. It does not use a wallet seed. It does not edit a deployed contract.

The certificate hash changes when Mithril signs a newer tip. The recovery block and the journal do not. A later read may put the block proof and the transaction proof on different certificates. Each chain still has to verify to the same genesis key, and the shallower tip still has to be at least `k` blocks after the recovery. The historical file [evidence/mithril-light-preprod.json](../../evidence/mithril-light-preprod.json) is the run where both proofs shared one certificate.
