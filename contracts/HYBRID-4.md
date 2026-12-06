# hybrid-4 (Option S)

Evidence level: **L1 in this repository. Not L2. Not a Preview deploy.**

A skip-zk compiler acceptance is not key generation and not a chain run. If this note had no compiler run, the level would be L0 (source port only). The compiler did run. L2 is not claimed here: this checkout did not generate proving keys, did not upload them, and did not send a transaction.

## What this file is

`contracts/qvitrn-hybrid-4.compact` is a byte-for-byte copy of `qvitrn-hybrid-4s.compact` from `BikramBiswas786/qvitrn-prove-run` commit `021561beeb1c` (blob `2b76e13fb7b48d11a6926a03534da0efed3bab5a`).

- Bytes: 10405
- SHA-256: `27c06d0074fc0e285eac6d3ebc4e22388f16115e54e916c57ea7ed0e1796ac1b`
- Formulas were not edited. No lines were added for the compiler.

The deployed Mode 1 contract was not changed. `qvitrn-hybrid-3.compact`, `qvitrn-rev-3.compact`, and `qvitrn-grade2.compact` were not edited. MIP #462 was not edited. Nothing was deployed. Transactions: none.

## Compile in this checkout

Command:

```
compact compile --skip-zk contracts/qvitrn-hybrid-4.compact /tmp/h4-managed
```

- Started: 2026-12-06T23:37:27Z
- Finished: 2026-12-06T23:37:28Z
- Exit: 0
- Compiler: Compact 0.37.0 (`60d8bf030` 2026-12-01)
- Language version: 0.29.0 (source pragma `0.29.0`; `compact compile --language-version` printed `0.29.0`)
- Runtime version reported by the compiler: 0.22.0
- Stdout: empty
- Output directory (not committed): `/tmp/h4-managed`
- Emitted: `contract/index.js`, `contract/index.d.ts`, `contract/index.js.map`, `compiler/contract-info.json`, `compiler/contract-manifest.json`, `zkir/register.zkir`, `zkir/spend.zkir`
- Proving keys: none. No `*.prover` file was produced. Keys were not uploaded.

`contract-info.json` records compiler `0.37.0`, commit `60d8bf03033698ffcad47d905f861fcfae639859`, language `0.29.0`, runtime `0.22.0`.

## Prior key measurement (not redone here)

The same source was compiled **without** `--skip-zk` in prove-run, and no transaction was submitted.

- Workflow: `compile-4s` run `47695907648` on `main`, success, 2026-12-06T20:10:04Z
- Compiler recorded in that run: `0.37.0 (60d8bf030 2026-12-01)`
- `submitted`: false
- `register.prover`: 276840920 bytes
- `spend.prover`: 553678182 bytes
- Elapsed on that runner: 229.61 s

Those keys are not in this repository. This note does not treat that run as an L2 artifact of this checkout.

## Account id (Option S)

Do not change these formulas:

```
accountSeed = keccak256([pad(32, "qvitrn-account-seed4"), secret0])
account     = keccak256([pad(32, "qvitrn-account4"), accountSeed])
```

`register` recomputes `accountOf(pqSecret())` and asserts equality with the disclosed account (`"account id"`). The witness is `pqSecret` (secret0). The account id is that digest, not a human-readable name. Names are not stored.

`constructor(minterKey, minterAccountIn)` stores `minterPk` and `minterAccount`. It refuses an empty minter account.

`schemeOf` for the account is set to `pad(32, "ed25519")` at `register`.

`issue`, `nft-mint`, and `sft-mint` require `account == minterAccount` and `pk == minterPk`. If the registering account is the stored minter account, `register` also requires `pk == minterPk`.

## Refusal cases the circuit is meant to enforce

Assert text is the circuit's refusal string.

Constructor:

- `empty minter account` — disclosed minter account is 32 zero bytes.

`register`:

- `account id` — `accountOf(secret0)` is not the disclosed account.
- `already registered` — `keyHash` already has this account.
- `empty key` — disclosed key commitment is 32 zero bytes.
- `pq rejected` — `keyOf(kernel.self(), account, secret0)` is not the disclosed key commitment.
- `Ed25519 rejected` — signature does not verify `registerMessage(self, account, keyHash)`.
- `minter key` — this account is `minterAccount` and the Ed25519 point is not `minterPk`.

On success, `register` writes `keyHash`, `edPk`, `schemeOf = pad(32, "ed25519")`, and `cursor = pad(32, "cursor-0")`.

`spend` (before the op):

- `contract` — disclosed contract id is not `kernel.self().bytes`.
- `not registered` — account has no `keyHash`.
- `ed key` — disclosed Ed25519 point is not the stored `edPk`.
- `pq rejected` — `pqSecret` does not open the current key commitment.
- `next open` — `nextSecret` does not open the disclosed next key commitment.
- `next key` — next key commitment is empty.
- `reused key` — next key commitment equals the current one.
- `Ed25519 rejected` — signature does not verify the intent.
- `op` — op is not one of `issue`, `transfer`, `nft-mint`, `nft-move`, `sft-mint`, `sft-move`, `data-set`, `data-move`.

The intent is `keccak256` under domain `pad(32, "qvitrn-hybrid-4")` of chain, contract, account, asset, token id, the current cursor (as `previous` and again as `nonceWord`), recipient, data, op, `wordOf(amount)`, and next key. `cursor` is the only replay field. `nonceOf` and `stateOf` are not separate ledgers.

`issue` and `transfer` (both):

- `asset` — asset is not `pad(32, "fungible")`.
- `token` — token id is not empty.

`issue`:

- `not minter` — account is not `minterAccount`.
- `minter key` — pk is not `minterPk`.
- `amount` — amount is 0.
- `overflow` — `held + amount` would wrap `Uint<64>`. The check is before the cast.

`transfer`:

- `amount` — amount is 0.
- `recipient` — recipient is empty.
- `same account` — recipient is the sender.
- `recipient key` — recipient is not registered.
- `balance` — amount is greater than the sender balance.
- `overflow` — recipient balance would wrap. The check is before the cast.

`nft-mint`:

- `not minter`, `minter key`
- `token` — token id is empty.
- `minted` — token id is already in `nfts`.

`nft-move`:

- `token` — token id is empty.
- `no nft` — token id is not in `nfts`.
- `not owner` — stored owner is not this account.
- `recipient`, `same account`, `recipient key`

`sft-mint`:

- `not minter`, `minter key`
- `token` — token id is empty.
- `amount` — amount is 0.
- `overflow` — the sender's lot would wrap. The check is before the cast.

`sft-move`:

- `token`, `amount`, `recipient`, `same account`, `recipient key`
- `lot` — amount is greater than the sender lot.
- `overflow` — the recipient lot would wrap. The check is before the cast.

`data-set`:

- `token` — token id is empty.
- `data` — data word is empty.
- `not owner` — a record already exists and this account is not `recordOwners`.

`data-move`:

- `token`
- `no data` — no record for this token id.
- `not owner`
- `recipient`, `same account`, `recipient key`

On success, `spend` sets `cursor` to the intent and rotates `keyHash` to the next key.

## What this circuit does not enforce

The source states that it cannot constrain the maintenance authority. A conforming deploy is an empty committee with threshold at least 1. That check is outside this file. A destroyed key is not that state. This checkout did not deploy, so it did not set a committee.

This is not an ML-DSA verification. The Compact proof system and the Ed25519 gate are classical. Keccak-256 is the secret-preimage commitment only.
