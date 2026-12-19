# Recovery check

One command a reviewer runs. No seed. No contract edit.

```
node packages/recovery-check/check.mjs \
  --case packages/recovery-check/cases/keel-preprod.json \
  --mithril evidence/mithril-light-preprod.json \
  --midnight evidence/zk-bridge-preview.json
```

It recomputes `midnightBound` and the journal from the vault file. It accepts the result only when the Mithril evidence file names the published release-preprod genesis, the release-preprod aggregator, `verified: true`, and a depth of at least `k` (2160). The Midnight attest must store the same bound, block hash, and journal.

A second vault is a new case file: firewall, Keel digest, block hash, recovery transaction. The checker does not contain those bytes. The Mithril evidence for that case comes from `coprocessor/mithril-light --case <file>`. This package does not fetch or verify a Mithril certificate by itself. A hand-written `"verified": true` still has to match the recomputed journal and the pinned genesis; it does not become a certificate check.

Refused on purpose: mainnet, a lower `k`, a different genesis key, a journal that was typed in rather than recomputed.

Not included, because the inputs do not contain them: a Praos VRF check, a KES check, header CBOR, a Compact check of the Mithril certificate, a bridge spend, an ML-DSA or SLH-DSA check.

What a third party can adopt, today, is this command on their own public digest. What they cannot buy here is a post-quantum Mithril or a Compact lattice verify. Those wait on Cardano and Midnight.
