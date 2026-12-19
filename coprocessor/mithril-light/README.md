# Mithril light client

Verifies that the Keel Preprod recovery is inside a Mithril-certified Cardano block whose certified tip is at least `k = 2160` blocks later.

```
cargo run --release --manifest-path coprocessor/mithril-light/Cargo.toml -- evidence/mithril-light-preprod.json
```

Run it from the repository root. It reads the release-preprod aggregator. It does not use a wallet seed. It does not edit a deployed contract.

The certificate hash changes when Mithril signs a newer tip. The recovery block and the journal do not.
