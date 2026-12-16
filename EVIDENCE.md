# Evidence: Preview runs

The public evidence is the **indexer transaction hash** in each row, re-checked with `npm run check-evidence`. That command looks up the 33-byte identifier from `evidence/runs.json` on the public Preview indexer (`https://indexer.preview.midnight.network/api/v4/graphql`, `transactions(offset: { identifier })`) and prints the hash, block, time, contract, action type and, for a `ContractCall`, the circuit name in `entryPoint` (`register`, `spend`, `allow`, `mint`, and so on). A `ContractUpdate` has no `entryPoint`; it is a maintenance-authority change. After the listed lookups, the script also reads `contract.actions` for every contract in the file and reports any indexed action whose identifiers are not in `runs.json` as `UNLISTED`.

Expected last line: `found 111, missing 0, other-contract 0, unlisted 0`, then `negative.json ok`. Run 48319799409 added hybrid-6 register and issue. Before that run the line was found 109. Run 48310650017 added the hybrid-6 deploy and lock. Before that deploy the line was found 107. Tag `preview-phase-2026-12-09` printed found 106, before run 48249070197. Commit `1efe0e4` printed found 98 (hybrid-5 register, issue, and transfer, before the later spends and Grade 2s). After the hybrid-5 deploy and maintenance update the count was found 94. The 8 December count before those two identifiers was `found 92`. The 7 December count was `found 83`. The throwaway handoff is not in `evidence/runs.json`.

The 12 run links below are labelled **private runner log (not public)**. They point at `BikramBiswas786/qvitrn-prove-run`, which stays private, and return 404 without access. Step names and account names still come from those logs, because the indexer does not name the account. `entryPoint` can be checked on the indexer without the private log.

A full `contract.actions` listing on 6 Dec 2026 (Asia/Calcutta) of Mode 1 `f125cd8d…` (16 actions), Mode 2 `7e676d25…` (15) and Grade 2 `8d15ef41…` (9) matches the tables after the rows below were added. The same pass also added six maintenance-authority `ContractUpdate`s (one right after each of those deploys, and one after each of the earlier Mode 1 and Grade 2 deploys) and three extra `register` calls that were on chain but not previously listed.

## Re-check it yourself (read-only)

```sh
npm run check-evidence                 # every listed identifier, then unlisted check
npm run check-evidence -- 47535183818   # one run's listed identifiers (the unlisted check still uses the whole file)
```

`npm run read-preview` shows the resulting Mode 1 balances, commitments, and maintenance-committee lengths.

## What is not shown here

- No run was made from a laptop or through an OS keychain. Every run is a GitHub-hosted runner (8 GB RAM, 10 GB swap added).
- Account names in the step column come from the private logs. Where a log line named no account, none is given.
- The runner scripts and the wallets they use are not in this repository.

## Mode 1 deploy and lifecycle

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47347481270) — run 47347481270

Contract `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` · Compact 0.36.1 · runner profile `hybrid(default)`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| deploy | ContractDeploy | 395534 | 04 Dec 19:40 IST | `3e5dfe4da1d1c0eecfa60dd46ea9df9665e3f59cbc66278435a4eab773793c8f` |
| maintenance-authority-update | ContractUpdate | 395537 | 04 Dec 19:40 IST | `09851a1bbc754c569c8e6df7d0165136115659f1bf004b171e6248ee0e1540e0` |
| register | ContractCall `register` | 395563 | 04 Dec 19:43 IST | `3a295c3d8a398e432a706bcb6aa805253c9280bb211734dfcaa88f1f9f15b5fb` |
| issue | ContractCall `spend` | 395627 | 04 Dec 19:49 IST | `f956fff2225abdb2949af7e7b17abb0ada9818aa93a0e29dd7e01a0005cf8012` |
| register-account-user | ContractCall `register` | 395660 | 04 Dec 19:52 IST | `80d1a7350b84434f1b9bd4ba07aa9c5f7e2d73f0149c9e24745b44ed4312a1d2` |
| nft-mint | ContractCall `spend` | 395728 | 04 Dec 19:59 IST | `a6c350d33e0da8bb658318834c06e1349e2ad7fe5a23c64ebe34eaf36cf1767c` |
| sft-mint | ContractCall `spend` | 395795 | 04 Dec 20:06 IST | `0c6382674fa6d57088e28fafb9628268664417066a1c8d833ec3e13bcd17836f` |
| data-set | ContractCall `spend` | 395865 | 04 Dec 20:13 IST | `e13db77f652c240c4d2a2e4db0e3743e087dbb2329873f8608e9f0ad6b379a8c` |
| transfer | ContractCall `spend` | 395928 | 04 Dec 20:19 IST | `ec426aa5b61517805ee4f2fe463430713b0b415ba44e002ed94caf1843d506a3` |
| nft-move | ContractCall `spend` | 395995 | 04 Dec 20:26 IST | `f3a4f72bffe9e82e0fe8e086241bd36f9d55e570448f3aa627ba2b7b4f5bdc01` |
| sft-move | ContractCall `spend` | 396057 | 04 Dec 20:32 IST | `37f11bc21fcfb3b5537052b1e8bde1e3ab973fab1dd686bb32aba7bd225f78b5` |
| data-move | ContractCall `spend` | 396123 | 04 Dec 20:39 IST | `40d96c8b504d578513062cf1e7a0a53c0290ea70e16a9b4191ee4979cb39269a` |
| register-only | ContractCall `register` | 396302 | 04 Dec 20:57 IST | `7c6611c1b940ee4921c8bfec84959b0c39fff45bdb99863a7e6dcf5b1dd76900` |

