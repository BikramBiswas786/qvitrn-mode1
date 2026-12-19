# Community developer walkthrough

Midnight Preview only. No real funds. No mainnet. This is the working prototype a developer can clone today. It is not an independent audit and it is not a funding certificate.

Run every command. Do not stop after the first one.

## 0. Tools

```sh
git --version
node --version          # 22.6 or newer
npm --version
compact compile --version   # 0.37.0 (60d8bf030 2026-12-01), only for the compile commands
```

## 1. Clone and install

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git
cd qvitrn-mode1
npm install
```

## 2. Tests, key vector, live chain, evidence

```sh
npm test
npm run keyof
npm run read-preview
npm run check-evidence
```

Re-run 7 December 2026 (IST), commit `5d062bb`:

- `npm test` on that date: 25 pass, then 67 pass, fail 0. Commit `1efe0e4` (9 December 2026, Node v22.23.3) was 22 pass, then 52 pass (74). An earlier line on this integration was 26 pass, then 63 pass (89). This run is 29 pass, then 63 pass (92). `npm run test:circuits` is separate and was not run.
- `npm run keyof`: `ok c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1` and five `refused` lines
- Python checker: `python3 checker/check-keyof.py` after `pip install -r checker/requirements.txt`. That is the path `npm test` runs. There is no `independent/keyof_check.py`.
- `npm run read-preview`:
  - Mode 1 `f125cd8d…` committee length 1, `account-a` 18, `account-user` 7, `user` 0
  - Mode 2 `7e676d25…` committee length 1, `account-a` 17, `account-user` 8, `user` 0
  - Grade 2 `8d15ef41…` committee length 0
- `npm run check-evidence` on 7 December: `found 83, missing 0, other-contract 0, unlisted 0`. Commit `1efe0e4` printed `found 98`. Tag `preview-phase-2026-12-09` printed `found 106`. Before the hybrid-6 deploy and lock the line was `found 107`. This tree prints `found 111, missing 0, other-contract 0, unlisted 0`. Before register and issue the line was `found 109`.

Balances can change if someone spends later. The committee lengths and the evidence counts are the checks.

## 3. Compile every profile in this repo

```sh
npm run compile:mode1
npm run compile:mode2
npm run compile:grade2
npm run compile:token1
npm run compile:hybrid4
npm run compile:hybrid4s
npm run compile:fungible1
npm run compile:nft1
npm run compile:nftauth1
npm run compile:sftet1
npm run compile:governance1
```

Each command is `compact compile --skip-zk`. Exit 0 and no output is success. `managed/` is git-ignored.

## 4. hybrid-4 deploy gate

```sh
npm run hybrid4:deploy-gate
```

Expected: exit 2 and `hybrid-4 deploy: REFUSED`. Compact cannot bind a `Curve25519Point` to the 32-byte account encoding. Do not deploy this file to "close" it. Closing it by deploying would split the account id from the signing key.

hybrid-4s is the later profile that Compact can actually check. Account id is derived from the opened secret, not from Ed25519 bytes. Original Preview contract `ca9d320d58383b9d78caf4eb16b212620749a229e93d65a568739a82fc7d5b39`: register block 436643, issue block 436694, then continue run 47877376507 (register-holder, transfer 1, nft-mint). Second contract `36b1f29bad7d3b02cc753bfea3104269dfbc0f636bbd3d51a6890dcd6704b78a` from run 47885973884: deploy, register, issue 25, register-holder, transfer 1, nft-mint. Authority was not replaced. SFT and data spends are not in those two runs.

## 5. The other review surfaces

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode2.git
cd qvitrn-mode2
compact compile --skip-zk contracts/qvitrn-rev-3.compact managed/mode2
test -f managed/mode2/contract/index.js && echo COMPILE_OK

git clone https://github.com/BikramBiswas786/qvitrn-grade2.git
cd qvitrn-grade2
compact compile --skip-zk contracts/qvitrn-grade2.compact managed/grade2
test -f managed/grade2/contract/index.js && echo COMPILE_OK

git clone https://github.com/BikramBiswas786/qvitrn-grade1.git
cd qvitrn-grade1
test ! -d contracts && echo GRADE1_NOT_SPECIFIED

git clone https://github.com/BikramBiswas786/qvitrn-hybrid.git
cd qvitrn-hybrid
compact compile --skip-zk contracts/qvitrn-hybrid-4.compact managed/hybrid4
compact compile --skip-zk contracts/qvitrn-hybrid-4s.compact managed/hybrid4s
test -f managed/hybrid4/contract/index.js && test -f managed/hybrid4s/contract/index.js && echo COMPILE_OK
```

## 6. What a developer can use

| Surface | Preview address | Use |
|---|---|---|
| Mode 1 | `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` | Canonical hybrid. Full asset evidence. One-key maintenance committee. |
| Mode 2 | `7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2` | Same shape, `persistentHash`. Not canonical. |
| Grade 2 | `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a` | Two officers, supply cap, empty committee. |
| hybrid-4s original | `ca9d320d58383b9d78caf4eb16b212620749a229e93d65a568739a82fc7d5b39` | Register, issue, transfer 1, nft-mint. |
| hybrid-4s second | `36b1f29bad7d3b02cc753bfea3104269dfbc0f636bbd3d51a6890dcd6704b78a` | Deploy plus the same lifecycle. Not hybrid-4. |
| hybrid-4 | none | Compile only. Deploy refused. |
| Grade 1 | none | Not specified. |

## 7. What is still open

- Independent audit: not done. A self-review is not an audit.
- Preprod suite run 49734027026 is indexed. That is not a production deployment and not mainnet.
- Institutional pilot: no signed acceptance.
- Mainnet: not authorized and not performed.
- The Compact proof and the Ed25519 gate are classical. The hash lock is the quantum-resistant half. Compact does not verify a Mithril certificate.
