# hybrid-9, the rotating hatch

A builder's paper for the 22 December exercise and the 24 December envelope. Separate from the 10 December Hybrid-7. Not an edit of it.

Network: Midnight Preview. Compact 0.37.0. Two live addresses. Neither replaces the other, and neither replaces `96da9258…`.

## Why this profile exists

Hybrid-7 already proved the envelope and the verifier swap. It did not make rotation of the account commitment the rule of that address.

hybrid-9 takes the Hybrid-7 account formula and changes the key domain to `qvitrn-hybrid-key9`. A commitment computed for Hybrid-7 does not open a hybrid-9 spend. On every accepted spend the contract opens the current commitment and stores a different next one. An empty next commitment, or a next commitment equal to the current one, is refused.

It also refuses to create anything until a 2-of-3 committee is seated. The hatch is not a later idea. It is a precondition of the first coin.

The committee keys are classical Schnorr, because `VerifierKeyInsert` on this ledger takes Schnorr. The account name is Keccak-256. The in-circuit gate Compact can check today is Ed25519. Both checks run. A wrong secret fails in the circuit, before a proof exists, with `pq rejected`. No transaction is submitted. State does not change.

Source: `contracts/qvitrn-hybrid-9.compact`.

## The two addresses

| | First exercise, 22–23 December | Envelope, 24 December |
|---|---|---|
| Address | `9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e` | `08bd95c49056b9139f78ef873954e3d40571270f49547ab36dcdbdd6962f701e` |
| Deploy | block 654042, tx `00fde26d…` | block 682694, tx `000907f5571e27ff13384ff4527d17506ae49d4995f6f0c20e93c7fbf11a9f6806` |
| Handoff | block 654071, tx `00545598…` | tx `000d3557f89f8071cea86d171bf1c21a6109be0559ef6f104a6131f36d554d6ce7` |
| Committee | 3 seats, threshold 2, counter 1, set before any issue | 3 seats, threshold 2, counter 1, set before any creating call |
| What landed | register, issue 25, register holder, transfer 10, nft-mint | register-minter, issue, nft-mint, sft-mint, data-set |
| Evidence | `evidence/hybrid9-preview.json`, `evidence/hybrid9-exercise.json` | `evidence/hybrid9-envelopes.json`, run [51617196388](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51617196388) |

Use `9b7d97f6…` when you are checking rotation, balances after a transfer, and the three refusals. Use `08bd95c4…` when you are checking that one hybrid-9 deployment can carry an NFT, a semi-fungible lot, and a data record as well as a balance. Do not cite one file as the other's transaction.

### First exercise, the numbers

| Call | Block | Transaction |
|---|---|---|
| register minter | 662602 | `00d49a33b3ed924193c694e2e47605c75f135fbeb42c1987ffe9e6c8a2510ace08` |
| issue 25 | 662858 | `00a8abcd4cee7a44999d4a451928e9946c14d9c49666aaafca5cb2b71e8e2289b2` |
| register holder | 663758 | `0038212fd091235cfa65fdf3dca47d0066a582d6035a0ff0d448345b7166bc4c70` |
| transfer 10 | 663828 | `009eca651acf8898cb8bc242c5b46592bb4f6c00fe5f3def2ede0be478b872db63` |
| nft-mint | 664578 | `00ea30ac6bcb14d8c847322d3cf263e6216878c5a0a1e15ca7e1a72f4e37ee1b1b` |

Issue rotated the commitment. Transfer rotated it again. After the transfer the minter balance is 15 and the holder balance is 10.

Refusals, all with state unchanged:

| Case | Where | Result |
|---|---|---|
| Wrong secret, or a stale commitment | Circuit, before a proof | `failed assert: pq rejected`. Nothing submitted. |
| Replay of the indexed nft-mint bytes | Node | 244, `ReplayProtectionViolation::IntentAlreadyExists` |
| A proved transfer past its intent TTL | Node | 228, `TransactionApplication::IntentTtlExpired` |

### 24 December envelope