## Mode 1 holder spend

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47433490084) — run 47433490084

Contract `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` · Compact 0.36.1 · runner profile `holder`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| user-transfer account-user transfer amount 1 to account-a | ContractCall `spend` | 400443 | 05 Dec 03:51 IST | `a2a15a32c304932bd293d10495562c3f2e8c706830ff43d9da6e3f4f2f72b5e6` |

## Mode 1 desk spend (store before proof)

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47535183818) — run 47535183818

Contract `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` · Compact 0.37.0 · runner profile `desk`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| user-transfer account-user transfer amount 1 to account-a | ContractCall `spend` | 410759 | 05 Dec 21:03 IST | `d6865a7b446cbc2eec883aaa79e841269c1bb6f4641bed6c876bbe20835258c4` |

## Mode 1 desk spend

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47565937779) — run 47565937779

Contract `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` · Compact 0.37.0 · runner profile `desk`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| user-transfer account-user transfer amount 1 to account-a | ContractCall `spend` | 413969 | 06 Dec 02:24 IST | `c83ba695fe41fff3eb0b371fac6ae11bff767f76ace8c0b91cbdc09d78e5d043` |

Identifier `0033e4740461ccceb839f5658d52a77c2f93276709b34a5c1889af69667819d8d8`. Block hash `c890176e9b0f53c08a938ae7493c0ebccf67ffdadd96d2c138892004ccc2b8bf`, 02:24:42 IST on 6 Dec 2026 (Asia/Calcutta). After this spend, `npm run read-preview` showed `account-a` balance 18 (commitment `75093a6a2f39d971ae887866e17ed010ee8fdf7e42e4c83c585dcc2f50179e8c`), `account-user` balance 7 (commitment `8281ea051076a098cf9b0813166401791670fdff568ce0bb7e45ce18b86ca32d`), and `user` balance 0 (commitment `79ca3dd5b40bf06ddd8519e99c057c65f5201473de3bfec4cd9880d2ea5a04fb`). Mode 1 state sha256 `cc2fd4dd87bc1e86a65e8a2cdd9b19dea1a8cb27f8f5f70537edf890b392aeab`. Mode 1 is not being redeployed; this row is added to the existing indexed evidence.

## Mode 2 deploy and lifecycle

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47417212317) — run 47417212317

