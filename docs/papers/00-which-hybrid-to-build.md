# Which hybrid to build

One page for a person who has to pick. What changes if you build on this hybrid instead of that one. What to select. How to build, test, and verify the one you picked.

Midnight Preview. Compact 0.37.0. Not mainnet. Not an audit. This page corrects a shorter note that said Hybrid-7 does not rotate. It does. The source stores a new commitment on every accepted spend. hybrid-9 does the same. They are still not the same product.

Repo: <https://github.com/BikramBiswas786/qvitrn-mode1>. Commit of this file is the commit that added `docs/papers/00-which-hybrid-to-build.md`.

## The only four knobs

Every hybrid below is a different answer to four questions. If two rows answer all four the same way, they are the same product. None of these do.

1. **What string is mixed into the account hash.** The holder id is Keccak-256 of a domain, the contract, the account name, and a secret. Change the domain and the same secret is a different account. A wallet built for one hybrid does not open another. The domains in the source are `qvitrn-hybrid-key3`, `key4`, `key5`, `key6`, `key7`, `key9`, `key10`.

2. **Does a spend rotate that hash.** Rotating means the contract opens the current secret, checks that the next secret is different, and stores the next hash. The old secret cannot pay again. You must write the next secret down before you broadcast. If that write fails, do not send. Nobody can restore it. token-1 does not rotate. Mode 1, hybrid-6, Hybrid-7, hybrid-9, and hybrid-10 do.

3. **Who can change the checker later.** This is the hatch. The ledger call is `VerifierKeyInsert`. Today it is authorized by classical Schnorr seats, because that is what Midnight accepts.
   - One seat. Mode 1. That one person can swap the verifier. If that key is lost, or used by the wrong person, the holders have no second seat.
   - Two of three. Hybrid-7 and hybrid-9. Two seats must agree. One seat was refused on Hybrid-7, node error 136. This is the seat you use when Compact can later check a lattice signature: you insert that verifier, you do not reissue the holders.
   - Zero seats. hybrid-6, Grade 2, and the empty-committee contrast. The rules are frozen. A later lattice upgrade cannot be installed. Holders need a new contract. Node error 134 is that refusal.

4. **Which things the contract can hold, and whether a holder can exit.** Fungible balance, NFT, semi-fungible lot, data record, and a holder exit that writes a receipt. Hybrid-7 has all five, including `exit`. hybrid-9 has the four asset calls and does not have `exit`. token-1 has a balance only. nft-1 has a collection only.

Building on a hybrid means compiling that source and deploying a **new address**. It does not mean sending your users' coins to `96da9258…` or `08bd95c4…`. Those addresses are the public evidence. Your deployment starts empty, with your committee, on the same rules.

## What is the same, so it stops looking like ten unrelated inventions

On every hybrid you should still consider, a spend checks a Keccak-256 preimage. Shor's algorithm does not invert Keccak-256. That is the part of the account that does not have to be renamed when the signature algorithm changes.

On every hybrid except hybrid-10, the spend also checks an Ed25519 signature, because that is the signature Compact 0.37.0 can verify inside a circuit. Compact has no ML-DSA verify. The Compact proof itself is an elliptic-curve zk-SNARK. The committee keys are Schnorr. Say that once to a reviewer, then talk about the hatch: the account name is already the hash, and the 2-of-3 is how the Ed25519 gate gets replaced later without a new holder list.

A secret from one domain does not spend another domain. A Preview receipt does not open a Preprod contract. A result on one address does not qualify another address.

## Side by side

