# Common asset envelope

Frozen at Step 3. This is a specification. It is not a deployment, and it is not evidence that every existing profile already enforces it.

A later contract may implement this envelope. It must not edit Mode 1, Mode 2, hybrid-6, or the published Hybrid-7 source to do so.

## Fields an authorization binds

Every authorization for a new profile binds these fields. An empty field is refused, not defaulted.

| Field | Meaning |
|---|---|
| protocol_id | `qvitrn` |
| profile_id | the profile that owns the contract, for example `qvitrn-token-1` |
| version | profile version. A lower version is a downgrade and is refused |
| chain_id | the network. Preview is not Preprod |
| contract_id | `kernel.self()`. A commitment from another contract does not open here |
| issuer_id | the issuer commitment. It is not an admin restore key |
| asset_family | one of the families below |
| asset_id | the asset name, namespaced under the profile |
| collection_id | required for NFT and SFT. Empty for fungible and for ET |
| object_id | token id, lot id, or record id, depending on the family |
| schema_version | required for ET. The registered version, not a caller-chosen one |
| owner_or_holder_commitment | the holder or controller commitment |
| state_root | the previous state. A mismatch is stale and is refused |
| nonce_or_cursor | the next unused cursor. Reuse is a replay and is refused |
| active_verifier_profile | the verifier profile that may authorize this transition |

## Domain separators

Each family has a public protocol domain. That name is stable. It is not, by itself, the string a current circuit hashes. Mapping version 1, below, binds each public name to a circuit implementation label, or records that this package has no circuit for it. A hash of a public name does not open a circuit label. Do not rename a circuit label without a new mapping version and regenerated vectors.

| Family | Protocol domain |
|---|---|
| Fungible balance | `qvitrn-asset-fungible` |
| Non-fungible token | `qvitrn-asset-nft` |
| Semi-fungible lot | `qvitrn-asset-sft` |
| ET record | `qvitrn-asset-et` |
| Governance update | `qvitrn-asset-governance` |
| Migration receipt | `qvitrn-asset-migration` |
| Verifier replacement receipt | `qvitrn-asset-verifier` |

The object key is `keccak256` of the domain the contract actually hashes, then the bound fields that belong to that family. A fungible key has no collection and no token id. An NFT key has a collection and a token id. An SFT key is account, collection, and token. An ET key is type id and record id. A verifier receipt key is not an asset key.

## Domain map version 1

Protocol domain identifiers are the public names. Circuit implementation labels are internal. They are mapped here. They are not aliases, and one string is not silently substituted for the other.

| Public protocol domain | Circuit implementation label | Where |
|---|---|---|
| `qvitrn-asset-fungible` | `qvitrn-token-1-bal` | `contracts/qvitrn-token-1.compact` |
| `qvitrn-asset-nft` | `qvitrn-nft-1-token` | `contracts/qvitrn-nft-1.compact` |
| `qvitrn-asset-sft` | `qvitrn-sft-et-1-lot` | `contracts/qvitrn-sft-et-1.compact` |
| `qvitrn-asset-et` | `qvitrn-sft-et-1-rec` | `contracts/qvitrn-sft-et-1.compact` |
| `qvitrn-asset-governance` | none in this package | not a circuit here |
| `qvitrn-asset-migration` | none in this package | not a circuit here |
| `qvitrn-asset-verifier` | none in this package | not a circuit here |

`qvitrn-fungible-1-bal` is the local `qvitrn-fungible-1` model. It is not the circuit label for `qvitrn-asset-fungible`. `qvitrn-sft-et-1-lotid` is the closed-lot identity inside `qvitrn-sft-et-1`. It is not a public protocol domain.