Contract `7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2` · Compact 0.36.1 · runner profile `rev`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| deploy | ContractDeploy | 399411 | 05 Dec 02:08 IST | `48609700995bc7a60fc135d1dce905c6ee0fff159132f0562d6e709ecd6f058a` |
| maintenance-authority-update | ContractUpdate | 399415 | 05 Dec 02:08 IST | `cc7231e80ae31604246dc28dd00943ba90a52dcdcb205b6838cbc2e7f10b52e8` |
| register | ContractCall `register` | 399435 | 05 Dec 02:10 IST | `5b941fe7dd9eca6d30e601aaaca481027bd7550a709abfd1dee4cb1d88947d14` |
| issue | ContractCall `spend` | 399478 | 05 Dec 02:14 IST | `59f30be5cbef1c4ffeee9d9991b5900e6be1acdb0d8ddbb1bfa143d1ed56393f` |
| register-account-user | ContractCall `register` | 399507 | 05 Dec 02:17 IST | `dd717a449a21117eb79e0a63a59df1fa7cdf9f8c47e4e67e7712f68d2bf7e020` |
| nft-mint | ContractCall `spend` | 399562 | 05 Dec 02:23 IST | `393e06663fa336cfa224efaca422f54b07bff93702c6516ef70e4e569af1299c` |
| sft-mint | ContractCall `spend` | 399621 | 05 Dec 02:29 IST | `e4d35c83c35eb1690a677e68ebbc53056476439f508ecaf2d77392dd87fcea09` |
| data-set | ContractCall `spend` | 399676 | 05 Dec 02:34 IST | `fd7d663ea809326762e7b1bbe81bf24123cebac9dd42ca773ca51465ae83b3e3` |
| transfer | ContractCall `spend` | 399735 | 05 Dec 02:40 IST | `10e1ef893eefc699feb3364777d7a1efdf84768fcc7a095788ed0640caf60514` |
| nft-move | ContractCall `spend` | 399790 | 05 Dec 02:45 IST | `c62905c9e7329fd6874818ad464b7d12afd11f41b003ce016454082d544178cc` |
| sft-move | ContractCall `spend` | 399838 | 05 Dec 02:50 IST | `3befa15e5f5be715ad9310a1401df21573c9dd143b1dccf15a2832a0f9b7f993` |
| data-move | ContractCall `spend` | 399895 | 05 Dec 02:56 IST | `1363f40826c152fafd92396067b0cee25dc3a1fc9c4144987783b0b25f7ae006` |
| register | ContractCall `register` | 400047 | 05 Dec 03:11 IST | `73da964658bd52b466b7f98cb95de866be02d7b84fd802717be0ef5cfcb862ab` |

This later `register` is on chain after the lifecycle spends. No later spend from that account is in the evidence.

## Mode 2 holder spend

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47494175099) — run 47494175099

Contract `7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2` · Compact 0.36.1 · runner profile `rev-holder`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| user-transfer account-user transfer amount 1 to account-a | ContractCall `spend` | 406132 | 05 Dec 13:21 IST | `27a943f9ab6e7ffe2411234a54e43f04588876afa349225054856ffb91fd8f7f` |

## Mode 2 holder spend

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47573209450) — run 47573209450

Contract `7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2` · Compact 0.37.0 · runner profile `rev-holder`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| user-transfer account-user transfer amount 1 to account-a | ContractCall `spend` | 414736 | 06 Dec 03:41 IST | `25251adc5b624367983145407304a91fdde839772f4cce522e69d60ff2f0d678` |

Identifier `00f1f004eb7354b3102f95a6d62b9f6d6ac25f433d06c545b5f7c318f7490ad32f`. Block hash `8658ee93e7c17c6ce68c5319f52a46fbe94be2601d07105ae03f41d38eb70f6f`, 03:41:24 IST on 6 Dec 2026 (Asia/Calcutta). After this spend, `npm run read-preview` showed `account-a` balance 17 (commitment `77ba86a350da1fa1f043c859e9d7c95916787295c0d8613aa783404e33784b08`), `account-user` balance 8 (commitment `6ce9f9adc29e74a6355af2f0e4849e4864ed9842163d813513a00c4997b49f46`), and `user` balance 0 (commitment `a86365cb80c7ac377f1a3b0a8afbb6e18ab8d41b9bf9b505a1d90da4e5d08af7`). Mode 2 state sha256 `5c27035f1b6cba266f139aaaffde68548d812410c7f9f3289fec70624a553583`. Mode 2 was not redeployed; this row is added to the existing indexed evidence.

## Grade 2 deploy (0.37.0)

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47509190751) — run 47509190751

Contract `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a` · Compact 0.37.0 · runner profile `grade2`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| deploy | ContractDeploy | 407852 | 05 Dec 16:13 IST | `fa524a9f20d6bab230898c5860101bd9bd6e43b9db413c4cc4ef9e57a5c0ec6e` |
| maintenance-authority-update | ContractUpdate | 407855 | 05 Dec 16:13 IST | `901f143280ace79c57c9b60f05e70f533421f1b33d9813dc3c2e4f05cf493c50` |

