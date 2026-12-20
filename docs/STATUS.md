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

## Still open

- No external audit. A read of this repo is not one.
- Institutional pilot is unsigned. Mainnet is not authorized and not performed. MIP #462 is open, not accepted.
- Compact 0.37.0 has no ML-DSA or SLH-DSA verify. The proof is an elliptic-curve zk-SNARK. CIP-0206 is not in the node. A probe that calls `mithrilVerify` is rejected: `unbound identifier mithrilVerify`. Midnight's limit page says a contract cannot verify a proof made by another system, which is the RISC Zero receipt. There is no Blake2b, Praos VRF, or header-CBOR builtin.
- Compact does not verify the Mithril certificate or the RISC Zero receipt. `attest` checks `keccak256(bound || blockHash)` only. The recovery checker does not re-verify the certificate; the Mithril client does. `ed25519Verify` is a real builtin and is already the gate on hybrid-7 and on the new move-pin and holder-exit circuits. It does not check a Mithril certificate.
- The Mithril proof does not include a Praos VRF, a KES signature, or header CBOR.
- `admit` on the deployed exit-1 still does not read hybrid-7. Those two contracts were not rewritten. exit-book, holder-exit, and exit-link are separate addresses.
- token-1 issue, transfer, and burn on the indexed bytecode still compare the word `ed25519` and do not call `ed25519Verify`. move-pin is a different address.
- Mode 1 `f125cd8d…` was not edited. The packed intent was not submitted to Mode 1. intent-pin stores the hash.
- Mode 1, Mode 2, and both hybrid-4s contracts are still one-key. hybrid-5 `8b6b569d…` and hybrid-6 `58cd0ce8…` are still empty. None of the keys on this machine sign those committees. Evidence: [evidence/deploy-key-search.json](../evidence/deploy-key-search.json).
- Source pins added after a deploy do not protect the indexed bytecode. A new deploy is a new address.
- Keel is not spent from Midnight. Re-read on 20 December: continuity address `addr_test1wr93…` has balance 0. The three 21-ADA outputs are spent (`99e339e1…`, `fb01766b…`, `5772a318…`). Last touch is `d35a603d…` at height 5543207. Evidence: [evidence/continuity-recheck.json](../evidence/continuity-recheck.json).
- Fresh wallets are funded. They paid for spend-pin and for the new Preview contracts above. They do not replace Mode 1, Mode 2, hybrid-4s, or hybrid-6.

## Frozen

Mode 1 `f125cd8d…`, Grade 2 `8d15ef41…`, hybrid-6 `58cd0ce8…`, and firewall `6a952eb4…` were not edited.
