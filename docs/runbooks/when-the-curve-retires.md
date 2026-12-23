# When the curve retires

This is the holder and issuer path. It is not a chain upgrade, not CIP-0206, and not an on-chain ML-DSA check.

exit-1 is a **hash-lock profile**. It is not a hybrid. Hybrid, in this repo, means a spend that checks the Keccak-256 commitment **and** Ed25519.

- hybrid-7 does both, and it can replace its verifier under a 2-of-3 committee.
- hybrid-9 (`contracts/qvitrn-hybrid-9.compact`) does both and rotates the Keccak commitment. Same account formula as hybrid-7 (`qvitrn-account-seed4` / `qvitrn-account4`). Key domain `qvitrn-hybrid-key9`, so a hybrid-7 commitment does not spend it. Preview `9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e`, deploy block 654042, 2-of-3 handoff block 654071, **before any issue**. `evidence/hybrid9-exercise.json` records the later creating calls: register-minter block 662602, issue of 25 block 662858, register-holder block 663758, transfer of 10 block 663828 (minter 15, holder 10, commitment rotated), nft-mint block 664578. A wrong secret is refused by the circuit (`pq rejected`) before a proof exists. A replay of the indexed nft-mint was refused by the node as 244. An expired intent was refused as 228. None of those refusals changed state.
- hybrid-10 (`contracts/qvitrn-hybrid-10.compact`) rotates and does **not** check Ed25519. Account domain `qvitrn-account10`, not the hybrid-7 account id. It is a hash-only profile. Do not call it hybrid. Preview `0bece586f23c3354c74ca0cd6f7af29f2cbf720d18c2e2ff1951d0b4336459e3` indexed issue of 25 (block 656852) and transfer of 10 (block 656881): minter 15, holder 10, and the registration secret no longer opens the minter. An earlier address `6228c686…` was abandoned because the next witness was not stored. That is the backup failure, already observed.

If Ed25519 verification stops being accepted, hybrid-7 and hybrid-9 spends stop, because both checks are required. exit-1 spends do not stop, and they also do not have the classical signature. That is the cover rule: the asset is only as safe as the weakest route that can still spend it. A hash-only route next to a hybrid route is the weak route. Do not add hybrid-10, or exit-1, as a second spend path on the same coins.

## What stays

The account id is `accountOf(secret0)` under `qvitrn-account-seed4` and `qvitrn-account4`. Hybrid-7 and exit-1 compute the same id from the same secret. A later profile that adds an ML-DSA or SLH-DSA check, once Compact or Plutus can verify one, must keep that formula. The secret is not replaced because the signature algorithm changed.

The Keccak secret is an independent witness (`pqSecret`). It is not derived from the Ed25519 key inside the circuit. Do not derive one from the other off-chain either. One leak must not open both.

## Deadline

There is no Midnight calendar date in this repo for when `ed25519Verify` stops being accepted. Do not invent one.

The deadline is operational:

1. A holder must call hybrid-7 `exit` while that deployed circuit still accepts the Ed25519 signature **and** the holder still has the Ed25519 key and the current Keccak secret.
2. hybrid-7 `exit` has no issuer path. If the window is missed, nobody else can write the receipt.
3. A missed window leaves the balance on hybrid-7. exit-1 does not invent a receipt, and it does not read hybrid-7.
4. A receipt that was written in time still does not credit exit-1. The exit-1 minter must `issue` afterwards. See the trust section.

## What a live hybrid-7 holder does

The indexed exit that still keys `admitted` on the **account** is `3f2287d297fd78526404362eefdc186b7805797a5b55f13b9e67e80b38f7afbd`. Deploy block 610915. One account can store only one receipt there. Evidence is [evidence/exit1-preview.json](../../evidence/exit1-preview.json).

The receipt-id source is a **new** Preview contract, not an edit of that address: `97f47baf09d551ef20ee5c69cb706eac80d164db2729a426cd1ea36e947a97ce`. Deploy `00d29514…` block 662676. 2-of-3 handoff `000d9700…`. Register `008bd088…` block 664364. `bindKeel` `00cc8283…` block 664428 stored the same public digest `faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f`. Evidence is [evidence/exit1-receipt-preview.json](../../evidence/exit1-receipt-preview.json). `admit` itself has not been indexed on `97f47baf…`. The source keys `admitted` on the receipt id and rejects a replay of that id. A second asset on the old address `3f2287d2…` is still refused.