This `ContractUpdate` is the maintenance-authority change that left Grade 2 with committee length 0. It is the on-chain authority-lock evidence.
| register-officer-a | ContractCall `register` | 407875 | 05 Dec 16:15 IST | `15f02d494007b966c44cbca6d076d127ea76a17243e576608bb2e436ae7e1163` |
| register-officer-b | ContractCall `register` | 407894 | 05 Dec 16:17 IST | `0f5cadb054b29451e15261c39f5514bbddfddc1f772a0ebfa4af01f6a8de32d5` |
| register-compliance | ContractCall `register` | 407913 | 05 Dec 16:19 IST | `be964c5ef1500377389a54f3282b9164b6536b8fa0051a4805dbb9d6b47ca308` |
| register-account-user | ContractCall `register` | 407932 | 05 Dec 16:21 IST | `e87c144c640f352a9431499ddbc738096c28aa93bd51fb00c0185930fdccb1c3` |
| allow-account-user | ContractCall `allow` | 407953 | 05 Dec 16:23 IST | `529708e5d0b6296e2284fa251540df1a78c2809d6527947e0b34bfb62074eac4` |
| mint-issue-1 | ContractCall `mint` | 407999 | 05 Dec 16:27 IST | `1ca901148338cefd041c90e01b945a8b330e60167811fae6121a9cb82b69714e` |
| holder-transfer-1 | ContractCall `spend` | 408044 | 05 Dec 16:32 IST | `594e7123e37e030efa75134c7041af602604a16094a5f92d7a3e78a2b295bd08` |

## Mode 1 earlier deploy (frozen example)

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47315331125) — run 47315331125

Contract `b458df1847f5b5f07a070f1a01a5e309a50c7c5ce6e0f68aefda01c680880cbc` · Compact 0.36.1 · runner profile `hybrid(default)`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| deploy | ContractDeploy | 393435 | 04 Dec 16:10 IST | `951cd36964a2de59d4886079564c666d4741eb5f1909e146a52949293c579863` |
| maintenance-authority-update | ContractUpdate | 393438 | 04 Dec 16:10 IST | `32786d275c06e70f664ecffb3b3958df148034ac3a62b6005337330222d16261` |
| register | ContractCall `register` | 393460 | 04 Dec 16:12 IST | `faac71e6a3f0555bf9c8109515b95decc2a27831ba61da569a97236bce345923` |
| issue | ContractCall `spend` | 393509 | 04 Dec 16:17 IST | `d94e275e4c704406915a489e4614caf0e5463ed008cb2981718eeddf54c1f7d6` |
| register | ContractCall `register` | 393647 | 04 Dec 16:31 IST | `95aec6ca087496d9c13ae3fe3a7b1b5a17ac91570fa38b12dc1719af4e133e7d` |

## Grade 2 earlier deploy (0.36.1)

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47451198954) — run 47451198954

Contract `2cfa360b1f11af206668a7fcbde90aa86a4f5b14e5a5313aa7c5b48b99f06ab6` · Compact 0.36.1 · runner profile `grade2`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| deploy | ContractDeploy | 401656 | 05 Dec 05:53 IST | `a7750a48304a4bab4f22bf0618800387fead4c5b50ef164c39d2f1ee09ce6560` |
| maintenance-authority-update | ContractUpdate | 401659 | 05 Dec 05:53 IST | `e6f707d0b625b17dff00b288a3cbe0a4232e537ece07bd019d7bbaa1bac96ae5` |
| register-officer-a | ContractCall `register` | 401681 | 05 Dec 05:55 IST | `bc0f318e5a766673497d88f5e5dce1951a763e5654158b2058fd6dc54dbf832a` |
| register-officer-b | ContractCall `register` | 401704 | 05 Dec 05:58 IST | `3a7931e071e1328a433ccc3276de224a7ab676100f441ba4f16261541f1e0d1a` |
| register-account-user | ContractCall `register` | 401727 | 05 Dec 06:00 IST | `7a7c1f70665b944041dddfc9664dcfb1aff0873f476ddb57dcecc8da15739ce2` |
| allow-account-user | ContractCall `allow` | 401754 | 05 Dec 06:03 IST | `460e746ba6cb0df8fbe062b8f84cf48669ed529e4f718120592fc23b583328ff` |
| mint-issue-1 | ContractCall `mint` | 401809 | 05 Dec 06:08 IST | `03cb59800d11385d219fce899d1fe6654f1f7a4091db0a5cd9a77b125dbf412a` |
| holder-transfer-1 | ContractCall `spend` | 401864 | 05 Dec 06:14 IST | `aa5393c91e28bc7af2d685a28d5016355e790a75440c2c726548193b0ee02e71` |

## Grade 2 separated deploy (0.36.1)

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47501202557) — run 47501202557