| If you deploy this | Domain | Spend rotates | Who can change the checker | What users can hold | Exit to a receipt | Already proved on an indexer |
|---|---|---|---|---|---|---|
| Mode 1 / hybrid-3 | key3 | Yes | 1 key | Balance, NFT, lot, record, in the source | No | Preview `f125cd8d…`, one-key |
| hybrid-4 | key4 | Draft | Must not deploy | Unbound key bytes | No | Never. Gate exits 2 |
| hybrid-4s | key4 | Yes, in source | 1 key on the deployed rows | Register and issue | No | `ca9d320d…`, `36b1f29b…` |
| hybrid-5 | key5 | Yes | Empty, frozen | Balance, NFT, lot, record | No | `8b6b569d…`, and a self-move bug |
| hybrid-6 | key6 | Yes | Empty, frozen | Same four, self-move fixed in source | No | `58cd0ce8…` register and issue 25. No spend submitted |
| Hybrid-7 | key7 | Yes | 2 of 3 | Same four | Yes, `exit` | `96da9258…` envelope, then replace and rollback |
| hybrid-7b | key7 | Same profile | The verifier Hybrid-7 swapped to | Same | Yes | Not its own address |
| hybrid-9 | key9 | Yes | 2 of 3, required before the first coin | Same four | No `exit` circuit | `9b7d97f6…` rotation; `08bd95c4…` envelope |
| hybrid-10 | key10 | Yes | Source says 2 of 3 | Balance only | No | `0bece586…`. No Ed25519 |
| token-1 | its own label | No | Not a hybrid hatch | Balance only | Burn is not exit | Preview `af84a5e8…` has no indexed burn. Preprod `b1a55cdb…` does |

## If you build on Mode 1

Source `contracts/qvitrn-hybrid-3.compact`. Live evidence `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c`.

Your users get a Keccak account under `qvitrn-hybrid-key3`, an Ed25519 check, and a commitment that rotates on spend. The published `keyOf` of the whole review repo is this profile: `c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1`. The desk speaks this row.

You, the issuer, get one maintenance key. That one key can replace verifier keys. You do not get a second seat. You also inherit the known limits of this address: account names are first-come, and the issuer commitment was not pinned at deploy. hybrid-4s is what closed that. This contract was not redeployed to fix it.

Select Mode 1 only when the job is compatibility: a wallet, a review, or a desk that already checks this `keyOf`. Do not select it for a new community that must survive a lost admin key. One seat is a single point of failure. Hybrid-7's node refused a one-key swap with error 136 when the rules required two.

Build: `npm run compile:mode1`. Test: `npm test` and `npm run keyof`. Verify: `npm run read-preview` shows length 1, threshold 1. Guide: `docs/testing/03-hybrid-3-mode-1.md`. The spend prover key on the books is 553,678,623 bytes. A phone does not prove it.

## If you build on hybrid-4

You are about to ship an account id that is not bound to the key the circuit verifies. Compact 0.37.0 will not serialize a Curve25519 point, so the draft cannot prove that caller-supplied bytes are that point.

Select it never. The test that passes is a refusal.

```sh
npm run hybrid4:deploy-gate
```

Exit code 2. That is the correct result. `npm run compile:hybrid4` fails. Guide: `docs/testing/07-hybrid-4.md`.

## If you build on hybrid-4s

Source `contracts/qvitrn-hybrid-4s.compact`. Addresses `ca9d320d…` and `36b1f29b…`.

Your users get an account id derived from the secret, domain `qvitrn-hybrid-key4`. That derivation is the formula Hybrid-7 and hybrid-9 still use for the account id (`qvitrn-account-seed4`, `qvitrn-account4`). The deployed rows themselves only show register and issue, under one key.

Select it when you are reading where the account formula came from. Do not select it for a new product. You would be issuing on a legacy one-key contract and calling it current. The current governed contracts are Hybrid-7 and hybrid-9, which changed the key domain so a hybrid-4s commitment does not open them.

Build, for reading: `npm run compile:hybrid4s`. The circuit tests run inside `npm run test:circuits`. Guide: `docs/testing/08-hybrid-4s.md`.

## If you build on hybrid-5

Source `contracts/qvitrn-hybrid-5.compact`. Address `8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e`.

