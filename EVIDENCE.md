# Evidence: Preview runs

Every row below comes from the log of a run in the private runner repo `BikramBiswas786/qvitrn-prove-run` (the RESULT/DONE lines) and was then looked up on the public Preview indexer on 2026-12-06 (IST) with `npm run check-evidence`. That command found all 70 transaction identifiers, each touching the contract named for its run.

The run links point at a **private** repository; reviewers without access cannot open them. The indexer rows are public, and are the part you can check.

## Re-check it yourself (read-only)

```sh
npm run check-evidence                 # every run
npm run check-evidence -- 47535183818   # one run
```

Expected last line: `found 70, missing 0, other-contract 0`. Each line shows the step, the block height, the block time (UTC), the 32-byte indexer transaction hash and the contract it called. The lookup is `transactions(offset: { identifier })` on `https://indexer.preview.midnight.network/api/v4/graphql` with the 33-byte identifier from `evidence/runs.json`.

What the indexer shows is that a transaction calling that contract landed in that block. It does not show which circuit was called or by which account; the step names and accounts come from the run logs. `npm run read-preview` shows the resulting Mode 1 balances and commitments.

## What is not shown here

- No run was made from a laptop or through an OS keychain. Every run is a GitHub-hosted runner (8 GB RAM, 10 GB swap added).
- Account names in the step column come from the logs. Where a log line named no account, none is given.
- The runner scripts and the wallets they use are not in this repository.

## Run [47347481270](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47347481270): Mode 1 deploy and lifecycle

Contract `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` · Compact 0.36.1 · runner profile `hybrid(default)`

| Step | Block | Time | Indexer tx hash |
|---|---|---|---|
| deploy | 395534 | 04 Dec 19:40 IST | `3e5dfe4da1d1c0eecfa60dd46ea9df9665e3f59cbc66278435a4eab773793c8f` |
| register | 395563 | 04 Dec 19:43 IST | `3a295c3d8a398e432a706bcb6aa805253c9280bb211734dfcaa88f1f9f15b5fb` |
| issue | 395627 | 04 Dec 19:49 IST | `f956fff2225abdb2949af7e7b17abb0ada9818aa93a0e29dd7e01a0005cf8012` |
| register-account-user | 395660 | 04 Dec 19:52 IST | `80d1a7350b84434f1b9bd4ba07aa9c5f7e2d73f0149c9e24745b44ed4312a1d2` |
| nft-mint | 395728 | 04 Dec 19:59 IST | `a6c350d33e0da8bb658318834c06e1349e2ad7fe5a23c64ebe34eaf36cf1767c` |
| sft-mint | 395795 | 04 Dec 20:06 IST | `0c6382674fa6d57088e28fafb9628268664417066a1c8d833ec3e13bcd17836f` |
| data-set | 395865 | 04 Dec 20:13 IST | `e13db77f652c240c4d2a2e4db0e3743e087dbb2329873f8608e9f0ad6b379a8c` |
| transfer | 395928 | 04 Dec 20:19 IST | `ec426aa5b61517805ee4f2fe463430713b0b415ba44e002ed94caf1843d506a3` |
| nft-move | 395995 | 04 Dec 20:26 IST | `f3a4f72bffe9e82e0fe8e086241bd36f9d55e570448f3aa627ba2b7b4f5bdc01` |
| sft-move | 396057 | 04 Dec 20:32 IST | `37f11bc21fcfb3b5537052b1e8bde1e3ab973fab1dd686bb32aba7bd225f78b5` |
| data-move | 396123 | 04 Dec 20:39 IST | `40d96c8b504d578513062cf1e7a0a53c0290ea70e16a9b4191ee4979cb39269a` |
| register-only | 396302 | 04 Dec 20:57 IST | `7c6611c1b940ee4921c8bfec84959b0c39fff45bdb99863a7e6dcf5b1dd76900` |

## Run [47433490084](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47433490084): Mode 1 holder spend

Contract `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` · Compact 0.36.1 · runner profile `holder`

| Step | Block | Time | Indexer tx hash |
|---|---|---|---|
| user-transfer account-user transfer amount 1 to account-a | 400443 | 05 Dec 03:51 IST | `a2a15a32c304932bd293d10495562c3f2e8c706830ff43d9da6e3f4f2f72b5e6` |

## Run [47535183818](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47535183818): Mode 1 desk spend (store before proof)

Contract `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` · Compact 0.37.0 · runner profile `desk`

| Step | Block | Time | Indexer tx hash |
|---|---|---|---|
| user-transfer account-user transfer amount 1 to account-a | 410759 | 05 Dec 21:03 IST | `d6865a7b446cbc2eec883aaa79e841269c1bb6f4641bed6c876bbe20835258c4` |