| Call | Block | Transaction |
|---|---|---|
| register-minter | 682767 | `00937e2a30fc2fcdd34849a1c7c239a2b2ce7551dc741e036eccce7bd0c85937d2` |
| issue | 682844 | `00c8e1ab5fb24019e3d39bbca59ef0c148698a7e64fe7c06d3b2cbf2136a9cc3a2` |
| nft-mint | 682924 | `0013f5aa272cfbca008fbe889c5efaef6bc14df182d10a1de63a67fcf5feb620c3` |
| sft-mint | 683023 | `00299713e01d5950c5ce79c0b2d201c46d03c495a2233946f36d564de2ee86f5cc` |
| data-set | 683114 | `0084f0759078acde33dfc2976cc939df93107a9d8fab35e8b3f4e7bf5b4c28e853` |

Indexer read after those calls: minter balance 25, holder balance 0. This deployment's job was the five creating calls under a committee that was already seated. It is not a second copy of the 10 December swap. Replace and rollback of a hybrid-9 verifier are the same ledger mechanism Hybrid-7 already ran. They were not the 24 December claim.

Three earlier hybrid-9 deploys that day are not this record. Say so if you cite the day.

| Address | What is true | What is not |
|---|---|---|
| `a7ea0afe…` | Deploy indexed. Dust spent. Run 51594677969. | Handoff was not sent. No creating call. The deploy key died with the runner. |
| `da73eccf…` | 2-of-3 indexed. Run 51595935740. | Cancelled before any envelope proof. No creating call. |
| `8f87867a…` | 2-of-3 indexed. Run 51605897464. | Cancelled. No creating call. |

The record is `08bd95c4…` only.

## How this differs from the 10 December Hybrid-7

| | Hybrid-7 `96da9258…` | hybrid-9 |
|---|---|---|
| Envelope | Yes, on 10 December, then the swap | Yes, on `08bd95c4…`, on 24 December |
| Verifier replace and rollback | Done on that address, to hybrid-7b and back | Not the claim of either hybrid-9 file |
| Commitment rotation on spend | Yes, in `contracts/qvitrn-hybrid-7.compact`. The 10 December paper's new fact was the swap, not an absence of rotation. | Yes. Issue and transfer both rotated on `9b7d97f6…`, and the source stores the next commitment. |
| Committee | 2-of-3, exercised (counter went to 4) | 2-of-3 before the first creating call |
| Key domain | Hybrid-7 account formula | `qvitrn-hybrid-key9`. A Hybrid-7 secret does not spend it |
| Wrong secret | Refused in the hybrid-7 circuit tests | `pq rejected` before a proof, on the live exercise |
| What you keep at a lattice upgrade | Same address, same holders, new verifier key | Same, and the account id keeps rotating under the new checker |

If you deployed only Hybrid-7 on 10 December, you already have the shield. You do not migrate those holders onto hybrid-9. If you deploy hybrid-9 now, you get rotation as well as the seat. You do not get Hybrid-7's replace transaction for free. You would run that insert on your own address when you need it.

## Who should build on it

Use hybrid-9 when all three of these are requirements:

1. The account commitment must change on every accepted spend, so a seen opening is not a second payment.
2. The issuer must be able to install a future checker without reissuing holders.
3. The first coin must be impossible until that seat exists.

Use Hybrid-7 instead when the product needs the `exit` circuit, or the already-indexed replace and rollback. Hybrid-7 also rotates. You do not give rotation up by choosing it. The domains still do not open each other.

Use hybrid-6 instead only when you want rotation and you want to destroy the admin seat on purpose. hybrid-6 cannot take a later lattice verifier.

Use token-1, nft-1, or sft-et-1 when the product is one family and you do not want a hybrid envelope. token-1 does not rotate. `nextSecret` on token-1 is unused.

## Build it

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git
cd qvitrn-mode1
npm install
npm run compile:hybrid9
```

`npm run compile:hybrid9` is `compact compile --skip-zk contracts/qvitrn-hybrid-9.compact managed/hybrid9`. Type-check only. Not a proof. Compact 0.37.0.

Before any deploy, run the gate. It refuses an empty committee and a one-key committee.

```sh
node scripts/hybrid9-deploy-gate.mjs
# exits 2. That is correct.