1. Stay on hybrid-7 while the Ed25519 gate is still accepted. The hash lock is already required on every spend and on `exit`.
2. Exit the asset on hybrid-7. The exit is holder-signed. Fungible: the whole balance is set to zero. NFT and data: the item is locked to the `qvitrn-exited` sentinel. SFT: that lot is set to zero. It writes `exitReceipt[receipt]`. It does not credit another contract.
3. Register the same `secret0` on exit-1. The account id matches. The key domain does not (`qvitrn-exit-key1`), so the hybrid-7 commitment does not spend exit-1.
4. Call `admit` with the same destination, commitment, asset, and token that were used on the hybrid-7 exit. exit-1 stores the receipt id. It does not read hybrid-7. It does not write `balances`. Anyone recomputes `admitId` (same bytes as hybrid-7 `exitReceiptId`, domain `qvitrn-hybrid-exit7`) and compares. A mismatch is a refused credit.
5. On the **new** source, a second asset is a second receipt id. The same five inputs cannot be admitted twice. `admit` does not rotate the key. The prover who builds `admit` sees `pqSecret` and can admit any other receipt for that account until a later `issue` or `transfer` rotates the key.
6. New spends on exit-1 are the hash lock only. There is no Ed25519 check left to lose.
7. Keel is already bound on the indexed exit. `bindKeel` in block 611045 stored digest `faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f`. Those are the same public bytes as the Cardano silence vault. Silence recovery uses that digest. exit-1 does not spend the vault. A checker compares the two digests.

## Trust: admit does not move value

Users must trust two parties the circuit does not check:

- The **checker**, who compares the exit-1 receipt id to the hybrid-7 `exitReceipt`. exit-1 never reads hybrid-7.
- The **exit-1 minter**, who calls `issue`. `issue` does not read `admitted` and does not read the receipt. The minter can under-issue, over-issue, or issue again for a receipt that was already credited. Overflow of the recipient balance is the only amount check on `issue`.

`transfer` does check the sender's balance and refuses a same-account move. That does not repair a bad `issue`.

The source tests in `scripts/exit-1-source.test.mjs` lock those facts: `admit` does not insert a balance, `issue` does not mention `admitted`, two different assets produce two receipt ids, and the same inputs collide. They are not an on-chain under-issue, over-issue, or double-issue transcript. This environment has no proof server on `127.0.0.1:6300`.

## Cover

What the circuit checks, and what is left if the Ed25519 check is gone. "Dropped" means the source has no such circuit. It is not a promise to add one.

| Action | Where | Checks now | If Ed25519 is disabled | Moved by the call |
|---|---|---|---|---|
| register | hybrid-7 | Keccak commitment and Ed25519 | Would not register. Both are required. | key only |
| spend | hybrid-7 | Keccak, next commitment, Ed25519 | Would not spend. | balance or item, rotates key |
| exit | hybrid-7 | Keccak, next commitment, Ed25519, one receipt id | Would not exit. No issuer substitute. | zeroes or locks that asset, writes receipt, rotates key. Does not credit exit-1 |
| register | exit-1 | Keccak only. Scheme word `hash-lock` | Already the case. | key only |
| admit | exit-1 source | Keccak. Receipt id, not account. No rotate | Already no Ed25519 | receipt row only. No balance |
| admit | indexed `3f2287d2…` | Keccak. **Account** key. One receipt | Already no Ed25519 | one receipt per account |
| issue | exit-1 | Minter Keccak. Amount > 0. Overflow | Already no Ed25519 | credits the recipient. Not bound to a receipt |
| transfer | exit-1 | Keccak, balance, not same account | Already no Ed25519 | moves a balance, rotates key |
| bindKeel | exit-1 | Minter Keccak, once | Already no Ed25519 | public digest only. Not a bridge |
| burn | exit-1 | none | — | **Dropped.** hybrid-7 exit is the burn-shaped path, and it stays on hybrid-7 |
| freeze | exit-1 | none | — | **Dropped.** No freeze circuit |
| register, spend | hybrid-9 | Keccak, a different next commitment, and Ed25519 | Spend stops. Both are required. | Indexed. Register-minter 662602, issue 25 at 662858, transfer 10 at 663828 (minter 15 / holder 10), nft-mint 664578. Committee was 2-of-3 before the issue. |
| register, issue, transfer | hybrid-10 | Keccak and a different next commitment. No Ed25519 | Already the case. This is the weak route. | Indexed. Issue 25, transfer 10, balances 15 and 10. Not a hybrid |