Contract `17e5377d9d9f4bab239c85769cd47fb94af7e1780784447a92701f78e2bc1668` · Compact 0.36.1 · runner profile `grade2`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| deploy | ContractDeploy | 406944 | 05 Dec 14:42 IST | `58c38047cec795bbeb740009902c49613c96a86c8999aae3739855d3b45aefd9` |
| maintenance-authority-update | ContractUpdate | 406947 | 05 Dec 14:42 IST | `3488812a9d443eed08a34112a5002f33aff19c97b50945d77d660ba7716f0d99` |
| register-officer-a | ContractCall `register` | 406964 | 05 Dec 14:44 IST | `65cf29bf3bc98548274a13e892059823f2d84f9c0f9e60dbe21c06b5852b40ad` |
| register-officer-b | ContractCall `register` | 406983 | 05 Dec 14:46 IST | `15d502b185fd0108c36b0e3d03bfb6698011eb714406257a388b5e4bf7ff52c6` |
| register-compliance | ContractCall `register` | 407001 | 05 Dec 14:47 IST | `fca119e0defc5b845a8dc2a6a092aebd069a7f076c83d6134e99dc340dc3110e` |
| register-account-user | ContractCall `register` | 407019 | 05 Dec 14:49 IST | `240abcba17725ad1797626f64354b7ad3c748b9f565504ee955552cfbe090674` |
| allow-account-user | ContractCall `allow` | 407039 | 05 Dec 14:51 IST | `67cf0d3324bd4c839b2bbd0f18950125e81f128d243635bbf1871e0e665ee062` |
| mint-issue-1 | ContractCall `mint` | 407082 | 05 Dec 14:56 IST | `86529fdecea7cf77a5cbb5842c75d9274207e0cccfd90821bb7ab0e9648fff27` |
| holder-transfer-1 | ContractCall `spend` | 407124 | 05 Dec 15:00 IST | `da1e45c9919c01cba23953f734f9bb11338515c6895f74a46bea579f33099ad3` |

## hash-only phone measurement circuit (not Mode 1)

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47515337015) — run 47515337015

Contract `a2f93b275e557bf7f7ccc6e74f721eeac1f1a906af1564c6b31ecdfb36aae31f` · Compact 0.37.0 · runner profile `phone`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| deploy | ContractDeploy | 408548 | 05 Dec 17:22 IST | `2350f75044fd27cadc7dbc6d82dfcef859b745f67f800a75b5e33c8da93d8605` |
| register-a | ContractCall `register` | 408552 | 05 Dec 17:23 IST | `af777a7a063edaf83d2c920ad4a3beebda584ed4a0da0376892a6c96c8696ae0` |
| register-b | ContractCall `register` | 408560 | 05 Dec 17:23 IST | `0e994e8086b8de88ac1a33e5b74a88a46c9bb446d8ea0067f851779d5f1d7a11` |
| transfer-0 | ContractCall `transfer` | 408568 | 05 Dec 17:24 IST | `47ba83bbcbf982b6a48354e6ce0b5b6e30bb99d09c90f3477784221ca9ec1553` |

## hybrid-2 (superseded profile)

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47115974375) — run 47115974375

Contract `926856bddaa9260693e2a9221ebc7c8c297c98b26a654de2e92a1a24b321287a` · Compact 0.36.1 · runner profile `hybrid(default)`

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| deploy | ContractDeploy | 378227 | 03 Dec 14:49 IST | `235bda7c28b97449011ccae57af47869809b53f1d31660e9e3748eba0e8365a1` |
| register a | ContractCall `register` | 378251 | 03 Dec 14:51 IST | `3889ec10a88fce246d8ef0ad61eb9e06a1f7c4c59ea80b71c8471a02fdb9ff57` |
| register | ContractCall `register` | 380671 | 03 Dec 18:53 IST | `6156bc74b56cd1f3d97b34fa572f93d460c2dded73fdb873209ff9e912eca1ec` |
| register user | ContractCall `register` | 380915 | 03 Dec 19:17 IST | `2524513c50f069270a69a1d6c47757b52eece6ea29ca7c5f2fc35ff519bf39c0` |
| spend a issue amount 25 | ContractCall `spend` | 380964 | 03 Dec 19:22 IST | `8f536c2358b97493cf1b66fde66d368f983799b3af4b3561dc63b44b020a66f8` |
| spend a transfer amount 10 | ContractCall `spend` | 381020 | 03 Dec 19:28 IST | `c54799aab3021e162e5bc04be5ae0e78dd8f7801e3dbaad439e9e8c914f37ba1` |
| spend a nft-mint amount 0 | ContractCall `spend` | 381075 | 03 Dec 19:33 IST | `5d08be0196d939569980540aae9828b87341936013e008e536a33ee156e54c77` |
| spend a nft-move amount 0 | ContractCall `spend` | 381128 | 03 Dec 19:39 IST | `cce003846a20f13b541b03ae6bcaa9da0adc81c6e06d163b92b78447529d9d41` |
| spend a sft-mint amount 7 | ContractCall `spend` | 381176 | 03 Dec 19:44 IST | `bfda2334e3f151e76a86b918965630b0c622b0cd95e4a8b4429b856e75f9fe0c` |
| spend a sft-move amount 3 | ContractCall `spend` | 381230 | 03 Dec 19:49 IST | `f556cbf7a645668881fb187447d772b26a6d31da7888446a1a4b64f703bb1c5b` |
| spend a data-set amount 0 | ContractCall `spend` | 381278 | 03 Dec 19:54 IST | `95087869e576147d4ff42cddb590d618935fc5f72b23d5aaaa0cc3437f173248` |
| spend a data-move amount 0 | ContractCall `spend` | 381334 | 03 Dec 19:59 IST | `ef8b390aece42f29ac60f8c31a3a4403b872d4512b7d098e597ae072558322bc` |
| spend b transfer amount 4 | ContractCall `spend` | 381384 | 03 Dec 20:04 IST | `e90dfdef20fa1e2e993b99f719c5648b789515f543e17910124298462cf51580` |
| spend b nft-move amount 0 | ContractCall `spend` | 381437 | 03 Dec 20:10 IST | `02defe618ecd4439cc620660525347a3a5641a2676f28fcb60cf6677f70d90f8` |

