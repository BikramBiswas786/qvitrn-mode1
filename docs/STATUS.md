# Status — 20 December 2026

This page replaces the 17 December reading. It does not authorize mainnet and it is not an external audit.


## Closed since 17 December

- Midnight Preprod suite run 49734027026 is indexed: token-1 `b1a55cdb…` (issue and burn), nft-1 `eafe1b44…`, sft-et-1 `2956a31a…`, fungible-1 `acd5bc20…`, nft-auth-1 `74c7bd3e…`, governance-1 `2b463b81…`. Evidence: [evidence/preprod-suite.json](../evidence/preprod-suite.json).
- Preprod hybrid-7 `4118b4ae…` replaced its verifier keys and rolled them back. Evidence: [evidence/preprod-hybrid7.json](../evidence/preprod-hybrid7.json).
- Preview exit-1 `3f2287d2…` is deployed, 2-of-3, and stores Keel digest `faaffac2…`. Evidence: [evidence/exit1-preview.json](../evidence/exit1-preview.json).
- Preview `attest` on `d5b26981…` stored the journal `f503313e…`. Evidence: [evidence/zk-bridge-preview.json](../evidence/zk-bridge-preview.json).
- A Mithril release-preprod read accepted recovery `02b499a7…` in block `56414fd3…` at depth past `k = 2160`. The join is `node packages/recovery-check/check.mjs`. Evidence: [evidence/mithril-light-latest.json](../evidence/mithril-light-latest.json), [evidence/recovery-check.json](../evidence/recovery-check.json).
- Fresh Preview spend-pin `f06f745f…` is deployed, handed to a new 2-of-3, registered, and spent. Contract proof and fee proof ran on the public GitHub runner. Indexed spend block 616188. Evidence: [evidence/spend-pin-preview.json](../evidence/spend-pin-preview.json). This is a new contract. It does not edit token-1 or hybrid-7.
- Fresh Preprod wallet dust registration is indexed (block 3911440). Evidence: [evidence/fresh-preprod-tx.json](../evidence/fresh-preprod-tx.json). Not a contract rewrite.

## Closed on 20 December by new contracts

Proofs ran on the public GitHub runner (proof server 9.0.2). Nothing below rewrites a frozen address. Not ML-DSA. Not an on-chain lattice, Mithril, or RISC Zero check. Not mainnet. Not an audit. Evidence: [evidence/gap-close-preview.json](../evidence/gap-close-preview.json).

- Holder exit and admit. Live hybrid-7 `0e088405…` was not exited. Live exit-1 `3f2287d2…` was not called. New holder-exit `983782f0…` registered (block 621165) and exited (block 621211) with `ed25519Verify`. Receipt id `cc7d25f36223a571b3f24a76b67b65c00384063dfd16afdb2b58b59dccf6b210` uses domain `qvitrn-hybrid-exit7`. exit-book `41c953aa…` stored that id at block 620962. exit-link `dfd6d9f2…` `admitFrom` at block 621391 read holder-exit `stored` and admitted the same id.
- Packed intent. Mode 1 `f125cd8d…` was not edited and was not called. intent-pin `a44783ba…` `submit` at block 621932 stores `3666b1506686d6fa29fb9afdb8fa170ff7fa0c621b60b6ecef26b6ffa4c5d6ba`, the keccak256 of the 13 words in [evidence/unified-crosschain-receipt.json](../evidence/unified-crosschain-receipt.json).
- One-key and empty committees on the frozen contracts stay as they are. Mode 1, Mode 2, and hybrid-4s are still one-key. hybrid-5 and hybrid-6 are still empty and cannot take a later verifier. The deploy keys are not here. The successor is intent-pin: handoff block 621950, then `VerifierKeyRemove` plus `VerifierKeyInsert` of `submit` at block 621966, signed by 2 of the fresh 3. Indexer re-read: committee length 3, threshold 2, counter 2, committee sha256 matches [evidence/fresh-committee-public.json](../evidence/fresh-committee-public.json). `submit` verifier sha256 `3a72fae665af4ba0446c77e7b5146e2a93afebb1813e2395e9bc5b889c26c444`.
- token-1 issue, transfer, and burn on the indexed bytecode still compare the word `ed25519`. New move-pin `c8e63dc6…` calls `ed25519Verify` on issue (block 621754), transfer (block 621812), and burn (block 621884). Issue 5, transfer 2, burn 1. Indexer re-read: alice balance 2, bob balance 2.
- spend-pin `f06f745f…` was re-read on 20 December after the 2-of-3 handoff: committee length 3, threshold 2, counter 1, sha256 match. Evidence: [evidence/spend-pin-committee.json](../evidence/spend-pin-committee.json).

## Closed the same day — reader, re-key, continuity

Fresh Preview contracts. Proofs on the public GitHub runner. Live hybrid-7, Mode 1, Mode 2, hybrid-4s, hybrid-5, hybrid-6, exit-1, and token-1 were not edited. Evidence: [evidence/three-gaps-preview.json](../evidence/three-gaps-preview.json).

- Witness-free reader. reader-7 `91c9370fe6b65e7ddcbeafebad6e399879f6f9ce8a18b513c707e80c5cc1d8ff` exports `stored`. `record` at block 622714 stores receipt `9198f9c7e708388d2843b7fc08632f5a2c7a9474b800c71602e3675963b3ec5e`. reader-link `c74543913c0be1afa7d99454a9219ac6e25479de1d32ca84dc91105d86dfb202` called `stored` at block 622764 and admitted the same receipt. Indexer re-read: stored matches, admitted matches.
- Verifier key changed on that reader. Handoff to the fresh 2-of-3 at block 622782. `VerifierKeyRemove` plus `VerifierKeyInsert` of `stored` at block 622797. Indexer re-read: committee length 3, threshold 2, counter 2, committee sha256 matches [evidence/fresh-committee-public.json](../evidence/fresh-committee-public.json). `stored` verifier sha256 `d88ff4997ce11595071e805de8b0fb90c326f63d3c211bdfaf5a986602ca0417` matches the compiled key. The historical one-key and empty addresses stay as published records. The re-key investors can open is this one.
- Continuity bind. continuity-pin `ac46d9329068d45b67796b50d09008302c86ce5455837f1dfb1ea8b3f34351c6` `bind` at block 622900 stores `08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4`, Keel digest `faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f`, and Cardano settlement `d35a603da1c8e888cdc60aac4001fd2070bc1bac20e7b0a6d6fb68f3fdf735cb`. All three match. The three 21 ADA outputs are that settlement. Midnight stores the hash.

## Funded next step

The indexed pack above is what a reviewer can open today. The $250,000 round is the next step. It is not a list of failed tests.

- External audit, the institutional pilot, and mainnet. MIP #462 is open, not accepted. None of those is an endorsement of this repo.
- On-chain ML-DSA, SLH-DSA, Mithril, and a RISC Zero receipt check are a later matrix row. Compact 0.37.0 has no those verifies. The Compact proof is an elliptic-curve zk-SNARK. `ed25519Verify` is the classical gate already executed on hybrid-7, move-pin, and holder-exit.
- Indexed token-1 still compares the word `ed25519`. move-pin is the executed `ed25519Verify` path, at its own address.
- A source change after a deploy does not rewrite indexed bytecode. reader-7, reader-link, and continuity-pin are new addresses for that reason.

## Frozen

Mode 1 `f125cd8d…`, Grade 2 `8d15ef41…`, hybrid-6 `58cd0ce8…`, and firewall `6a952eb4…` were not edited.