node scripts/hybrid9-deploy-gate.mjs committee.json
# committee.json is { "length": 3, "threshold": 2 }
# exits 0 only then
```

Deploy is a new address. It does not edit `9b7d97f6…`, `08bd95c4…`, `96da9258…`, or hybrid-6. Hand the three seats over before register, issue, nft-mint, sft-mint, or data-set. The 24 December envelope is the pattern: deploy block, handoff, then the five calls.

Write the next secret down before you broadcast a rotating spend. If that write fails, do not send. Loss of the next secret freezes that account. No issuer restore.

Do not put a seed in a GitHub secret that is also a personal wallet. The fee wallet for a test holds test tokens only.

## Test it

Offline, no transaction:

```sh
npm test
npm run keyof
npm run hybrid9:deploy-gate
```

`npm run keyof` must print `ok c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1`. That digest is Mode 1's published `keyOf`. A hybrid-9 contract does not produce it. If your integration prints that digest for a hybrid-9 account, the domain is wrong.

`hybrid9:deploy-gate` with no file exits 2.

Circuit runs are `npm run test:circuits` after Compact is installed. A green `npm test` does not mean hybrid-9 was proved.

The live negative tests you can re-read, and should not need to resubmit:

- Wrong secret: circuit assert `pq rejected`, nothing in the mempool.
- Replay: node 244 on the nft-mint bytes of `9b7d97f6…`.
- Expired intent: node 228. State unchanged in all three.

## Verify it

```sh
npm run read-preview
npm run check-evidence
```

Read the last line of `check-evidence`. Then query the two addresses.

```bash
curl -s https://indexer.preview.midnight.network/api/v4/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"query($a: HexEncoded!){ contract(address:$a){ address } }","variables":{"a":"9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e"}}'

curl -s https://indexer.preview.midnight.network/api/v4/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"query($a: HexEncoded!){ contract(address:$a){ address } }","variables":{"a":"08bd95c49056b9139f78ef873954e3d40571270f49547ab36dcdbdd6962f701e"}}'
```

A pass on the first address: deploy 654042, handoff 654071, issue at 662858, transfer at 663828, nft-mint at 664578, balances 15 and 10.

A pass on the second: deploy 682694, three seats at threshold 2, then the five transactions from register-minter at block 682767 through data-set at block 683114, minter balance 25.

A fail: citing `a7ea0afe…`, `da73eccf…`, or `8f87867a…` as an envelope. Those have no creating call.

Desk, read only unless you start a separate Preview send: <https://qvitrn-mode1-desk.netlify.app/>.

## What you are holding for the lattice upgrade

hybrid-9 is the profile you deploy when you want the account id to keep moving and the checker to stay replaceable.

On the day Compact can verify a lattice signature:

- The holder is still the Keccak commitment under `qvitrn-hybrid-key9`.
- Two of three seats insert the new verifier.
- Balances, the NFT, the lot, and the data record stay on that address.
- The next spend still rotates the commitment. The new gate replaces Ed25519. It does not replace the hash.

That is the business use. An issuer can sell membership, a ticket, a lot, or a record now, on the compiler that exists, and still be the same issuer when the consensus check becomes a lattice signature. Contracts that named the holder by a curve key, or that locked an empty committee, spend that week reissuing. This one spends it inserting a key.

## Limits, stated once

Not an edit of Hybrid-7. Not an edit of `9b7d97f6…` by `08bd95c4…`. Not ML-DSA inside the circuit. Not a lattice proof. The Compact proof is an elliptic-curve zk-SNARK. Not an audit. Not mainnet. The 32-bit and 64-bit hash-approval gates are a different experiment. They do not authorize this committee.

The thing that is already true: two Preview contracts, both seated 2-of-3 before issuance, one of them rotating a Keccak commitment through issue and transfer, the other carrying NFT, SFT, and data beside a balance, with wrong secrets, replays, and expired intents refused and the state left alone.