Your users get a full asset set and a rotating spend, domain `qvitrn-hybrid-key5`, and then an empty committee. They also get a defect the source itself records: on the deployed circuit, `nft-move`, `sft-move`, and `data-move` do not reject the same account. A self `sft-move` can increase a lot. The file says not to edit that address. hybrid-6 is the new address that added the checks.

Select it never for a new collection. Read it so you can see the bug the next profile closed. Evidence of the calls, including a seed-only recovery transfer, is in `evidence/runs.json`. Guide: `docs/testing/09-hybrid-5.md`.

## If you build on hybrid-6

Source `contracts/qvitrn-hybrid-6.compact`. Address `58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df`.

Your users get the hybrid-5 asset shape with the self-move hole closed, domain `qvitrn-hybrid-key6`, so a hybrid-5 secret does not pay here. Every move rejects the sender as the recipient. `data-set` is minter-only. The commitment rotates. An empty or reused next commitment is refused.

You, the issuer, get nothing after the lock. The committee is empty before issue. Register and an issue of 25 are indexed (run 48319799409). No spend was submitted on this address. Deploy hash `4cb4b47c…`. Lock hash `7dc13e70…`.

Select hybrid-6 only when the product decision is: these rules never change, including on the day lattice verification exists. You cannot install a new verifier. You cannot fix a mistake. You cannot add `exit` later. Holders of a hybrid-6 coin are not holders of a Hybrid-7 coin. Switching them later is a new contract and a new registration, which is the migration this profile chose to refuse.

Build: `npm run compile:hybrid6`. Verify: query the address, committee length 0, and do not cite a spend.

## If you build on Hybrid-7

Source `contracts/qvitrn-hybrid-7.compact`. The rehearsal address is `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`. Your deploy is a new address from that source. Do not send user funds to the rehearsal.

Your users get all of this on one contract:

- Account id from the hybrid-4s formula, key domain `qvitrn-hybrid-key7`. A Mode 1 secret does not open it. A hybrid-9 secret does not open it.
- A spend that checks the Keccak preimage and an Ed25519 signature, then stores a different next commitment. Rotation is in the circuit at the lines that reject an empty next key and a reused key, then `keyHash.insert` the next key. It is not a hybrid-9-only feature.
- Fungible issue and transfer, NFT mint and move, SFT mint and move, data set and data move.
- `exit`. The holder, not the issuer, exits one asset. A fungible exit sets that balance to zero and writes a receipt. NFT, SFT, and data exit lock the named item to an exited sentinel. There is no issuer path that claws it back.

You, the issuer, get a 2-of-3. Two seats can replace every verifier key. The 10 December rehearsal did it. Application hash stayed `7b127b61390e6006f2980588f2af04678172b04c473967f894d988b634eae114`. Balances moved only when a spend was accepted (100, then 90, then 89, then 88). One key was refused, node 136. An empty committee was refused, node 134.

hybrid-7b is not a second product. It is `contracts/qvitrn-hybrid-7b.compact`, the same calls and the same ledger, with one extra witness constraint in `register`, `spend`, and `exit`. The committee inserted it (`00aa4a28…`), a spend worked (`0083f62f…`), and the committee rolled back (`00544789…`). You do not deploy hybrid-7b as its own token. You compile it when you are rehearsing a checker change.

What this profile has that hybrid-9 does not: the `exit` circuit, and a replace-and-rollback that is already a public transaction on the same address as the assets. What it does not force in a script: hybrid-9's deploy gate, which refuses to start unless the committee file says length 3 and threshold 2. You can deploy Hybrid-7 wrong, with one key. Do not. Hand three seats over before the first register, the way the rehearsal did (handoff `00b05da5…`, then the assets, then the swap).

Same profile, other networks, not a replacement of the rehearsal: Preview Step 1 `0e088405…` (run 48933665960) and Preprod `4118b4ae…` (run 49395278106, replace `00c05531…`, rollback `00481510…`).