## Hybrid-4s Option S

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47799434065) — run 47799434065

Contract `ca9d320d58383b9d78caf4eb16b212620749a229e93d65a568739a82fc7d5b39` · Compact 0.37.0 · runner profile `hybrid4s`

The deploy is from run 47787783421. That run crashed after deploy, before any call. Run 47799434065 joined the same address and did not deploy again. Authority was not replaced: the maintenance key from the first deploy was not saved off the runner.

| Step | Indexer action | Block | Time | Indexer tx hash |
|---|---|---|---|---|
| deploy | ContractDeploy | 435956 | 07 Dec 15:05 IST | `bbc567e482b0a5d1f4486ad2b3285372e3c80299e89f75e3b2bfffc19df22205` |
| register | ContractCall `register` | 436643 | 07 Dec 16:13 IST | `8fcca02922e20ab47f19e78b1174290a29d7a4a54b3454ebeee208bcdcf4d5c3` |
| issue | ContractCall `spend` | 436694 | 07 Dec 16:18 IST | `3ae49d44141ef0e234f8a94fd04e5eaf5aaed3daf7b40c0535f8e49f92a29548` |

Issue used the `spend` circuit with operation `issue` and amount 25. The next preimage is not published.

### Continue on the same contract

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47877376507) — run 47877376507. No second deploy. Authority not replaced.

| Step | Indexer action | Block | Indexer tx hash |
|---|---|---|---|
| register-holder | ContractCall `register` | 440815 | `6651e61981c82834fd1c4aaa067904fa602da1eff229b3b40ef578a1f2cf2348` |
| transfer 1 | ContractCall `spend` | 440863 | `56db7d3f27682a2b278a5219694584ba45531c1b737362e77fbd14c4b498094b` |
| nft-mint | ContractCall `spend` | 440913 | `057d0a0c68fe4c84fecdfc326edfe3d804549b72efd2800bb0061798aff8c1ec` |

### Second hybrid-4s contract

[private runner log (not public)](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/47885973884) — run 47885973884.

Contract `36b1f29bad7d3b02cc753bfea3104269dfbc0f636bbd3d51a6890dcd6704b78a`. This is not hybrid-4. Authority was not replaced. SFT and data are not in this run.

| Step | Indexer action | Block | Indexer tx hash |
|---|---|---|---|
| deploy | ContractDeploy | 441256 | `8799ec776d7d3cb3593af94afe2c33fae8fad1dc1bb858ec5ab1c5efeba37a1d` |
| register | ContractCall `register` | 441283 | `6a0ea5b026253fed337d38cc3a154e18b3d6bfcf9285a41017b23a002487f255` |
| issue 25 | ContractCall `spend` | 441343 | `a39c67bcef190b4f9b15a1b1cbed28cb56f43de3d6b4c453918280edecd06d18` |
| register-holder | ContractCall `register` | 441373 | `eb964cf731eaf1c764263c77b877ec46cd9bbf50c1ef5b0937672a6abb37bd40` |
| transfer 1 | ContractCall `spend` | 441433 | `0c23d00d730a168833ec976a49a1992df98c91cd52e5587d196f9932405c7de0` |
| nft-mint | ContractCall `spend` | 441489 | `62d6daea7b5106fb2a60d0338dce1069d6f2cf47109166afcb9bb28c5dbd11af` |

### hybrid-4