## Run [47565937779](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47565937779): Mode 1 desk spend

Contract `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` · Compact 0.37.0 · runner profile `desk`

| Step | Block | Time | Indexer tx hash |
|---|---|---|---|
| user-transfer account-user transfer amount 1 to account-a | 413969 | 06 Dec 02:24 IST | `c83ba695fe41fff3eb0b371fac6ae11bff767f76ace8c0b91cbdc09d78e5d043` |

Identifier `0033e4740461ccceb839f5658d52a77c2f93276709b34a5c1889af69667819d8d8`. Block hash `c890176e9b0f53c08a938ae7493c0ebccf67ffdadd96d2c138892004ccc2b8bf`, 02:24:42 IST on 6 Dec 2026 (Asia/Calcutta). After this spend, `npm run read-preview` showed `account-a` balance 18 (commitment `75093a6a2f39d971ae887866e17ed010ee8fdf7e42e4c83c585dcc2f50179e8c`), `account-user` balance 7 (commitment `8281ea051076a098cf9b0813166401791670fdff568ce0bb7e45ce18b86ca32d`), and `user` balance 0 (commitment `79ca3dd5b40bf06ddd8519e99c057c65f5201473de3bfec4cd9880d2ea5a04fb`). Mode 1 state sha256 `cc2fd4dd87bc1e86a65e8a2cdd9b19dea1a8cb27f8f5f70537edf890b392aeab`. Mode 1 is not being redeployed; this row is added to the existing indexed evidence.

## Run [47417212317](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47417212317): Mode 2 deploy and lifecycle

Contract `7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2` · Compact 0.36.1 · runner profile `rev`

| Step | Block | Time | Indexer tx hash |
|---|---|---|---|
| deploy | 399411 | 05 Dec 02:08 IST | `48609700995bc7a60fc135d1dce905c6ee0fff159132f0562d6e709ecd6f058a` |
| register | 399435 | 05 Dec 02:10 IST | `5b941fe7dd9eca6d30e601aaaca481027bd7550a709abfd1dee4cb1d88947d14` |
| issue | 399478 | 05 Dec 02:14 IST | `59f30be5cbef1c4ffeee9d9991b5900e6be1acdb0d8ddbb1bfa143d1ed56393f` |
| register-account-user | 399507 | 05 Dec 02:17 IST | `dd717a449a21117eb79e0a63a59df1fa7cdf9f8c47e4e67e7712f68d2bf7e020` |
| nft-mint | 399562 | 05 Dec 02:23 IST | `393e06663fa336cfa224efaca422f54b07bff93702c6516ef70e4e569af1299c` |
| sft-mint | 399621 | 05 Dec 02:29 IST | `e4d35c83c35eb1690a677e68ebbc53056476439f508ecaf2d77392dd87fcea09` |
| data-set | 399676 | 05 Dec 02:34 IST | `fd7d663ea809326762e7b1bbe81bf24123cebac9dd42ca773ca51465ae83b3e3` |
| transfer | 399735 | 05 Dec 02:40 IST | `10e1ef893eefc699feb3364777d7a1efdf84768fcc7a095788ed0640caf60514` |
| nft-move | 399790 | 05 Dec 02:45 IST | `c62905c9e7329fd6874818ad464b7d12afd11f41b003ce016454082d544178cc` |
| sft-move | 399838 | 05 Dec 02:50 IST | `3befa15e5f5be715ad9310a1401df21573c9dd143b1dccf15a2832a0f9b7f993` |
| data-move | 399895 | 05 Dec 02:56 IST | `1363f40826c152fafd92396067b0cee25dc3a1fc9c4144987783b0b25f7ae006` |

## Run [47494175099](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47494175099): Mode 2 holder spend

Contract `7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2` · Compact 0.36.1 · runner profile `rev-holder`

| Step | Block | Time | Indexer tx hash |
|---|---|---|---|
| user-transfer account-user transfer amount 1 to account-a | 406132 | 05 Dec 13:21 IST | `27a943f9ab6e7ffe2411234a54e43f04588876afa349225054856ffb91fd8f7f` |

## Run [47509190751](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47509190751): Grade 2 deploy (0.37.0)

Contract `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a` · Compact 0.37.0 · runner profile `grade2`

