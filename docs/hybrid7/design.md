# hybrid-7 design

L0. Not deployed. Does not edit hybrid-6 or any indexed contract.

## What this profile is for

Midnight can later replace a contract's verifier keys through its maintenance authority. That changes the proof system the contract is checked under. It does not rewrite ledger state, and it does not by itself replace Ed25519.

hybrid-7 is the profile that can take that verifier-key replacement, if the deploy handed the contract to a committee of at least three keys with threshold two or more. hybrid-6 cannot. Its committee is empty.

Three upgrades are different. They are not one switch.

| Upgrade | What changes | What the holder keeps | What this profile does |
|---|---|---|---|
| Proof system | Verifier keys, inserted by the committee | Account id, secret, balances, Ed25519 key | Same contract, same call interface |
| Signature scheme | Ed25519 replaced by a scheme Compact can verify | Account id, if the destination uses the same `accountOf` formula | A new contract. The holder exits here. Not this circuit. |
| Consensus and VRF | Midnight's own block production | The token rules do not depend on them | Out of scope |

The hash lock is the quantum-resistant ownership check today. Ed25519 is classical defense only. The Compact proof is an elliptic-curve zk-SNARK until Midnight ships another proof system and the committee inserts those verifier keys. None of that is a claim that the spend is post-quantum end to end.

A later consensus upgrade that verifies lattice signatures does not make this standard unusable. The ownership check and the asset rules are not the consensus signature. A business does not lose its accounts because block production changed.

## Account identity

`accountOf` uses `qvitrn-account-seed4` and `qvitrn-account4`, the same formula as hybrid-4s, hybrid-5, and hybrid-6. The same `secret0` is the same account id. That check runs at register, when `pqSecret` is still `secret0`. Later spends and exits prove `keyOf` of the current preimage. They do not call `accountOf` on the rotated secret. Doing that would reject every spend after the first rotation. Key, register, and intent domains are `qvitrn-hybrid-key7`, `qvitrn-hybrid-reg7`, and `qvitrn-hybrid-7`. A hybrid-6 commitment does not open a hybrid-7 spend.

## Ledger layout

The layout cannot change after deploy. SHA-256 of the canonical field list is `45e66db3f9ea1e611e57b2839578f138d79060af3dcefe3d31f09aa9640354b1`.

- `profileVersion` is set to 1 in the constructor. No circuit changes it.
- `schemeOf` is `ed25519` at register.
- `sigKeyHash` is reserved for a future scheme whose key bytes the circuit can hash. Nothing writes it. Ed25519 keys stay in `edPk`. A caller-supplied encoding of the point is not stored. That was the hybrid-4 defect.
- `reserved` is spare state. Nothing writes it.
- `exitReceipt` and `accountExit` store holder-signed exit intents.

## Exit

`exit` opens the hash lock, checks the Ed25519 signature, and names a destination contract and a destination commitment. It is one asset per call, because Compact maps are not iterable.

- Fungible: the whole balance is set to 0.
- NFT, SFT, or data: that item is locked to the sentinel `qvitrn-exited`.
- The receipt id is `keccak256` of the exit domain, the account, the destination, the commitment, the asset, and the token id.
- There is no minter branch and no issuer override.
- There is no circuit that moves assets by itself.

Whether a destination contract can read the receipt depends on Midnight features that are not confirmed. The receipt is the record. It is not a credit on the destination.

## Deploy rule

A conforming deploy hands the maintenance authority to three distinct keys, threshold two, then reads back length, threshold, counter, and the SHA-256 of every verifier key. A mismatch fails the deploy. An empty committee is allowed only when the caller labels the contract as an immutable lock for a fixed life. hybrid-6 and the older indexed addresses are refused before any maintenance update.

## What is not claimed

- Not deployed.
- Not a re-key of hybrid-6.
- Not post-quantum end to end.
- Not an on-chain ML-DSA check.
- The rehearsal has not passed. See [rehearsal.md](rehearsal.md) and [evidence/rehearsal.json](../../evidence/rehearsal.json).
