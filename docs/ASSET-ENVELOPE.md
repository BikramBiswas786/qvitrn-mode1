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

Each family has its own domain string. A hash from one domain does not open another.

| Family | Domain |
|---|---|
| Fungible balance | `qvitrn-asset-fungible` |
| Non-fungible token | `qvitrn-asset-nft` |
| Semi-fungible lot | `qvitrn-asset-sft` |
| ET record | `qvitrn-asset-et` |
| Governance update | `qvitrn-asset-governance` |
| Migration receipt | `qvitrn-asset-migration` |
| Verifier replacement receipt | `qvitrn-asset-verifier` |

The object key is `keccak256` of the domain, then the bound fields that belong to that family. A fungible key has no collection and no token id. An NFT key has a collection and a token id. An SFT key is account, collection, and token. An ET key is type id and record id. A verifier receipt key is not an asset key.

## ET

ET means Expressed Terms. That expansion is already the one in `contracts/qvitrn-sft-et-1.compact`. Do not market a second meaning.

- Schema. A type is registered with a schema version before any record of that type exists. A record at a different schema is refused.
- Ownership. The controller who writes the record is the owner. An ET record is not a bearer asset.
- Transfer. Lot transfer does not change a record. Record update does not change a lot quantity. There is no circuit that turns a record into a balance.
- Privacy. The chain stores a metadata commitment. It does not store the terms.
- Retention. The current local model has no deletion circuit. Erasure is not defined. A later profile that needs retirement must add an explicit lifecycle state. Silence is not deletion.
- Lifecycle. Unregistered type is refused. Registered type may receive a record. A later write requires the same owner, the registered schema, the previous state, and the next nonce.

## What must be impossible

- A fungible authorization cannot be replayed as an NFT operation. The domains differ.
- An NFT authorization cannot alter an ET record. The domains and the object keys differ.
- Two collections can use the same token number. The collection id is inside the key, so the keys differ.
- A data record cannot silently become a transferable asset. Writing a commitment does not write a balance or a lot.

## What the current code already does

`contracts/qvitrn-sft-et-1.compact` already separates lots and records. `lotKey` uses `qvitrn-sft-et-1-lot` over account, collection, and token. `recordKey` uses `qvitrn-sft-et-1-rec` over type id and record id. That contract is not deployed. It is a local model, not Preview evidence.

`contracts/qvitrn-token-1.compact` on `step3-envelope` stores a fungible balance under `balanceKey(account, asset)`. The local test refuses a wrong chain word, family word, issuer, contract id, verifier word, stale state, reused nonce, supply-cap breach, underflow, and a profile downgrade. A burn of one asset leaves the other asset unchanged. Authorizing a higher version sets a flag and does not move a balance. The contract is not deployed.

`contracts/qvitrn-nft-1.compact` keys a token by collection and token id, stores issuer commitment and schema version 1, and transfers only the named collection. A wrong collection, a bad secret, or a stale state leaves the owner in place. Not deployed.

`contracts/qvitrn-sft-et-1.compact` keys a lot by account, collection, and token, and a lot id by collection and token. Closing that lot id refuses a later mint or transfer. An ET record is type, schema, record id, controller, and metadata commitment. Lifecycle 1 is active. Lifecycle 2 is retired. `moveRecord` refuses. A retired record cannot be written again. The same metadata commitment cannot be stored twice. Writing or retiring a record does not change a lot quantity. Retention is `no-deletion`: there is no erasure circuit. Not deployed.

The circuit domains are `qvitrn-token-1-bal`, `qvitrn-fungible-1-bal`, `qvitrn-nft-1-token`, `qvitrn-sft-et-1-lot`, `qvitrn-sft-et-1-lotid`, and `qvitrn-sft-et-1-rec`. The `qvitrn-asset-*` strings in the table above are the specification names. They are not the strings the circuits hash. Governance, migration, and verifier-replacement rows have no new circuit in this package. Hybrid-7 was not edited.

The Step 2 profile matrix is unchanged. Token-1 evidence is this local package only. It is not Hybrid-7 evidence, not Preprod, and not mainnet.

Hybrid-7 Preview evidence is verifier replacement and rollback. It is not evidence for this envelope.

## Not claimed

This file does not deploy a contract. It does not make any profile Preprod, accepted-MIP, institutional, or mainnet. It does not choose a post-quantum algorithm.