hybrid-7 already keys `exitReceipt` by receipt id, so two assets can exit there. The one-receipt bug was only exit-1's `admitted` map. The indexed exit-1 address still has it.

## Old assets that are not hybrid-7

token-1, nft-1, sft-et-1, and fungible-1 do not gain an exit-1 route by this file. exit-1's receipt is the hybrid-7 formula. Those profiles do not write it.

- token-1 `authorizeMigration` sets a flag. It does not move a balance.
- token-1 `issue`, `transfer`, and `burn` open on the Keccak preimage. The word `ed25519` on those paths is a label, not `ed25519Verify`, except `authorizeMigration` and `register`, which do verify Ed25519.
- A holder of those assets stays on that contract, or trusts a minter to `issue` a new balance on a later profile. There is no silent migration onto exit-1 or hybrid-7.
- hybrid-9 uses the same account id as hybrid-7 and a different key domain. It now has an indexed issue and transfer on `9b7d97f6…`. It has no `admit` circuit. Moving a hybrid-7 balance onto it is still an exit on hybrid-7 plus a minter issue the holder must trust. It is not an automatic route, and it does not survive the day Ed25519 stops verifying.

## Lost material

| Lost | hybrid-7 | exit-1 |
|---|---|---|
| Ed25519 key | Cannot register, spend, or exit. The Keccak secret alone is not enough. The balance stays. | Not used. Losing it does not open or close exit-1. |
| Current Keccak secret | Cannot open `keyOf`. Spend and exit fail. | Same. Register, admit, issue, and transfer fail. |
| Next secret, after a rotation that was not saved | The next spend or exit cannot be built. The account is stuck. Store the next witness before the proof is discarded. | Same on `issue` and `transfer`, which call `rotate`. `admit` does not rotate, so it does not consume the next secret. |
| Both the Ed25519 key and the current Keccak secret | Locked on hybrid-7. No issuer exit. | The Ed25519 loss does not matter here. The Keccak loss does. |

Whoever builds the Compact proof sees the witnesses. On hybrid-7 the Ed25519 signature can be made on a device and passed in as `sig` and `pk`. The Keccak secrets are still witnesses, so the proving machine sees them. Treat that machine as able to spend until the key rotates, and do not give it a long-lived master seed.

A master seed that derives every spend secret from the account and a counter will restore a wallet, and a leak of that seed opens every derived secret. That construction is not in these circuits. It needs its own review before anyone ships it.

## What an issuer must not deploy

- A profile meant to survive a proof-system or signature change with one key, two keys, or an empty committee. `node scripts/surviving-deploy-gate.mjs` is the check the tests call: hybrid-7, exit-1, and token-1 require three keys at threshold two.
- Hybrid-6, or any other empty committee, as if it could take a new verifier later. It cannot. The gate accepts it only when the caller sets `locked`.
- An edit of Mode 1, Mode 2, hybrid-6, or a live hybrid-7 address. Those stay as deployed. The way out is a new profile plus the exit receipt.
- A hash-only profile under a hybrid name. hybrid-10 is the example already deployed. Call it hash-only.
- hybrid-9 as if it were hash-only, or as if the creating calls were still unsent. They are indexed. It is both checks.

## What this does not do

exit-1 does not verify ML-DSA or SLH-DSA. The Compact proof is still an elliptic-curve zk-SNARK. The Keel digest is stored on both exit contracts, and silence recovery uses that same digest. Nothing here is a bridge, and nothing here is mainnet. The receipt-id source is indexed on `97f47baf…`. It is not on `3f2287d2…`. `admit` has not been called on the new address.