<!-- domain-map-v1 -->
```json
{
  "mapping_version": 1,
  "entries": [
    {"public": "qvitrn-asset-fungible", "circuit": "qvitrn-token-1-bal", "file": "contracts/qvitrn-token-1.compact"},
    {"public": "qvitrn-asset-nft", "circuit": "qvitrn-nft-1-token", "file": "contracts/qvitrn-nft-1.compact"},
    {"public": "qvitrn-asset-sft", "circuit": "qvitrn-sft-et-1-lot", "file": "contracts/qvitrn-sft-et-1.compact"},
    {"public": "qvitrn-asset-et", "circuit": "qvitrn-sft-et-1-rec", "file": "contracts/qvitrn-sft-et-1.compact"},
    {"public": "qvitrn-asset-governance", "circuit": null, "file": null},
    {"public": "qvitrn-asset-migration", "circuit": null, "file": null},
    {"public": "qvitrn-asset-verifier", "circuit": null, "file": null}
  ],
  "not_public": [
    {"circuit": "qvitrn-fungible-1-bal", "file": "contracts/qvitrn-fungible-1.compact"},
    {"circuit": "qvitrn-sft-et-1-lotid", "file": "contracts/qvitrn-sft-et-1.compact"}
  ]
}
```
<!-- /domain-map-v1 -->

## ET

ET means Expressed Terms. That expansion is already the one in `contracts/qvitrn-sft-et-1.compact`. Do not market a second meaning.

- Schema. A type is registered with a schema version before any record of that type exists. A record at a different schema is refused.
- Ownership. The controller who writes the record is the owner. An ET record is not a bearer asset.
- Transfer. Lot transfer does not change a record. Record update does not change a lot quantity. There is no circuit that turns a record into a balance.
- Privacy. The chain stores a metadata commitment. It does not store the terms.
- Retention. The word is `no-deletion`. There is no erasure circuit. Retirement is not deletion.
- Lifecycle. `unregistered → active → retired`. An unregistered type is refused. A registered type may receive a record, which is active (lifecycle 1). `retireRecord` moves that record to retired (lifecycle 2). A later write of a retired record is refused. `moveRecord` is refused. A record write does not change a lot.

## What must be impossible

- A fungible authorization cannot be replayed as an NFT operation. The domains differ.
- An NFT authorization cannot alter an ET record. The domains and the object keys differ.
- Two collections can use the same token number. The collection id is inside the key, so the keys differ.
- A data record cannot silently become a transferable asset. Writing a commitment does not write a balance or a lot.

## What the current code already does

`contracts/qvitrn-sft-et-1.compact` already separates lots and records. `lotKey` uses `qvitrn-sft-et-1-lot` over account, collection, and token. `recordKey` uses `qvitrn-sft-et-1-rec` over type id and record id. Preprod `2956a31a…` run 49734027026 indexed a mint. It is not Preview evidence and not a lattice check.

`contracts/qvitrn-token-1.compact` stores a fungible balance under `balanceKey(account, asset)`. The local test refuses a wrong chain word, family word, issuer, contract id, verifier word, stale state, reused nonce, supply-cap breach, underflow, and a profile downgrade. A burn of one asset leaves the other asset unchanged. Authorizing a higher version sets a flag and does not move a balance. Preprod `b1a55cdb…` run 49734027026 indexed issue and burn. The verifier word is `ed25519`.

`contracts/qvitrn-nft-1.compact` keys a token by collection and token id, stores issuer commitment and schema version 1, and transfers only the named collection. A wrong collection, a bad secret, or a stale state leaves the owner in place. Preprod `eafe1b44…` run 49734027026 indexed createCollection.

`contracts/qvitrn-sft-et-1.compact` keys a lot by account, collection, and token, and a lot id by collection and token. Closing that lot id refuses a later mint or transfer. An ET record is type, schema, record id, controller, and metadata commitment. Lifecycle 1 is active. Lifecycle 2 is retired. `moveRecord` refuses. A retired record cannot be written again. The same metadata commitment cannot be stored twice. Writing or retiring a record does not change a lot quantity. Retention is `no-deletion`: there is no erasure circuit. The indexed call is the mint above, not an ET retirement.

The operation split and the shared receipt are in `docs/ENVELOPE-OPS.md`. Token-1 remains fungible only. NFT, SFT, and ET remain their own contracts. A receipt uses `qvitrn-receipt-v1` and does not replace the circuit labels in domain map version 1.

The Step 2 profile matrix is unchanged. Token-1 evidence is this local package only. It is not Hybrid-7 evidence, not Preprod, and not mainnet.

Hybrid-7 Preview evidence is verifier replacement and rollback. It is not evidence for this envelope.

## Not claimed

This file does not deploy a contract. It does not make any profile Preprod, accepted-MIP, institutional, or mainnet. It does not choose a post-quantum algorithm.
