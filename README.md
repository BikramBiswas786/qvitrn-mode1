# Q-VITRN: Keccak-256 preimage and Ed25519 on Midnight Preview

This repository is the reference implementation of the Q-VITRN hybrid token and asset standard. The rule is in [docs/STANDARD.md](./docs/STANDARD.md). A spend is a Keccak-256 secret preimage plus an Ed25519 signature, checked together in one Compact circuit. The preimage is what Shor's algorithm does not recover from the Ed25519 key. The proof is an elliptic-curve zk-SNARK, the signature is classical, and Mode 1's maintenance committee is one key that can replace the verifier keys. The spend is not post-quantum end to end.

## Post-quantum design

1. **The quantum-resistant half is the hash lock.** Each spend has to open a Keccak-256 commitment with a secret preimage. A quantum computer running Shor's algorithm can recover an Ed25519 private key from its public key; it does not recover a hash preimage. Grover's algorithm only speeds up a preimage search, to about 2^128 work for a 256-bit hash. If the Ed25519 key is broken, the account still does not move without the current secret.
2. **The rest of a spend is classical.** The Ed25519 signature, the Compact zk-SNARK (an elliptic-curve proof), and Mode 1's one-key maintenance committee are not post-quantum. A spend is not post-quantum end to end until Midnight replaces its prover.
3. **ML-DSA-65 is not in this contract.** ML-DSA-65 (FIPS 204) is the default signature in the Q-VITRN hub and in its browser signing. Mode 1 does not use it, and nothing verifies ML-DSA on chain, because Compact cannot. A Mode 1 spend carries no ML-DSA signature. `src/mode1/successor.ts` only cuts and seals an ML-DSA-65 key off chain for a future exit.
4. **Migration is additive.** Mode 1 stays as published so its evidence and verifier keys can still be matched. New behavior ships as a new profile ([docs/PROFILE-MATRIX.md](./docs/PROFILE-MATRIX.md)), and Grade 2's empty maintenance committee closes the verifier-key replacement path that Mode 1 keeps.

## Public claim

On Mode 1 (`f125cd8d…`), every spend must pass a Keccak-256 secret preimage and an Ed25519 signature inside the Compact circuit. That is the claim. It is not a claim that the proof, the signature, or the maintenance key is post-quantum.

The durable identity is the Keccak-256 account commitment. Ed25519 is the temporary classical gate on the profiles that still call it. `contracts/qvitrn-exit-1.compact` keeps that commitment and does not call an Ed25519 verify. On Midnight Preview it is `3f2287d297fd78526404362eefdc186b7805797a5b55f13b9e67e80b38f7afbd`, 2-of-3, with the public Keel digest bound (`evidence/exit1-preview.json`). It does not verify ML-DSA. The holder path is [docs/runbooks/when-the-curve-retires.md](./docs/runbooks/when-the-curve-retires.md). A surviving deploy is refused without a 2-of-3 maintenance authority (`scripts/surviving-deploy-gate.mjs`). Hybrid-6 is the explicit locked exception.

What the circuit enforces, and what it only assumes, is one page: [docs/ENFORCES.md](./docs/ENFORCES.md). The specification is [docs/qvitrn-token-1.md](./docs/qvitrn-token-1.md). The exit rule is in [docs/PROFILE-MATRIX.md](./docs/PROFILE-MATRIX.md) and [docs/agility.md](./docs/agility.md).

This is a token and asset contract for **Midnight Preview** where every spend has to pass two checks:

1. **A hash lock.** Each account stores `keyOf = Keccak-256(domain, contract, account, secret)`. To spend, the holder proves they know `secret` (a private input to the proof) and commits to the next one, `nextKey = keyOf(..., nextSecret)`. The commitment rotates on every spend, so a secret opens the account once.
2. **An Ed25519 signature** over the same 13-field intent (chain, contract, account, asset, token, previous state, recipient, data, op, amount, nonce, next key).