Select Hybrid-7 when the product needs a holder exit, or when the thing you must show is a checker change that already happened on a live multi-asset contract. A community token, a collection, a lot, and a record can all sit here, and a later lattice verifier is a key insert, not a new coin.

Build:

```sh
npm run compile:hybrid7
node --experimental-strip-types --test \
  scripts/hybrid7-source.test.mjs \
  scripts/hybrid7/governed-lock.test.mjs \
  scripts/claims-check.test.mjs \
  src/mode1/artifact-registry.test.ts
node --experimental-strip-types --test scripts/hybrid7-circuit.test.mjs
```

The circuit test needs Compact. It registers, refuses a wrong secret, issues the maximum `Uint<64>`, refuses one more, refuses an exit to yourself, and accepts an exit that zeroes the balance. `npm test` does not mean this ran. `npm run test:circuits` includes it.

Verify the rehearsal, not your new deploy, at `https://indexer.preview.midnight.network/api/v4/graphql` for address `96da9258…`, replace `00aa4a28aba8baa29da999871e9cf3fb0f6d4fd0c55a18486169fa8a45c6d86ea2`, rollback `005447895a7ad5aff2a661ccde71e130b332aa90ed4246520aeeaa837076e2a3cc`. Evidence `evidence/rehearsal.json`. Run [48614647270](https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270). The longer walk-through is `docs/papers/01-10-december-hybrid-7.md`.

## If you build on hybrid-9

Source `contracts/qvitrn-hybrid-9.compact`. Two evidence addresses. Your deploy is a third address.

Your users get the same four asset calls as Hybrid-7: balance, NFT, lot, record. The spend checks Keccak and Ed25519, refuses an empty or reused next commitment, and stores the next one. Domain `qvitrn-hybrid-key9`. A Hybrid-7 secret does not pay. A hybrid-6 secret does not pay.

They do not get `exit`. The file exports `register` and `spend` only. A holder who wants to leave cannot write the Hybrid-7 receipt on this contract. If that call is the product, you picked the wrong file.

You, the issuer, get a rule the source will not let you skip. `scripts/hybrid9-deploy-gate.mjs` exits 2 unless the committee is length at least 3 and threshold at least 2. An empty committee and a one-key committee are refused before you create a coin. The comment in the source says not to lock this profile empty, and points at hybrid-6 as the counter-example.

What is already on chain, and what is not:

- `9b7d97f6d117a90afef9f1459dae73f994df087150d807585b9b2a300215d93e`. Deploy block 654042. Handoff block 654071, before any issue. Issue of 25 at block 662858 rotated the commitment. Transfer of 10 at block 663828 rotated it again. Minter balance 15, holder balance 10. NFT mint at block 664578. A wrong secret died in the circuit (`pq rejected`) and was never submitted. A replay died at the node, error 244. An expired intent died at the node, error 228. State did not change on any refusal.
- `08bd95c49056b9139f78ef873954e3d40571270f49547ab36dcdbdd6962f701e`. Deploy block 682694. Handoff before any create. Then register-minter, issue, nft-mint, sft-mint, data-set, blocks 682767 through 683114. Minter balance 25. Run [51617196388](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51617196388). This is the envelope. It is not a second copy of the 10 December swap.
- Not an envelope: `a7ea0afe…`, `da73eccf…`, `8f87867a…`. Deploy or handoff only. No creating call.

Select hybrid-9 when you are deploying fresh and the requirements are: rotation, both checks, four asset types, and a committee that must exist before the first coin. You are selecting the profile whose swap procedure has been proved on Hybrid-7 and whose own indexed proof is the rotation, the refusals, and the envelope. When you later change the checker, you do the Hybrid-7 insert: two of three, new verifier, same address, same holders. You do not migrate those holders onto a Hybrid-7 contract. The domains differ. They would have to register again.

Build:

```sh
npm run compile:hybrid9
node scripts/hybrid9-deploy-gate.mjs
# exits 2. Correct.
node scripts/hybrid9-deploy-gate.mjs committee.json
# file is { "length": 3, "threshold": 2 }. Exits 0 only then.
```