Not deployed. Compact 0.37.0 standard library: serialization is not yet supported for curve type `Curve25519Point`. `npm run hybrid4:deploy-gate` exits 2. That is the correct result.

### hybrid-5

[prove-run 48101188095](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/48101188095). Compact 0.37.0. This is the reference profile with a scheme word. It is not an edit of hybrid-4s.

Contract `8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e`.

| Step | Indexer action | Block | Identifier | Indexer hash |
|---|---|---|---|---|
| deploy | ContractDeploy | 454399 | `0034c9ba3c49eaaf4c9dbb499cca7e0b407c852471c35fb287ca0f4f8d5731ed99` | `a6d39eab2e9c2209dfd8b05ca7dc89adf6b05c8227b0546184effebe6e9f68e6` |
| maintenance update | ContractUpdate | 454403 | `009a3742cda1b33fe0aa924644410a28e9de7f88910eb66436dd89b2fbe89e6010` | `7df9801ac407c2c2b899aec3b28623aff31fac957a15ddecf22a12247c1d5da9` |

Committee length 0, threshold 1, counter 1. An empty committee cannot take a later verifier key, so a lattice check is a new profile. The circuit still checks Ed25519.

Later calls on the same contract. Lookup identifiers are the ones `npm run check-evidence` resolves. nft, sft, and data are branches of `spend`, not separate circuits.

| Step | Run | Indexer action | Block | Identifier | Indexer hash |
|---|---|---|---|---|---|
| register | 48142905520 | ContractCall `register` | 456495 | `009f723ab86bb785f4b92c69f59beb4c226bd517af9b43cb63a124554fd08f94c1` | `243dcd970d8192f5564d6724a31c065f191b86ea4be38a5668cad61023487850` |
| issue 25 | 48142905520 | ContractCall `spend` | 456551 | `0018b3a685c778a80cdbe03e133f3d1a8b793d73dcacfc23f8f3c5462574817d3e` | `af666d5f7cc94b2104802f79494558988f6c8ffc89f18a6c56b86c5962287a0b` |
| register-holder | 48142905520 | ContractCall `register` | 456586 | `001f298fee051ea9c46652467f7fcb8e83648ff5a9470c46347bf231b4fc9b7d52` | `322e60b5fb8482c35dd2ad50005e7402ff01555846a68eee5fd2d48a8e7fca8a` |
| transfer 1 | 48142905520 | ContractCall `spend` | 456645 | `0042e280492a81edc2042e944cff22df584ebe83dac9a5b2c8d2df038a7e6ab055` | `b689840892b95dd9e831935755df6bc93f8494501616603de297a22941548ded` |
| nft-mint | 48179492391 | ContractCall `spend` | 458439 | `0079a2af1983f4f6b967b350f35c22b71d7f68228c96bd6841466440df9bba2467` | `b15f0df8daadcc3488e920501d1c86862bbadedce7872745bc5de8efad97cab4` |
| nft-move | 48184308524 | ContractCall `spend` | 458762 | `00498a2c9a682e37ca0995be395c7e633969d49dd46c8e12f96843a95a9f6e7e71` | `d2e3adaadaab263b5d23691fc0a8f475975ceb909cb2af8fe368c3ac1d7ddf61` |
| sft-mint 7 | 48184308524 | ContractCall `spend` | 458814 | `00a12e012984db5e6dbba5be93a7e0bfcdfc33962ba01ab0b417932899b66b42a3` | `99d15026eee8640d242de7c4d2e586f2729bb55f07480241a37b1bc7a90d9b8c` |
| sft-move 3 | 48184308524 | ContractCall `spend` | 458860 | `00b7530c6ffd49f7e79f42e6e7bc68256f376832b352ede8142b4e2780b6a004af` | `c4fd676fe89c758f803e271f94b10ac2ba3fdcaa1d5734ae49ace87fdc4be687` |
| data-set | 48184308524 | ContractCall `spend` | 458908 | `006979c10d82e84ba4fc174add1fa82224cae23f4f3e10a6180120b961e568a238` | `8c4c2bc0193ced2c69297e17507c63844579c2822b98aa23e951e167fa61c208` |
| data-move | 48184308524 | ContractCall `spend` | 458954 | `00337b93b7ad09dcf9d097f7d4bb6fcec8487ad35bad5ce952d2628d370f6fb213` | `5508937c320f31608c195ec797d55676259194e2910435a892cd7d75f23081e8` |
| recover-transfer 1 | 48184308524 | ContractCall `spend` | 459153 | `00ac2e5103834c5b89e0d3ff61b08f4b178513b362e3ee5037c05f6abaaf4fddeb` | `b90a07a14027d20b82dad87f4f2ec690a369e01472d64e5f8fdb3db5fb44580c` |