Both are asserted inside the Compact circuit (`contracts/qvitrn-hybrid-3.compact`, `register` at line 83, `spend` at line 101). The hash half still holds if someone recovers the Ed25519 key. The proof system does not. Mode 1's one-key maintenance committee sits outside the circuit and can replace the verifier keys. That is the trust anchor of the contract this repo shows. Grade 2 `8d15ef41…` has an empty committee, which closes that replacement. The Grade 2 mint still puts both officers' secrets in the one proof, so the second officer is not a separate control. Both points are on [docs/ENFORCES.md](./docs/ENFORCES.md).

This repo is for review. It has the contracts, an independent `keyOf` checker at `checker/check-keyof.py` (`npm test` runs that file; there is no `independent/keyof_check.py`), the desktop custody library with its tests, a read-only check of the live Preview contracts, and a local build of the desk page. `npm test` runs two halves, 52 then 66 tests, fail 0; without the Compact compiler or `pycryptodome` it skips 5 tests and lists them (SETUP.md). `npm run test:circuits` is not in that count; it needs Compact 0.37.0. **Setup and test steps are in [SETUP.md](./SETUP.md).** Per-model testing guides for every hybrid, Mode and Grade are in [docs/testing/README.md](./docs/testing/README.md). Status: [STATUS.md](./STATUS.md). The enforce-versus-assume page is [docs/ENFORCES.md](./docs/ENFORCES.md). Custody rules and known issues are in [SECURITY.md](./SECURITY.md).

