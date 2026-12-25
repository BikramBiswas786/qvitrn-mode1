# The 10 December Hybrid-7

A builder's paper. What the rehearsal proved, who should use it, and how to build, test, and verify it without touching any other profile.

Date of the rehearsal: 10 December 2026. Network: Midnight Preview. This paper is about one contract. It does not retire hybrid-6, hybrid-9, token-1, nft-1, or sft-et-1. Those stay their own choices.

## What was proved

On Preview contract `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a` a 2-of-3 committee replaced every verifier key, a later spend still moved value, and the same committee rolled the keys back. The contract address did not change. The application hash stayed `7b127b61390e6006f2980588f2af04678172b04c473967f894d988b634eae114`. Balances moved only when a spend was accepted.

Before the swap, the same address had already done the asset work people actually ship: register a minter, register a holder, issue, transfer, mint an NFT, mint a semi-fungible lot, and set a data record.

That is the migration shield in one sentence. The holder records live on the contract. The checker is a key the committee can change. A later lattice verifier, when Compact can check one, is another key insert of the same kind. It is not a new token and not a new list of holders.

Evidence: `evidence/rehearsal.json`. GitHub Actions run [48614647270](https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270). Deploy transaction `00622761937470d35f94078327d0fab008626092020e73b14f66fd69597cbee925`, block 484487. Handoff `00b05da55c4fc903c7e2366ae3196dc1df256f0b41aafb564aecebdbeb5d70fd97`.

Two later rows are the same profile on other networks or other addresses. They do not replace this rehearsal.

| Row | Address | What it adds |
|---|---|---|
| Preview rehearsal | `96da9258…` | Envelope, then replace and rollback. The 10 December record. |
| Preview Step 1 | `0e08840588ea01fd61bbefbdcf12ecbf36d99f2a793808f588cde05f93af2659` | Run 48933665960, attempt 2. Governed replace and rollback again. Approval registry `cb7e2176…` stores a hash. `enforcesVerifierKey` is false. It does not insert a verifier key. |
| Preprod | `4118b4ae33b7092e817143d19490154e5f6f893f31ba1b0fc2c0dcdc0a446d4d` | Run 49395278106. Replace `00c05531…`, rollback `00481510…`. Balances preserved. Testnet, not mainnet. |

## Hybrid-7 and hybrid-7b are one profile

Source of the original circuit: `contracts/qvitrn-hybrid-7.compact`.

Source of the variant: `contracts/qvitrn-hybrid-7b.compact`.

hybrid-7b is not a second token and not a second address. It is the verifier the committee inserted, then removed. Same call names. Same ledger layout. The rehearsal measured one extra witness constraint in `register`, `spend`, and `exit`. Circuit digests, so a reviewer can see they are not the same file:

| Circuit | hybrid-7 | hybrid-7b |
|---|---|---|
| register | `e88e2c69…` | `fd1f2028…` |
| spend | `1098de3b…` | `842ad806…` |
| exit | `2c29546f…` | `b1ccf1e4…` |

After replace, the client followed hybrid-7b. After rollback, the client followed hybrid-7. The old spend artifacts failed in the client (`ZKArtifactNotFoundError`). That failure is not a node rejection. The node rejections in this rehearsal are the ones below.

## Who should build on it

Use Hybrid-7 when the product is more than a balance and the issuer must be able to change the checker later.

- A community token plus a collection, a lot, and a record, on one address.
- An issuer who refuses to snapshot holders and airdrop a new coin when Midnight ships a new proof system or a lattice signature check.
- A team that wants the upgrade already demonstrated, not only described.

Do not use Hybrid-7 for these jobs:

- You need a different key domain. hybrid-9 uses `qvitrn-hybrid-key9`. Hybrid-7 uses `qvitrn-hybrid-key7`. Both rotate. A Hybrid-7 commitment does not spend hybrid-9. Pick hybrid-9 when you also want the deploy gate that refuses a one-key or empty committee before the first coin, and you do not need the `exit` circuit. Hybrid-7 has `exit`. hybrid-9 does not.
- You want the rules frozen forever. That is hybrid-6, empty committee, and it cannot take this hatch.
- You want one asset family with its own versioned contract. That is token-1, nft-1, or sft-et-1.
- You want a hash-only spend with no Ed25519 gate. That is hybrid-10.

The 10 December contract already has both pieces people later asked for separately: the asset envelope and the hatch. Choosing it does not leave you behind hybrid-9. hybrid-9 adds rotation of the commitment. It does not add the first envelope, and it does not add the first swap.

## How the account and the gate work

