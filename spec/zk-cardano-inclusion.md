# Trustless Cardano inclusion, as a coprocessor spec

This is a specification. It is not a generated SP1 or RISC Zero proof. Compact has no `blake2b`, so a Compact circuit cannot check an Ouroboros header. The guest below is the off-chain program a zkVM would run.

## What the guest checks

1. The caller supplies the Cardano transaction body bytes and the claimed BLAKE2b-256 hash.
2. The guest hashes those bytes with BLAKE2b-256 and refuses a mismatch.
3. The caller supplies the 28-byte firewall hash and the 32-byte Keel digest.
4. The guest writes `keccak256(pad32(firewall) || keelDigest)` to the public journal. That is `midnightBound`.

## What it does not check

- It does not check a Cardano header chain.
- It does not replace the Koios indexer-attested label on the live receipt until a proof is generated and verified.
- It does not spend Mode 1 `f125cd8d…`.

## Live values the journal must be able to name

| Field | Value |
|---|---|
| Recover | `02b499a70d0cf236868052aab0477d49c4038c2f920fe10a698b7b94c64b4919` |
| Firewall | `6a952eb45a1c2ed0fccabaf78b1cd9fbbf77f6c07c3cd2101eb3e201` |
| keelDigest | `faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f` |
| midnightBound | `08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4` |

## Deploy gate

Do not call the Koios walk above a trustless light client. The Cardano check on that fixture stays `indexer-attested`.

## Mithril light client

`coprocessor/mithril-light` is the light client. It verifies a Mithril v2 Merkle proof that Preprod block `56414fd3…` and recovery `02b499a7…` are in the signed set, then verifies the certificate chain to the published release-preprod genesis key. The recorded run has certified tip 5548650 and depth 12655, which is at least `k = 2160`. The journal is still `keccak256(midnightBound || blockHash)` = `f503313e…`. Evidence: [evidence/mithril-light-preprod.json](../evidence/mithril-light-preprod.json).

That program does not parse header CBOR and does not verify a Praos VRF or a KES signature. Compact does not verify the Mithril certificate. It does not spend Keel and it does not edit Mode 1.