The proposal text is MIP pull request [midnightntwrk/midnight-improvement-proposals#462](https://github.com/midnightntwrk/midnight-improvement-proposals/pull/462) (open, not accepted).

## Cross-Chain L1 Vault Integration (Keel)

A Cardano recovery does not spend a Midnight contract. The link is one hash in Word 9 of the 13-word Mode 1 intent. Word 9 is the `data` field.

`midnightBound = keccak256(pad32(firewallHash) || keelDigest)`.

The live preprod recovery is `02b499a70d0cf236868052aab0477d49c4038c2f920fe10a698b7b94c64b4919`. Its `midnightBound` is `08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4`. Koios confirmed the lock and the recovery. The packed intent hash is `3666b1506686d6fa29fb9afdb8fa170ff7fa0c621b60b6ecef26b6ffa4c5d6ba`. Mode 1 `f125cd8d…` was not edited and was not called. The same 13 words were submitted to a new Preview contract, intent-pin `a44783ba…`, at block 621932. The Cardano check is indexer-attested, not a trustless light client. Receipt: [evidence/unified-crosschain-receipt.json](evidence/unified-crosschain-receipt.json). `npm run check-evidence` stays `found 111, missing 0`.

The same bound is now stored by continuity-pin `ac46d932…` on Midnight Preview, `bind` at block 622900, together with Keel digest `faaffac2…` and the Cardano settlement `d35a603d…`. Midnight stores that hash. It does not move the ADA. Evidence: [evidence/three-gaps-preview.json](evidence/three-gaps-preview.json).

The journal gate is a separate call. `attest` on `qvitrn-zk-bridge` is on Midnight Preview at `d5b269810c1c7cad7d1642bba8a5958e0e30c640dd2baafa75495c6a352a1215` (2-of-3). The indexed call is `4ced07043e92e95cf10aca95042eeaf4e743573b8c1982af0c5ac901dfb49d25`, block 613578, entry point `attest`. It stored that same `midnightBound`, Preprod block hash `56414fd3…`, and journal `f503313e…`. The circuit checks `journal == keccak256(bound || blockHash)` only. It does not verify the RISC Zero receipt, it does not spend Keel, and it is not a light client. Evidence: [evidence/zk-bridge-preview.json](evidence/zk-bridge-preview.json).

The light client is a separate program, `coprocessor/mithril-light`. It asks the Mithril release-preprod aggregator for a v2 block proof and a v2 transaction proof, checks both Merkle proofs, and checks the certificate chain back to the published genesis verification key. The run recorded in [evidence/mithril-light-preprod.json](evidence/mithril-light-preprod.json) accepted recovery `02b499a7…` inside block `56414fd3…` at height 5535995, with certified tip 5548650, depth 12655, which is past `k = 2160`. The journal is the same `f503313e…`. This process does not verify a Praos VRF or a KES signature, Compact does not verify the Mithril certificate, and no existing contract was edited. A reviewer joins that file to the Midnight attest with `node packages/recovery-check/check.mjs` ([packages/recovery-check/README.md](packages/recovery-check/README.md)). The vault bytes are a case file, so a second digest does not require an edit of the checker. The join still does not verify the certificate inside Compact.

## Deployed on Midnight Preview

| Profile | Contract | Source | Indexer reading on 2026-12-06 (IST) |
|---|---|---|---|
| Mode 1 | `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` | `contracts/qvitrn-hybrid-3.compact` | maintenance committee **1** key (length 1, threshold 1); accounts `account-a` (18), `account-user` (7), `user` (0, retired); minter `account-a` |
| Mode 2 (optional) | `7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2` | `contracts/qvitrn-rev-3.compact` | maintenance committee **1** key |
| Grade 2 | `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a` | `contracts/qvitrn-grade2.compact` | maintenance committee **0** (the authority-lock check) |
| hybrid-5 | `8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e` | `contracts/qvitrn-hybrid-5.compact` | committee **0**; register, issue, transfer, nft, sft, data, and a seed-only recovery transfer are in evidence/runs.json |
| Grade 2s | `949d4b7abd0008f71413d4d95c240e061faa168c69a052a4419fd7d29b42e5b6` | prove-run `contracts/qvitrn-grade2s.compact` (not this tree's Grade 2 file) | Deployed, one key, not usable for governance. Length 1, threshold 1, counter 0. Not an immutable lock. No register or mint. The deploy key was not saved. |

Recheck these yourself with `npm run read-preview` (SETUP.md step 5). Mode 1 was deployed with Compact 0.36.1 (`pragma language_version 0.28.0`, run log of job 47347481270); the compiler used for Mode 2 is not recorded in this repo. The files here carry `0.29.0` so they compile with Compact 0.37.0; that pragma line is the only difference from the copies in MIP #462. Grade 2 was deployed with Compact 0.37.0. For Mode 1, the `register` and `spend` verifier keys from compiling `contracts/qvitrn-hybrid-3.compact` with Compact 0.37.0 byte-match the ones stored on `f125cd8d…` (`npm run check-verifier-keys -- mode1`, SETUP.md step 5b). Mode 2 and Grade 2 were not compared.

The desk page from this repo is hosted at both <https://qvitrn-mode1-desk.netlify.app/> and <https://qvitrn-standard.netlify.app/>. They are the same review build. The public evidence for the Preview runs is the indexer transaction hash in [EVIDENCE.md](./EVIDENCE.md), re-checked with `npm run check-evidence` (`found 111, missing 0, other-contract 0, unlisted 0` after run 48319799409). After the hybrid-6 deploy and lock the line was found 109. After run 48249070197 the line was found 107. Tag `preview-phase-2026-12-09` printed found 106. Commit `1efe0e4` printed found 98. Links to the runner logs are labelled private and are not required to check the hashes.

## Layout

```
contracts/            Compact source: Mode 1 (qvitrn-hybrid-3), Mode 2 (qvitrn-rev-3), Grade 2
checker/              check-keyof.py and vectors-hybrid3.json, copied from MIP #462
scripts/keyof.mjs     the same checks in JavaScript (+ keyof.test.mjs)
scripts/read-preview.mjs        read-only indexer check of the three contracts
scripts/midnight-proof-server-check.mjs   refuses a non-loopback proof server, expects 9.0.2 on /version
scripts/qvitrn-desk.mjs         CLI for the custody library (store next secret + sealed backup)
scripts/serve-desk.mjs          serves desk/ on 127.0.0.1 (and forwards /proof-server/* to 127.0.0.1:6300)
scripts/build-desk.mjs          static copy of the desk for hosting (desk-site/)
scripts/check-evidence.mjs      looks up every identifier in evidence/runs.json, prints entryPoint, and flags indexed actions missing from the file
scripts/check-verifier-keys.mjs compares locally compiled verifier keys to a deployed contract
scripts/tester/                 tester spend path: single-wallet run (deploy, lock, one issue, one spend), single register/issue/transfer, guards, custody restore
scripts/evidence-verify.mjs     re-verifies evidence/runs-<date>.json on the indexer (used by check-evidence)
.github/workflows/tester-run.yml  manual Preview run of the single-wallet tester path on a GitHub runner (proof server 9.0.2 on loopback)
evidence/runs.json    transaction identifiers from the Preview run logs
src/mode1/            custody.ts, backup.ts, successor.ts and their tests
desk/                 review build of the desk page (index.html, app.js)
docs/testing/         per-model testing guides (hybrid-1 to hybrid-4s, Modes, Grades)
```

## Limits

- **Preview only.** Nothing here is on mainnet. Do not use real funds.
- **The Compact proof is an elliptic-curve zk-SNARK.** End-to-end, a spend is not post-quantum until Midnight replaces its prover. The Ed25519 half is classical.
- **No ML-DSA check on chain.** Compact cannot verify ML-DSA-65. `successor.ts` cuts and seals an ML-DSA-65 key off chain for a future exit; the contract does not check it.
- **Authority lock is checked on Grade 2.** Contract `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a` has maintenance committee length 0 (threshold 1, counter 1), as `npm run read-preview` shows. An empty committee cannot sign a verifier-key replacement.
- **Mode 1 source is a compatibility baseline, not the end of the standard.** `f125cd8d…` and `contracts/qvitrn-hybrid-3.compact` stay as published so a reviewer can still match the indexed transactions and the verifier keys. The next behavior is a new profile (`qvitrn-rev-3`, Grade 2, `qvitrn-token-1`, `qvitrn-hybrid-4`, `qvitrn-hybrid-4s`), not a silent edit of Mode 1. The map is [docs/PROFILE-MATRIX.md](./docs/PROFILE-MATRIX.md). Reviewer walkthroughs for the other surfaces: [mode2](https://github.com/BikramBiswas786/qvitrn-mode2/blob/main/SETUP.md), [grade2](https://github.com/BikramBiswas786/qvitrn-grade2/blob/main/SETUP.md), [grade1](https://github.com/BikramBiswas786/qvitrn-grade1/blob/main/SETUP.md), [hybrid](https://github.com/BikramBiswas786/qvitrn-hybrid/blob/main/SETUP.md). Every command, not a single one, is in [docs/COMMUNITY.md](./docs/COMMUNITY.md). Per-model guides: [docs/testing/](./docs/testing/). `npm run hybrid4:deploy-gate` exits 2 on purpose.
- **Grade 2 mint trust assumption.** Circuit `mint` in `contracts/qvitrn-grade2.compact` (line 203) opens both officers in the same proof: officer A through witnesses `pqSecret()` / `nextSecret()`, officer B through `officerBSecret()` / `officerBNext()` (lines 236–237), and checks both Ed25519 signatures over the shared mint intent (lines 260–261). The circuit requires both preimages and both signatures in that one proof. It does not check that the two officers are distinct parties, or that their secrets were held separately before the proof was built. The party who builds the mint proof holds both officers' current secrets. That is a trust assumption, not something the circuit enforces.
- **Phones cannot prove a Mode 1 spend.** The spend proving key is about 529 MiB (553,678,623 bytes on the 5 Dec 2026 run). Proofs ran on an 8 GB GitHub runner with 10 GB of added swap. A separate hash-only circuit measured 412 MiB peak in the proof server; it is a different profile, not Mode 1, and was not run on a phone.
- **The desktop sender is step 8.** `scripts/tester/` uses `src/mode1/custody.ts` store-first for register and every spend. One fee wallet pays the fees. `npm run check-evidence` exits 1 unless that record says `feeWallets: 1` and `token` is `fungible`. The indexed Preview spends are in [EVIDENCE.md](./EVIDENCE.md).
- **Not audited.**

## Desk page

Both hosted URLs serve this page (deploy `6b14f1b9` on qvitrn-standard, 6 December 2026). It only shows what it does:

- Send stays disabled and says it is not built. The page does not prove, sign or submit.
- It holds no secret. There is no `localStorage` copy and no backup download.
- The keyOf checker uses the published vector inputs (`f125cd8d…`, `account-a`, `0x07…`) and computes the refusal lines.
- Balance is not read on the page. `npm run read-preview` does that.
- The sample is described as a sample.
- `@noble/hashes` is served from `vendor/` instead of a CDN.

## License

No license has been chosen yet. The source repositories have none. Until one is added, all rights are reserved by the author.