The holder id is Keccak-256 of a profile domain and a secret. The secret is a witness. It is not stored. That hash is the part that does not have to change when the signature algorithm changes. Shor's algorithm recovers discrete-log keys. It does not invert Keccak-256.

The spend also checks an Ed25519 signature over the intent. Compact 0.37.0 can verify that signature inside the circuit. It cannot yet verify ML-DSA or SLH-DSA. So the durable name is the hash, and the gate you can check today is Ed25519. When a lattice check exists in Compact, the committee inserts that verifier. Holders keep the same commitment.

Custody rule, if you ever spend on a profile that stores a next secret: write the next secret down before you broadcast. If that write fails, do not send. There is no issuer restore of a lost next secret.

## What the envelope did, in order

All of these are on `96da9258…`, before the verifier swap.

| Call | Transaction |
|---|---|
| register minter | `002eb5b94bddf5500abc4e92233f402f2adf2f24393ed7bd868fb317754de7d271` |
| register holder | `00cecb08d26beac0afc3a55e7d744bf6d0766f5696296ecda2ea137f03f6ce091f` |
| issue | `0021faa08dedaaf315b600547e26caf7f40035eb420a5be167f16f4fa1f547e273` |
| transfer | `00e2905a59ab1e0e135a7d66123b4b69725a499c48f7f803bd4df0fc74088283e5` |
| nft-mint | `0006c1b2aafc68f4859de988514fd220cd1cce3736373e916c1a07f72266aa7bc0` |
| sft-mint | `000057bfe012fac0c545d55688e035ac6e08ef70bce4ec219ec6b9286c317b8750` |
| data-set | `002925b8915c4832299ec0955b86099b89a8711ce9843d80b989451169a37d63f0` |

Account ids recorded on that baseline: `d4f3914a749cba772b944a75b7e155e570a452536aded27702f9b04e74aa4318` and `18ae28a89a479f4cc26493ccb82ad089472443c67e18f4e552c8ab0e8ce051d2`.

Two further transfers landed after the checker changed, which is the point of the rehearsal:

| When | Call | Transaction |
|---|---|---|
| After replace, new artifacts | transfer | `0083f62fcc0690c5698ba99f8fec16cc4d9190cfe7df261a81825fe2cfc3bfc06d` |
| After rollback, original artifacts | transfer | `0092703c4e79c1c1c6709a3ff4d2d66934d757d6c4b450caf3d78ffb639ef6c501` |

Balances on this address moved 100, then 90, then 89, then 88, and only because those spends were accepted. The swap itself did not reset them.

## How the hatch was tested

| Step | Result | Public id |
|---|---|---|
| Replace all verifier keys | Included. Client followed hybrid-7b. | `00aa4a28aba8baa29da999871e9cf3fb0f6d4fd0c55a18486169fa8a45c6d86ea2` |
| Application hash after replace | Unchanged. | `7b127b61…` |
| Rollback | Included. State from the replaced period still there. | `005447895a7ad5aff2a661ccde71e130b332aa90ed4246520aeeaa837076e2a3cc` |
| Authority rotation | Three seats, threshold 2, counter 4. | `00da1ac12ad1c01da5b408f3ff8847299863f6a2ce83257355a4802cef276c56c6` |
| One-key committee | Node refused. Not included. | Custom error 136 |
| Empty committee | Node refused. Not included. Contrast address `ac1a5846…`. | Custom error 134. Lock tx `0079acdb…` |

136 means one signature is not enough to install a verifier. 134 means an empty committee cannot install one either. Both refusals are the hatch working, not the hatch failing.

The committee signatures that authorize `VerifierKeyInsert` are classical Schnorr, because that is what the ledger accepts today. The hatch does not claim those three seats are lattice keys. It claims the seat exists, so the lattice key can be installed later without rewriting holder state.

## Build it

Requirements: Node.js 22.6 or newer, git, and Compact 0.37.0 if you compile. No seed is required for anything in this section. Do not paste a seed, a preimage, or a passphrase into a chat, an issue, or a log.

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git
cd qvitrn-mode1
npm install
```

Compile the circuit you mean to read. `--skip-zk` type-checks. It does not produce a proof.

```sh
npm run compile:hybrid7
```

That writes `managed/hybrid7`. The variant is the other file, `contracts/qvitrn-hybrid-7b.compact`. Compile it only when you are reproducing the swap, and keep the two artifact sets apart. The client selects artifacts by verifier-key hash. An unknown hash stops. That is the behavior under test in `src/mode1/artifact-registry.test.ts`.

A new deployment is a new address. Do not try to patch `96da9258…`. Deployed bytecode does not grow new calls.

If you deploy your own copy, hand maintenance to three Schnorr seats at threshold two before the first creating call. One key will be refused (136). An empty committee will be refused when you later try to swap (134), and you will have locked yourself out of the upgrade this profile exists to provide.

## Test it

These commands send nothing.

```sh
node --experimental-strip-types --test \
  scripts/hybrid7-source.test.mjs \
  scripts/hybrid7/governed-lock.test.mjs \
  scripts/claims-check.test.mjs \
  src/mode1/artifact-registry.test.ts