| Step | Block | Time | Indexer tx hash |
|---|---|---|---|
| deploy | 407852 | 05 Dec 16:13 IST | `fa524a9f20d6bab230898c5860101bd9bd6e43b9db413c4cc4ef9e57a5c0ec6e` |
| register-officer-a | 407875 | 05 Dec 16:15 IST | `15f02d494007b966c44cbca6d076d127ea76a17243e576608bb2e436ae7e1163` |
| register-officer-b | 407894 | 05 Dec 16:17 IST | `0f5cadb054b29451e15261c39f5514bbddfddc1f772a0ebfa4af01f6a8de32d5` |
| register-compliance | 407913 | 05 Dec 16:19 IST | `be964c5ef1500377389a54f3282b9164b6536b8fa0051a4805dbb9d6b47ca308` |
| register-account-user | 407932 | 05 Dec 16:21 IST | `e87c144c640f352a9431499ddbc738096c28aa93bd51fb00c0185930fdccb1c3` |
| allow-account-user | 407953 | 05 Dec 16:23 IST | `529708e5d0b6296e2284fa251540df1a78c2809d6527947e0b34bfb62074eac4` |
| mint-issue-1 | 407999 | 05 Dec 16:27 IST | `1ca901148338cefd041c90e01b945a8b330e60167811fae6121a9cb82b69714e` |
| holder-transfer-1 | 408044 | 05 Dec 16:32 IST | `594e7123e37e030efa75134c7041af602604a16094a5f92d7a3e78a2b295bd08` |

## Run [47315331125](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47315331125): Mode 1 earlier deploy (frozen example)

Contract `b458df1847f5b5f07a070f1a01a5e309a50c7c5ce6e0f68aefda01c680880cbc` · Compact 0.36.1 · runner profile `hybrid(default)`

| Step | Block | Time | Indexer tx hash |
|---|---|---|---|
| deploy | 393435 | 04 Dec 16:10 IST | `951cd36964a2de59d4886079564c666d4741eb5f1909e146a52949293c579863` |
| register | 393460 | 04 Dec 16:12 IST | `faac71e6a3f0555bf9c8109515b95decc2a27831ba61da569a97236bce345923` |
| issue | 393509 | 04 Dec 16:17 IST | `d94e275e4c704406915a489e4614caf0e5463ed008cb2981718eeddf54c1f7d6` |

## Run [47451198954](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47451198954): Grade 2 earlier deploy (0.36.1)

Contract `2cfa360b1f11af206668a7fcbde90aa86a4f5b14e5a5313aa7c5b48b99f06ab6` · Compact 0.36.1 · runner profile `grade2`

| Step | Block | Time | Indexer tx hash |
|---|---|---|---|
| deploy | 401656 | 05 Dec 05:53 IST | `a7750a48304a4bab4f22bf0618800387fead4c5b50ef164c39d2f1ee09ce6560` |
| register-officer-a | 401681 | 05 Dec 05:55 IST | `bc0f318e5a766673497d88f5e5dce1951a763e5654158b2058fd6dc54dbf832a` |
| register-officer-b | 401704 | 05 Dec 05:58 IST | `3a7931e071e1328a433ccc3276de224a7ab676100f441ba4f16261541f1e0d1a` |
| register-account-user | 401727 | 05 Dec 06:00 IST | `7a7c1f70665b944041dddfc9664dcfb1aff0873f476ddb57dcecc8da15739ce2` |
| allow-account-user | 401754 | 05 Dec 06:03 IST | `460e746ba6cb0df8fbe062b8f84cf48669ed529e4f718120592fc23b583328ff` |
| mint-issue-1 | 401809 | 05 Dec 06:08 IST | `03cb59800d11385d219fce899d1fe6654f1f7a4091db0a5cd9a77b125dbf412a` |
| holder-transfer-1 | 401864 | 05 Dec 06:14 IST | `aa5393c91e28bc7af2d685a28d5016355e790a75440c2c726548193b0ee02e71` |

## Run [47501202557](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47501202557): Grade 2 separated deploy (0.36.1)

Contract `17e5377d9d9f4bab239c85769cd47fb94af7e1780784447a92701f78e2bc1668` · Compact 0.36.1 · runner profile `grade2`

