# Every other Q-VITRN profile

How to choose, build, test, and verify each contract that is not the 10 December Hybrid-7 rehearsal and not the hybrid-9 pair.

Those two have their own papers:

- `docs/papers/01-10-december-hybrid-7.md`
- `docs/papers/02-hybrid-9-rotating-hatch.md`

A result on one row does not qualify another row. Historical source is not edited to grow a later feature. A new behavior is a new address.

Repo: <https://github.com/BikramBiswas786/qvitrn-mode1>. Start for every row:

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git
cd qvitrn-mode1
npm install
npm test
npm run keyof
npm run read-preview
npm run check-evidence
```

`npm run keyof` must print `ok c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1`. That is the Mode 1 published digest. Other profiles must not print it for their own accounts.

`npm test` sends nothing. `npm run test:circuits` is separate and needs Compact 0.37.0. A green unit run does not mean a circuit ran. `npm run check-evidence` : read the last line, not an older "found 111".

Never paste a seed, a preimage, or a passphrase into a chat, an issue, or a log. Preview and Preprod tokens are test tokens. No row here is mainnet.

Indexer, Preview:

```bash
curl -s https://indexer.preview.midnight.network/api/v4/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"query($a: HexEncoded!){ contract(address:$a){ address } }","variables":{"a":"ADDRESS"}}'
```

Replace `ADDRESS`. A missing address is a fail.

---

## hybrid-1

Address: `7ee02b4c8dc1cd5df5f29e54e876df88c5be576254bcd865ff49f66ad6c23320`.

What it is. The first Preview hash-lock. Register at block 377172. Issue of 25 at block 377189. The commitment rotated. The next preimage was not kept. The account is locked.

Use it for nothing new. Read it to see why later profiles derive secrets from a seed and write the next secret down before a proof.

Build. Do not compile it into a product.

Test and verify. It is not in the evidence index, so `read-preview` will not list it. Query the address above. Confirm it exists. Do not expect a spend.

Guide: `docs/testing/01-hybrid-1.md`.

## hybrid-2

Address: `926856bd…`.

What it is. An older full asset set, older commitment formula. In the evidence index as legacy.

Use it as history. Do not deploy a new one. Do not treat its formula as Mode 1 or as hybrid-9.

Build. No new compile target for a product.

Test and verify. `npm run read-preview` and the evidence index. Guide: `docs/testing/02-hybrid-2.md`.

## Mode 1, which is hybrid-3

Address: `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c`.

Source: `contracts/qvitrn-hybrid-3.compact`.

What it is. The compatibility baseline. Keccak domain `qvitrn-hybrid-key3` plus an Ed25519 check. Maintenance committee length is 1. The published `keyOf` above belongs to this profile.

Use it when a wallet or a review already speaks Mode 1 and you are checking that the baseline still reads. Do not use it as the upgrade seat. One key cannot do what Hybrid-7's 2-of-3 did. Do not describe it as an edit that became hybrid-9.

Build.

```sh
npm run compile:mode1
```

That is `compact compile --skip-zk` into `managed/mode1`. Keys, only if you mean to prove: `npm run compile:mode1:keys`.

Test. `npm test`, `npm run keyof`, and `docs/testing/03-hybrid-3-mode-1.md`. The desk reads this profile: <https://qvitrn-mode1-desk.netlify.app/> and `npm run desk`.

Verify. `npm run read-preview` must show this address. SETUP.md steps 1 to 7 send nothing. Step 8 deploys a fresh Mode 1 and does not touch `f125cd8d…`.

Limit. One-key committee. Known. Not the hatch.

## Mode 2, which is rev-3

Address: `7e676d25…`.

Source: `contracts/qvitrn-rev-3.compact`.

What it is. A second spend shape. Commitment is Compact `persistentHash` under `qvitrn-rev-key3`. Published vector SHA-256 `8d050c138f0a1efbbcbdb993ad82ac343eafb95379bf095fa8d5b8f44b764f6b`.

Use it only when you are testing that optional second mode. It is not Keccak. It is not a Mode 1 upgrade. A Keccak account does not open it.

Build. `npm run compile:mode2`.

Test and verify. `docs/testing/04-mode-2.md`. Recompute the published vector. Do not expect `keyOf` to match Mode 1.

## Grade 2

Address: `8d15ef41…`.

Source: `contracts/qvitrn-grade2.compact`.

What it is. Two officer preimages inside one mint proof, then an empty committee. It is a rule about who must show up at mint. It is not dual control in the institutional sense, and it is not a firm.

Use it as the contrast to a 2-of-3 hatch. Empty committee means no later verifier insert.

Build. `npm run compile:grade2`.

Test and verify. `docs/testing/06-grade-2.md`. Read the address. Committee length 0 is the expected lock, not a bug in the reader.

Grade 1 is a reserved name. No contract. Do not invent one. `docs/testing/05-grade-1.md`.

## hybrid-4

Source: `contracts/qvitrn-hybrid-4.compact`. No address. Never deployed.

What it is. A draft that tried to derive the account id from caller-supplied Ed25519 key bytes. Compact 0.37.0 refuses to serialize `Curve25519Point`. A circuit cannot prove that caller-supplied bytes are the point it just verified. Deploying it would leave the account and the key unbound.

Use it as a stop sign.

Build and test.

```sh
npm run hybrid4:deploy-gate
```

Exit code 2 is the pass. `npm run compile:hybrid4` should fail with the serialization error. Guide: `docs/testing/07-hybrid-4.md`.

Do not ship a workaround that skips the bind.

## hybrid-4s

Addresses: `ca9d320d…` and `36b1f29b…`.

Source: `contracts/qvitrn-hybrid-4s.compact`.

What it is. Register and issue. The account id comes from the secret. One-key committee. This formula is what Hybrid-7 still uses for the account id. hybrid-4s itself is legacy, not the current profile to deploy.

Use it when you are tracing where the account formula came from. Do not start a new product on it.

Build. `npm run compile:hybrid4s`.

Test. `scripts/hybrid4s-negative.test.mjs` and `scripts/hybrid4s-circuit.test.mjs` run inside `npm run test:circuits`. Guide: `docs/testing/08-hybrid-4s.md`.

Verify. Both addresses are in the evidence index. Register and issue only. Not a Hybrid-7 swap.

## hybrid-5

Address: `8b6b569d…`.

Source: `contracts/qvitrn-hybrid-5.compact`. Not edited.

What it is. Same account id as hybrid-4s, plus a scheme word. Empty committee. Deploy, lock, register, issue, transfer, nft, sft, data, and one seed-only recovery are in `evidence/runs.json`.

The defect, still open: `nft-move`, `sft-move`, and `data-move` do not reject the same account. A self `sft-move` can increase a lot. That is why hybrid-6 exists. Do not "fix" hybrid-5 in place. A fix is a new contract, and hybrid-6 is that contract.

Use it only to re-read the defect. Do not issue a new collection on it.

Build. `npm run compile:hybrid5`, for reading. Guide: `docs/testing/09-hybrid-5.md`.

Verify. Evidence index and `evidence/runs.json`. Confirm the self-move note is still the note. Do not describe hybrid-6 as a patch of this address.

## hybrid-6

Address: `58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df`.

Source: `contracts/qvitrn-hybrid-6.compact`.

What it is. The locked rotating profile. Empty committee before issue. Register and issue of 25 are indexed (run 48319799409). No spend was submitted. Deploy hash `4cb4b47cd2455a25ab7aba68c01fc3070e3d6a0e06b68eaad0d36e59aa3f0774`. Lock hash `7dc13e70a98873b18dc225283f197071066ad3ea8b45df1aecefaab2ebfb4e61`.

The rule, so it is not confused with hybrid-9: it opens the current commitment and a different next one, checks Ed25519 over the intent, then stores the next commitment. An empty or reused next commitment is refused. Every move rejects the sender as the recipient. `data-set` is minter-only.

Use it when the product must rotate and must never have an admin again. Do not use it if you want a lattice verifier later. There is no seat. Hybrid-7's rehearsal refused an empty committee with node 134 for that reason. This address is the choice to be that empty committee.

Build. `npm run compile:hybrid6`. Circuit test: `scripts/hybrid6-circuit.test.mjs` inside `npm run test:circuits`.

Verify. Query the full address. Committee length 0. Do not cite a spend. There isn't one in the published record.

## hybrid-7b

Not its own deployment.

Source: `contracts/qvitrn-hybrid-7b.compact`.

What it is. The variant verifier inserted into `96da9258…` and then rolled back. Same profile, same calls, one extra witness constraint. The paper `docs/papers/01-10-december-hybrid-7.md` is the build guide. Do not deploy hybrid-7b as a new token. Do not call it hybrid-9.

## hybrid-10

Address: `0bece586…`. Evidence: `evidence/hybrid10-preview.json`. There is also `evidence/hybrid10b-preview.json`.

What it is. Hash-only rotation. No Ed25519 gate. It shows a commitment moving without the signature check.

Use it as a demonstration that the hash can be the whole spend rule. Do not use it as a cover for a hybrid coin, and do not tell a holder it has the same authorization as hybrid-9. hybrid-9 checks both. hybrid-10 checks the hash.

Build. Read the evidence file and the source before you compile anything. Do not point a Hybrid-7 or hybrid-9 wallet at it.

Verify. Query `0bece586…` on the Preview indexer. Read the evidence file's own claims. Do not import Hybrid-7 balances into the story.

## token-1

Preview: `af84a5e83ee804e6d8c78bb1aa0f7ed7c8a7ac395c39ec014ba6ad620c6533ef`, deploy block 510198.

Preprod: `b1a55cdb…`, run 49734027026. Issue and burn indexed there.

Source: `contracts/qvitrn-token-1.compact`.

What it is. One fungible family. Version 1. Register, issue, and transfer are indexed on the Preview address. The constructor network word is `preview` on that address and `preprod` on the other. The verifier word is `ed25519`.

`nextSecret` is unused. This token does not rotate. `issued` is lifetime minted. Burn does not reduce `issued` and does not free cap. Burn reduces the sender's balance only. A self-transfer is refused. The recipient must already be registered. A zero amount is refused. The balance label is `qvitrn-token-1-bal`.

Use it for a single fungible token with those rules. Do not cite it as Hybrid-7, and do not cite Hybrid-7's NFT mint as a token-1 result.

The open item: Preview burn on `af84a5e8…` is not indexed. A side probe on a fresh contract `01918bdf…` indexed a burn at block 514611 (`evidence/side-probe-token1.json`). That probe does not close the original address.

Build. `npm run compile:token1`. Vectors: `scripts/token1-vectors.test.mjs` inside `npm run test:circuits`.

Verify. Query both addresses. On Preview, expect register, issue, transfer, and no burn. On Preprod, expect issue and burn. Do not mix the blocks.

## nft-1

Preview: `915fdc5da9c2d5f7497e352507e90b699554a5526553d576e37c2cb3209145b0`, deploy block 510405. Mint and one transfer indexed.

Preprod: `eafe1b44…`, run 49734027026.

Source: `contracts/qvitrn-nft-1.compact`.

What it is. One collection. Not an SFT. Not an expressed term. Not token-1.

Use it when the product is a collection and you want that family alone.

Build. `npm run compile:nft1`. Vectors: `scripts/nft-1-vectors.test.mjs`.

Verify. Query the Preview address and confirm mint and one transfer. Do not read an SFT quantity off this contract.

## sft-et-1

Preview: `33d10e687610a82af42fa7d8e8ac1d2ea97f661f82698fb51379201a49e867fb`, deploy block 511934.

Preprod: `2956a31a…`, run 49734027026.

Source: `contracts/qvitrn-sft-et-1.compact`.

What it is. Two families on one address, still not a hybrid envelope. Semi-fungible lots, and expressed-term records. SFT close and ET retire are both indexed. They are not the same operation. An SFT result does not qualify ET. An ET result does not qualify an SFT mint.

Retirement of a record is not deletion. On the published Preview read, lots stayed 7, 3, and 4 after the record was retired.

Use it for inventory plus a certificate or a lot's terms. Use Hybrid-7 or the hybrid-9 envelope when you also need the hatch and the other families on the governed contract.

Build. `npm run compile:sftet1`. Vectors: `scripts/sft-et-1-vectors.test.mjs`.

Verify. Query `33d10e68…`. Read SFT rows and ET rows as separate tables in the evidence. Do not collapse them.

## fungible-1, nft-auth-1, governance-1

These are Preprod suite rows in `evidence/preprod-suite.json`, run 49734027026, plus local experiments.

- fungible-1, Preprod `acd5bc20…`, burn indexed. Source `contracts/qvitrn-fungible-1.compact`. Build: `npm run compile:fungible1`.
- nft-auth-1, Preprod `74c7bd3e…`, grant indexed. Build: `npm run compile:nftauth1`.
- governance-1, Preprod `2b463b81…`, lock indexed. Local source `contracts/qvitrn-governance-1.compact`. Two keys are not an institution. This is not the Hybrid-7 committee.

Use them as suite evidence that those entry points indexed on Preprod. Do not promote them to the hybrid standard, and do not replace Hybrid-7's 2-of-3 story with governance-1.

Test. The matching `*-vectors.test.mjs` files run under `npm run test:circuits`.

## Hash-approval gate

Not a profile to issue a coin on.

`evidence/hash-approval-gate.json` and `evidence/hash-approval-gate-64.json`.

What it is. A capacity test of a Lamport-style Keccak check inside a Compact circuit. Slot 17 fails bit 17. Slot 31 fails bit 31. A 64-bit instance has been refused on a node. 128-bit and 256-bit keygen were measured (about 9.48 GiB and 14.76 GiB peak, no swap). Those sizes are not submitted proofs of a 128-bit or 256-bit gate.

Use it when you are talking to Compact about what a hash check costs. Do not use a 32-bit or 64-bit gate as a committee, as a treasury, or as the thing you tell a holder is their post-quantum account. The account is the Keccak commitment on Hybrid-7, hybrid-6, or hybrid-9. This gate does not authorize `VerifierKeyInsert`.

## Old-circuit refusal, 24 December

Address: `f29d194b6301264766f25e8279900ea9570406e1fcbf902a6aa21c38c965251b`.

Evidence: `evidence/old-circuit-node-refusal.json`. Run [51592364150](https://github.com/BikramBiswas786/qvitrn-mode1/actions/runs/51592364150).

What it is. A fresh contract. Ed25519 pay of 5 at block 681214. A Keccak pay verifier inserted at block 681240. Balance stayed 5. The saved old circuit was refused by the node: `Invalid Transaction: Custom error: 115`. Three Schnorr seats, threshold 2.

Use it as a second observation of the Hybrid-7 idea: swap, balance stays, old circuit dies, and this time the node is the one that says no. It is not the 10 December rehearsal and not hybrid-7b.

Verify. Query `f29d194b…`. Balance still 5. Error text must be 115, not a client-side missing artifact.

## Preprod Hybrid-7

Address: `4118b4ae33b7092e817143d19490154e5f6f893f31ba1b0fc2c0dcdc0a446d4d`.

Run 49395278106. Replace `00c05531…`. Rollback `00481510…`. Balances preserved.

Use it when a reviewer asks whether the hatch was only a Preview story. It is the same profile on Midnight Preprod. It is still not mainnet. The circuit word on some of the asset sources is `preprod` there and `preview` on the Preview deploys. Do not send a Preview transaction to a Preprod address.

The rest of the Preprod suite is run 49734027026: token-1 burn, nft-1, sft-et-1, fungible-1, nft-auth-1, governance-1. Evidence `evidence/preprod-suite.json`.

## How a newcomer picks in one minute

| You need | Open this | Do not open |
|---|---|---|
| The wallet baseline and `keyOf` | Mode 1 `f125cd8d…` | hybrid-9 |
| Four assets and a swap that already happened | Hybrid-7 paper, `96da9258…` | hybrid-6 |
| Rotation and a 2-of-3 before the first coin | hybrid-9 paper | Mode 1 |
| Rotation and no admin, ever | hybrid-6 `58cd0ce8…` | Hybrid-7 |
| One fungible token that does not rotate | token-1 | Hybrid-7 |
| One collection | nft-1 | sft-et-1 |
| Lots and a record that can retire | sft-et-1 | nft-1 |
| A hash moving with no signature | hybrid-10 | hybrid-9 |
| A draft that must not deploy | hybrid-4, gate exit 2 | any production script |
| The cost of a hash inside a circuit | the hash-approval files | a holder-facing token |

## What you tell a user who will only read one paragraph

Q-VITRN names a holder by a Keccak-256 commitment, which a later change of signature algorithm does not have to rename. Where the product needs to survive that change, the contract is seated with three keys at threshold two before the first coin, and those two keys install the new checker. Hybrid-7 is the contract that already did the asset calls and the swap. hybrid-9 is the contract that also rotates the commitment. The other rows are other products. None of them is a patch of the others. None of them is mainnet. All of the public ones can be re-read on an indexer with the commands in this file.