node scripts/claims-check.mjs
```

What each file is for:

- `hybrid7-source.test.mjs` reads the source. It checks the account-id domains, that hybrid-6 is a different file, the spend guards, the unused reserved maps, and the exit circuit.
- `hybrid7/governed-lock.test.mjs` checks the 2-of-3 rule, the explicit immutable-lock option, and that the hybrid-6 address is refused as a substitute. Keys generated inside the test stay in the process.
- `artifact-registry.test.ts` checks that the client follows the verifier hash, and that one-key, 2-of-2, and immutable authorities warn.
- `claims-check.mjs` checks that the evidence text does not claim a result the files do not contain.

The circuit test is local and needs a compile of `contracts/qvitrn-hybrid-7.compact`:

```sh
# after Compact is installed
node --experimental-strip-types --test scripts/hybrid7-circuit.test.mjs
```

That test registers, refuses a wrong `secret0` at register, issues `2^64 - 1`, and refuses one more unit. Compact reports the overflow as a failed `Uint<64>` cast. It then refuses an exit aimed at the holder's own account, and accepts an exit that sets the fungible balance to 0 and writes a receipt. `reserved` and `sigKeyHash` stay empty.

`npm test` is the whole-repo offline suite. `npm run test:circuits` is the circuit suite and includes `scripts/hybrid7-circuit.test.mjs`. A green `npm test` does not mean the circuits ran.

Full path with no transaction: [SETUP.md](https://github.com/BikramBiswas786/qvitrn-mode1/blob/main/SETUP.md) steps 1 to 7. Step 8 is the only step that sends, and it is a separate Preview wallet. This paper does not ask you to run it against `96da9258…`.

## Verify it

Read-only. The indexer is `https://indexer.preview.midnight.network/api/v4/graphql`.

```sh
npm run read-preview
npm run check-evidence
```

`check-evidence` re-reads the evidence index. Read the last line. An older "found 80" or "found 111" line is not a new run.

To read this contract yourself:

```bash
curl -s https://indexer.preview.midnight.network/api/v4/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"query($a: HexEncoded!){ contract(address:$a){ address } }","variables":{"a":"96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a"}}'
```

Then search the same indexer for the transaction ids in the tables above. A pass is: the address exists, the replace tx exists, the rollback tx exists, and a spend tx exists on both sides of the swap. The application hash in `evidence/rehearsal.json` is `7b127b61…` before and after.

Preserved copy of the evidence file, SHA-256: `0df66c023910d3cbfbe84283e486e2928e85c315842208ac2a11e9110de12769`.

Desk, still no send unless you turn a separate Preview step on: <https://qvitrn-mode1-desk.netlify.app/>. Locally, `npm run desk`, then `http://127.0.0.1:8080/`.

## What a builder keeps when the curve is replaced

If Midnight or Compact later verifies a lattice signature at the consensus layer or inside a circuit, a Hybrid-7 issuer does this:

1. Two of the three seats sign a `VerifierKeyInsert` for the new checker.
2. Holders keep the same Keccak account ids.
3. Fungible balances, NFT owners, lots, and data records stay on `96da9258…` or on the issuer's own Hybrid-7 address.
4. The receipt and the call names do not have to be reissued to the community.

What the issuer cannot do: edit this bytecode to add hybrid-9's rotation, or point a Hybrid-7 wallet secret at a hybrid-9 contract. Those are different deployments. What an empty-committee contract cannot do: step 1. hybrid-6 stays locked. That was its design.

## Limits, stated once

No ML-DSA check in this circuit. No claim that the Compact proof is a lattice proof. The proof is an elliptic-curve zk-SNARK. No third-party audit. No mainnet transaction. The 8 December 2026 note at `docs/review/island-ghost-2026-12-08.md` is not an audit opinion. Updating this paper does not accept MIP #462.

The thing that is already true, and that a reviewer can re-read: a governed Midnight contract carried four asset families, changed its verifier, spent, and changed it back, without a new address and without a new holder list.
