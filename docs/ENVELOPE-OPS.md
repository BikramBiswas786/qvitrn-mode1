# Envelope operations

Local decision after Step 4. Not a deployment. Not Preview evidence.

Token-1 is the fungible profile only. NFT, SFT, and ET stay in their own contracts. None of these operations move into `qvitrn-token-1`.

| Operation | Contract | Family word |
|---|---|---|
| Register a holder, issue, transfer, burn, migration flag | `qvitrn-token-1` | `fungible` on issue, transfer, and burn |
| Create a collection, mint, freeze, transfer a token | `qvitrn-nft-1` | `nft` |
| Mint a lot, transfer a lot, close a lot | `qvitrn-sft-et-1` | `sft` |
| Register a type, write a record, retire a record | `qvitrn-sft-et-1` | `et`. Collection must be empty |
| Move an ET record | refused in `qvitrn-sft-et-1` | not a transition |
| Governance, migration receipt, verifier replacement | no circuit in this package | public names only |

`qvitrn-fungible-1` remains a separate local model. It is not the fungible envelope. Hybrid-7 was not edited. Its Preview evidence is not evidence for this table.

## Receipt version 1

`receiptOf` is the same pure circuit in token-1, nft-1, and sft-et-1. The label is `qvitrn-receipt-v1`. It is not an asset-key domain and it does not replace domain map version 1.

The hash is keccak256 of these 32-byte fields, in order:

1. `qvitrn-receipt-v1`
2. protocol `qvitrn`
3. profile id
4. version word
5. chain word
6. contract id
7. issuer
8. family word
9. asset
10. collection, empty for fungible and for ET
11. object
12. schema word
13. owner
14. previous state
15. nonce word
16. verifier word

A change of family, profile, or contract changes the receipt. An NFT token key is not an ET record key, and neither key is this receipt.

NFT, SFT, and ET state changes now refuse a wrong protocol, version, chain word, contract id, verifier word, family word, or issuer. The chain word checked by token-1, nft-1, and sft-et-1 is the literal `preprod`. The verifier word is still `ed25519`. Registering an account does not take this envelope. Indexed Preprod calls are in `evidence/preprod-suite.json` (run 49734027026). That run is not a lattice check.

## Step 5 local record

A copied authorization does not replay onto another profile or another family. A fungible call does not open an NFT, a lot, or an ET record. An NFT issuer does not open a token-1 balance. Spending a nonce on one profile does not spend the cursor on another. A rejected call leaves that profile's nonce, cursor, balance, owner, lot, and record unchanged.

ET lifecycle remains `unregistered → active → retired`. Retention remains `no-deletion`. Retirement is not deletion. `moveRecord` is still refused.

`qvitrn-asset-governance`, `qvitrn-asset-migration`, and `qvitrn-asset-verifier` have no circuit in this package. Domain map version 1 is unchanged.

The local record is [docs/step5-envelope-manifest.json](step5-envelope-manifest.json). It is not Preview evidence. Nothing in this step was deployed.

## Step 6 reference client

`scripts/refclient/receipt.mjs` hashes `qvitrn-receipt-v1` without calling a circuit. Serialization is 16 blocks of 32 bytes, concatenated, then Keccak-256. There is no length prefix.

Block 0 is the label. The next fifteen are, in order: protocol, profile, version, chain, contract, issuer, family, asset, collection, object, schema, holder, state, nonce, verifier. Version, schema, and nonce are Keccak-256 of the unsigned integer as 8 little-endian bytes. Text is zero-padded to 32 bytes. Collection is empty for fungible and for ET.

Changing any block changes the hash. A receipt for one family is not a receipt for another family. A receipt for one profile is not a receipt for another profile. The client refuses a wrong protocol, profile, version, chain, contract, verifier, family, or issuer, a stale state, and a replayed nonce. It does not move a balance.

The circuit binds the protocol word `qvitrn` inside the hash. Token-1 does not take a protocol argument. NFT and SFT do. Fixtures are [scripts/refclient/fixtures.json](../scripts/refclient/fixtures.json). The local record is [docs/step6-receipt-manifest.json](step6-receipt-manifest.json). Nothing in this step was deployed.