The recovery transcript is `evidence/hybrid5-recover-transcript.json`. It names no seed. Its `tx` field is the indexer hash above, not the lookup identifier. The machine was GitHub-hosted ubuntu-latest. One measured spend from that run: wall about 19m53s, peak RSS 3,541,096 kB, `/usr/bin/time` swaps 0. The runner's swap files were already in use. There was no second machine.

### Grade 2s

[prove-run 48184541626](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/48184541626). The job was cancelled after the address printed because the process did not exit. The deploy is on the indexer. Do not deploy another copy.

Contract `949d4b7abd0008f71413d4d95c240e061faa168c69a052a4419fd7d29b42e5b6`.

| Step | Indexer action | Block | Identifier | Indexer hash |
|---|---|---|---|---|
| deploy | ContractDeploy | 458720 | `00578145483459c65daf50b73f0a8843b3e2d92e300bc39bc5f7d19178941ba1d1` | `7f56c9455135eb4dc6962e4a453fe94e0ce9b4b6ae63dcce910ce6679091fb1d` |

One Schnorr key, length 1, threshold 1, counter 0. Not an immutable lock. registerA, registerB, propose, and confirm have not been sent. A mint would be two transactions. Each circuit is one proof. The deploy maintenance key was not saved in the public artifact, so this committee cannot be replaced. Earlier Grade 2s attempts 48143233340 and 48172203709 failed before any transaction. They are not this contract.

### hybrid-6

[prove-run 48310650017](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/48310650017). Compact 0.37.0. Normative profile. Not an edit of hybrid-5.

Contract `58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df`.

| Step | Indexer action | Block | Time (UTC) | Identifier | Indexer hash |
|---|---|---|---|---|---|
| deploy | ContractDeploy | 467171 | 2026-12-09T13:38:00Z | `00a30fe28deb9fb93c0bcdceae3c865a2670262f11f15c011afb95f0f50d854319` | `4cb4b47cd2455a25ab7aba68c01fc3070e3d6a0e06b68eaad0d36e59aa3f0774` |
| maintenance update | ContractUpdate | 467175 | 2026-12-09T13:38:24Z | `00a19d8032669f15fc7d168849aef4c3c1659d078d27f42ec501d2fbbb039e5513` | `7dc13e70a98873b18dc225283f197071066ad3ea8b45df1aecefaab2ebfb4e61` |

Committee length 0, threshold 1, counter 1. Locked before any issue. Register and issue 25 are below. The deploy artifact left `authorityTx` null; the lock identifier is the one the indexer returns. Do not deploy another copy.

| Step | Indexer action | Block | Identifier | Indexer hash |
|---|---|---|---|---|
| register | ContractCall `register` | 467679 | `00a7fe90eb321037e0cedd4099f48038d1ee48c14e4ade7fc6b6d961142dbaa5b1` | `019d7dcf1bc17a03030b5272a54d8fa977da31b996ce0a8f66e3a5d51319c9e2` |
| issue 25 | ContractCall `spend` | 467734 | `002b6f1b350c12de05158d1e2c0a53649bdf1d93ac706c3806b41796d53d498fa2` | `4f96e43ebd7db73f2307e428871b8259e6ee7e9f2ea19a6e3a2cbf5da0ba68f4` |

Run [48319799409](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/48319799409). The script stored the indexer hash; the identifier is the last segment. A self `sft-move` is refused by the circuit (L3). It was not submitted.

## Cross-chain L1 recovery (not a Midnight indexer row)

This section is not in `evidence/runs.json`. `npm run check-evidence` still expects `found 111, missing 0`. The Cardano check is Koios indexer-attested. No Midnight transaction was submitted. Frozen contracts were not edited.

| Field | Value |
|---|---|
| Schema | `receipt-v1` |
| Cardano lock | `75819d8447ff02e3966e9c88db18975fc8dddc5388ce5325c4295f6413f0986d` |
| Cardano recover | `02b499a70d0cf236868052aab0477d49c4038c2f920fe10a698b7b94c64b4919` |
| midnightBound / Word 9 | `08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4` |
| Packed intent hash | `3666b1506686d6fa29fb9afdb8fa170ff7fa0c621b60b6ecef26b6ffa4c5d6ba` |
| Mode 1 contract | `f125cd8d…` untouched |
| Receipt | [evidence/unified-crosschain-receipt.json](evidence/unified-crosschain-receipt.json) |