Verify both addresses on the Preview indexer. Do not expect `npm run keyof` to print the Mode 1 digest for a hybrid-9 account. If it does, the domain in your client is wrong. The longer walk-through is `docs/papers/02-hybrid-9-rotating-hatch.md`.

## If you build on hybrid-10

Source `contracts/qvitrn-hybrid-10.compact`. Address `0bece586…`.

Your users get a rotating Keccak balance and no Ed25519 check. The account id is the hash alone, domain `qvitrn-hybrid-key10`, account label `qvitrn-account10`. The source says to deploy with a 2-of-3 before any issue. There is no NFT, no lot, no record, and no exit.

Select it when you are demonstrating that the hash can be the whole spend rule. Do not select it for a community token and tell people it has the same authorization as hybrid-9. It does not. Anyone who learns the secret can spend. There is no second signature.

## If you build on token-1, nft-1, or sft-et-1

These are not hybrids. They are single-family contracts. A hybrid secret does not open them. They do not rotate. token-1's `nextSecret` is unused. The spend opens a fixed preimage.

- token-1, `contracts/qvitrn-token-1.compact`. Preview `af84a5e8…`, block 510198. Register, issue, transfer indexed. Burn on that address is not indexed. Preprod `b1a55cdb…` has issue and burn (run 49734027026). `issued` is lifetime minted. Burn does not shrink it. Self-transfer is refused. Balance label `qvitrn-token-1-bal`.
- nft-1, `contracts/qvitrn-nft-1.compact`. Preview `915fdc5d…`, block 510405. One collection. Mint and one transfer. Not a lot.
- sft-et-1, `contracts/qvitrn-sft-et-1.compact`. Preview `33d10e68…`, block 511934. Lots and expressed-term records on one address. Closing a lot is not retiring a record. Retirement is not deletion. The published read left lots at 7, 3, and 4 after the record was retired.

Select one of these when the product is exactly that family and you do not want a governed hatch or a rotating commitment. Select a hybrid when one contract must carry more than one family, or when the checker must be replaceable. Building token-1 does not give you Hybrid-7's swap. Building Hybrid-7 does not close token-1's missing Preview burn.

Build: `npm run compile:token1`, `npm run compile:nft1`, `npm run compile:sftet1`.

## The rows you do not build on

hybrid-1, `7ee02b4c…`. First hash-lock. Issue of 25, then the next secret was lost. The account is frozen. It is the reason every later profile tells you to store the next secret before the proof.

hybrid-2, `926856bd…`. Older formula. Legacy.

Mode 2, `contracts/qvitrn-rev-3.compact`, address `7e676d25…`. The commitment is Compact `persistentHash` under `qvitrn-rev-key3`, not Keccak. A Keccak wallet cannot open it. Published vector `8d050c138f0a1efbbcbdb993ad82ac343eafb95379bf095fa8d5b8f44b764f6b`. Select it only to test that second mode.

Grade 2, `8d15ef41…`. Two officer preimages in one mint, then an empty committee. It is not a company and not a 2-of-3. After the lock there is no hatch.

Grade 1. A name with no contract.

governance-1, fungible-1, nft-auth-1. Preprod suite rows in `evidence/preprod-suite.json`. They show those entry points indexed. They are not a substitute for the Hybrid-7 committee.

The hash-approval gate. A capacity test. Slot 17 fails bit 17. A 64-bit instance has been refused on a node. 128-bit keygen peaked near 9.48 GiB and 256-bit keygen near 14.76 GiB, with no swap. Those are costs of a hash inside a circuit. They are not a committee, not a treasury, and not the account your users hold.

The 24 December old-circuit refusal, `f29d194b…`, run 51592364150. A fresh contract, balance stayed 5, the node rejected the old circuit with error 115. It is a second look at the Hybrid-7 idea. It is not the 10 December rehearsal.

## Recommended