| Step | Block | Time | Indexer tx hash |
|---|---|---|---|
| deploy | 406944 | 05 Dec 14:42 IST | `58c38047cec795bbeb740009902c49613c96a86c8999aae3739855d3b45aefd9` |
| register-officer-a | 406964 | 05 Dec 14:44 IST | `65cf29bf3bc98548274a13e892059823f2d84f9c0f9e60dbe21c06b5852b40ad` |
| register-officer-b | 406983 | 05 Dec 14:46 IST | `15d502b185fd0108c36b0e3d03bfb6698011eb714406257a388b5e4bf7ff52c6` |
| register-compliance | 407001 | 05 Dec 14:47 IST | `fca119e0defc5b845a8dc2a6a092aebd069a7f076c83d6134e99dc340dc3110e` |
| register-account-user | 407019 | 05 Dec 14:49 IST | `240abcba17725ad1797626f64354b7ad3c748b9f565504ee955552cfbe090674` |
| allow-account-user | 407039 | 05 Dec 14:51 IST | `67cf0d3324bd4c839b2bbd0f18950125e81f128d243635bbf1871e0e665ee062` |
| mint-issue-1 | 407082 | 05 Dec 14:56 IST | `86529fdecea7cf77a5cbb5842c75d9274207e0cccfd90821bb7ab0e9648fff27` |
| holder-transfer-1 | 407124 | 05 Dec 15:00 IST | `da1e45c9919c01cba23953f734f9bb11338515c6895f74a46bea579f33099ad3` |

## Run [47515337015](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47515337015): hash-only phone measurement circuit (not Mode 1)

Contract `a2f93b275e557bf7f7ccc6e74f721eeac1f1a906af1564c6b31ecdfb36aae31f` · Compact 0.37.0 · runner profile `phone`

| Step | Block | Time | Indexer tx hash |
|---|---|---|---|
| deploy | 408548 | 05 Dec 17:22 IST | `2350f75044fd27cadc7dbc6d82dfcef859b745f67f800a75b5e33c8da93d8605` |
| register-a | 408552 | 05 Dec 17:23 IST | `af777a7a063edaf83d2c920ad4a3beebda584ed4a0da0376892a6c96c8696ae0` |
| register-b | 408560 | 05 Dec 17:23 IST | `0e994e8086b8de88ac1a33e5b74a88a46c9bb446d8ea0067f851779d5f1d7a11` |
| transfer-0 | 408568 | 05 Dec 17:24 IST | `47ba83bbcbf982b6a48354e6ce0b5b6e30bb99d09c90f3477784221ca9ec1553` |

## Run [47115974375](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47115974375): hybrid-2 (superseded profile)

Contract `926856bddaa9260693e2a9221ebc7c8c297c98b26a654de2e92a1a24b321287a` · Compact 0.36.1 · runner profile `hybrid(default)`

| Step | Block | Time | Indexer tx hash |
|---|---|---|---|
| deploy | 378227 | 03 Dec 14:49 IST | `235bda7c28b97449011ccae57af47869809b53f1d31660e9e3748eba0e8365a1` |
| register a | 378251 | 03 Dec 14:51 IST | `3889ec10a88fce246d8ef0ad61eb9e06a1f7c4c59ea80b71c8471a02fdb9ff57` |
| register user | 380915 | 03 Dec 19:17 IST | `2524513c50f069270a69a1d6c47757b52eece6ea29ca7c5f2fc35ff519bf39c0` |
| spend a issue amount 25 | 380964 | 03 Dec 19:22 IST | `8f536c2358b97493cf1b66fde66d368f983799b3af4b3561dc63b44b020a66f8` |
| spend a transfer amount 10 | 381020 | 03 Dec 19:28 IST | `c54799aab3021e162e5bc04be5ae0e78dd8f7801e3dbaad439e9e8c914f37ba1` |
| spend a nft-mint amount 0 | 381075 | 03 Dec 19:33 IST | `5d08be0196d939569980540aae9828b87341936013e008e536a33ee156e54c77` |
| spend a nft-move amount 0 | 381128 | 03 Dec 19:39 IST | `cce003846a20f13b541b03ae6bcaa9da0adc81c6e06d163b92b78447529d9d41` |
| spend a sft-mint amount 7 | 381176 | 03 Dec 19:44 IST | `bfda2334e3f151e76a86b918965630b0c622b0cd95e4a8b4429b856e75f9fe0c` |
| spend a sft-move amount 3 | 381230 | 03 Dec 19:49 IST | `f556cbf7a645668881fb187447d772b26a6d31da7888446a1a4b64f703bb1c5b` |
| spend a data-set amount 0 | 381278 | 03 Dec 19:54 IST | `95087869e576147d4ff42cddb590d618935fc5f72b23d5aaaa0cc3437f173248` |
| spend a data-move amount 0 | 381334 | 03 Dec 19:59 IST | `ef8b390aece42f29ac60f8c31a3a4403b872d4512b7d098e597ae072558322bc` |
| spend b transfer amount 4 | 381384 | 03 Dec 20:04 IST | `e90dfdef20fa1e2e993b99f719c5648b789515f543e17910124298462cf51580` |
| spend b nft-move amount 0 | 381437 | 03 Dec 20:10 IST | `02defe618ecd4439cc620660525347a3a5641a2676f28fcb60cf6677f70d90f8` |
