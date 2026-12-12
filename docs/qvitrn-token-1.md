# qvitrn-token-1

profile_id: `qvitrn-token-1`

version: 1

status: specification and compiling contract. Not deployed. Not Preview evidence. Not a replacement for Mode 1, Mode 2, Grade 2, or Hybrid-7.

This file is the versioned authorization profile at Step 4. It says what version 1 actually contains. It does not promote another profile's evidence.

## Authorization

- Keccak-256 domain-separated secret preimage. `keyOf` binds contract id, account, and secret under `qvitrn-token-1-key`. The secret is not written.
- Ed25519 is the classical compatibility gate. The constructor stores `minterPk` as a Curve25519 point. Compact 0.37.0 does not verify ML-DSA. This profile does not add a lattice check to change the label.
- The Compact proof, where a circuit is proved, is an elliptic-curve zk-SNARK. That assumption is classical.

A missing profile, an unknown profile, version 0, and an empty issuer are refused by the constructor. Version 1 is the only accepted version. A later profile is a new version, not a silent edit of this one.

## What version 1 implements

Source: `contracts/qvitrn-token-1.compact`. Compile: `npm run compile:token1`. Negative constructor and namespace checks: `scripts/token1-vectors.test.mjs`, under `npm run test:circuits`. Those tests are not part of `npm test`.

| Operation | In this contract |
|---|---|
| Profile and version binding | Yes. Constructor only |
| Issuer commitment | Yes. `qvitrn-token-1-issuer` over profile and issuer. Not an admin restore key |
| Asset id | Yes. `qvitrn-token-1-asset` over profile and name |
| Issue and supply cap | Yes. Minter only. Cap is fixed on first issue. Overflow and cap breach are refused |
| Migration flag | Yes. `authorizeMigration` requires a higher version and sets `migrationAuthorized`. It does not move a balance |
| Register a holder | No |
| Transfer | No |
| Burn | No |
| Per-asset balance | No. `issue` adds to `balances` by account, not by asset id |
| Nonce or cursor check | No. The `cursor` map is declared and unused |
| Stale-state refusal | No |
| Replay refusal | No |
| NFT mint or transfer | No. Use `qvitrn-nft-1` and `qvitrn-nft-auth-1`. Those are local models |
| SFT lot | No. Use `qvitrn-sft-et-1` |
| ET record | No. ET means Expressed Terms, defined in `docs/ASSET-ENVELOPE.md` and `qvitrn-sft-et-1` |
| Commitment rotation | No. `nextSecret` is a witness and is not used |
| Reference client | No |

## What stays outside the chain

- The secret and the next secret. Loss of both is final. There is no issuer restore.
- Store-before-proof: generate the next secret, store it, read it back, seal it, read the seal back, write the receipt, and only then prove or broadcast.
- Ed25519 key handling and any future lattice signature. A lattice check is a new profile after Compact can verify it.
- Custody, recovery policy, and the operator who submits the proof.

## Rules this version already states

- Do not edit `contracts/qvitrn-hybrid-3.compact` to add these rules.
- A fungible name and an NFT name are different asset ids. That does not mean this contract can mint an NFT.
- Downgrade is refused: `authorizeMigration` requires `nextVersion` greater than `profileVersion`.
- Authorizing migration does not move assets. A move is a later authorized transition with its own receipt.
- Domain strings for new families are in `docs/ASSET-ENVELOPE.md`. This contract does not implement those domains yet.

## Not claimed

Not deployed. Not Preprod. Not an accepted MIP. Not an institutional pilot. Not mainnet. Not post-quantum end to end. Not a finished multi-asset standard.

The open implementation gap is the balance key. Until `balances` is keyed by account and asset id, two assets issued to one account share one number. Transfer, burn, nonce, replay, and the other three families are not in version 1.