Pick one row for one deployment. Do not stack them. Do not tell holders that a hybrid-9 coin is a Hybrid-7 coin.

**Deploy hybrid-9** when you are starting now and the product is a governed community asset: a balance, and if you need them an NFT, a lot, and a record, with the commitment rotating, and with three seats in place before the first coin. This is the default. The deploy gate is what stops a one-key or an empty committee from shipping. You follow Hybrid-7's insert when the checker has to change. You accept that this file has no `exit`.

**Deploy Hybrid-7** when a holder must be able to exit to a receipt, or when you need the circuit family whose verifier replacement is already on the indexer. Seat 2-of-3 yourself before the first register. The gate script will not do it for you. Rotation is already in this circuit. You are not giving it up by choosing Hybrid-7.

**Deploy hybrid-6** only for a frozen specimen: rotation, self-move closed, no admin, no future lattice insert. Say that in the product, or do not ship it.

**Stay on Mode 1** only to read and extend the published desk and the published `keyOf`. Do not start a new holder community on one maintenance key.

**Deploy token-1, nft-1, or sft-et-1** when you want that one family, a fixed preimage, and no hatch. Do not describe them as the hybrid.

**Do not deploy** hybrid-1, hybrid-2, hybrid-4, hybrid-4s, hybrid-5, Mode 2, or Grade 2 as a new product.

If you already deployed the 10 December Hybrid-7 rehearsal for a real community, leave those holders there. They already have the envelope and the hatch. Do not ask them to move to hybrid-9. A hybrid-9 registration is a different account.

## What your users do, and what you do

A holder does not compile and does not deploy. They keep the seed that derives the current secret and the next one. They do not paste it into a chat, an issue, or a log. On a rotating profile they cannot pay with yesterday's secret. On Hybrid-7 they can exit. On hybrid-9 they cannot. On hybrid-6 nobody, including you, can change the checker under them.

You compile the one source you selected. You deploy a new address. You hand the committee over before any coin, except on hybrid-6 where the handoff is the lock and there is no committee. You keep two of three seats offline from each other if you selected Hybrid-7 or hybrid-9. You do not keep the third in the same file as the first two. You record the public contract address and the public transaction ids. You point people at the indexer, not at a screenshot.

Shared checks, still no transaction:

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git
cd qvitrn-mode1
npm install
npm test
npm run keyof
npm run read-preview
npm run check-evidence
```

`keyOf` must print `ok c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1`. That line is Mode 1. It is how you know the checkout is the published one. It is not the account id of a Hybrid-7 or hybrid-9 user.

Compact 0.37.0 is required before `npm run compile:hybrid7`, `npm run compile:hybrid9`, or `npm run test:circuits`. A green `npm test` does not mean those circuits ran. SETUP.md steps 1 to 7 send nothing. Step 8 sends, with a separate Preview wallet, and it does not spend the rehearsal addresses.

## After a lattice signature exists

The day Compact can verify a lattice signature, or the day the ledger accepts one for maintenance, each deployment behaves like this.

- hybrid-9 and Hybrid-7. Two of three seats insert the new verifier. The address stays. The Keccak account stays. Balances, NFTs, lots, and records stay. The next spend still rotates. Hybrid-7's exit still exists. Holders do not register again. This is the deployment that is still the same business that week.
- Mode 1. The one seat can insert it, if that seat is still honest and still available. There is no second seat.
- hybrid-6, Grade 2, hybrid-5. They cannot insert it. The product ends or you ask every holder to move to a new address.
- token-1, nft-1, sft-et-1. No hybrid hatch. A new checker is a new contract.
- hybrid-10. The hash was already the only spend check. A lattice signature is not what that profile was missing. It was missing a second authorization check on purpose.

That is the selection. The default new deployment is hybrid-9. The deployment with exit, and with the swap already on the indexer, is Hybrid-7. The frozen one is hybrid-6. Everything else is either the compatibility baseline, a single-family contract, or a row you read and do not ship.
