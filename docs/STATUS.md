# Status — 20 December 2026

This page replaces the 17 December reading. It does not authorize mainnet and it is not an external audit.

## Closed since 17 December

- Midnight Preprod suite run 49734027026 is indexed: token-1 `b1a55cdb…` (issue and burn), nft-1 `eafe1b44…`, sft-et-1 `2956a31a…`, fungible-1 `acd5bc20…`, nft-auth-1 `74c7bd3e…`, governance-1 `2b463b81…`. Evidence: [evidence/preprod-suite.json](../evidence/preprod-suite.json).
- Preprod hybrid-7 `4118b4ae…` replaced its verifier keys and rolled them back. Evidence: [evidence/preprod-hybrid7.json](../evidence/preprod-hybrid7.json).
- Preview exit-1 `3f2287d2…` is deployed, 2-of-3, and stores Keel digest `faaffac2…`. Evidence: [evidence/exit1-preview.json](../evidence/exit1-preview.json).
- Preview `attest` on `d5b26981…` stored the journal `f503313e…`. Evidence: [evidence/zk-bridge-preview.json](../evidence/zk-bridge-preview.json).
- A Mithril release-preprod read accepted recovery `02b499a7…` in block `56414fd3…` at depth past `k = 2160`. The join is `node packages/recovery-check/check.mjs`. Evidence: [evidence/mithril-light-latest.json](../evidence/mithril-light-latest.json), [evidence/recovery-check.json](../evidence/recovery-check.json).

## Waiting for coins

Fresh wallets and a 2-of-3 committee were created on 20 December and stored mode 0600 outside git. Public addresses are in [evidence/fund-these.json](../evidence/fund-these.json). Nothing is deployed from them until those addresses hold tNIGHT. Funding them does not change Mode 1, Mode 2, hybrid-4s, or hybrid-6.

## Still open

- No external audit. A read of this repo is not one.
- Institutional pilot is unsigned. Mainnet is not authorized and not performed. MIP #462 is open, not accepted.
- Compact 0.37.0 has no ML-DSA or SLH-DSA verify. The proof is an elliptic-curve zk-SNARK. CIP-0206 is not in the node. A probe that calls `mithrilVerify` is rejected: `unbound identifier mithrilVerify`. Midnight's limit page says a contract cannot verify a proof made by another system, which is the RISC Zero receipt. There is no Blake2b, Praos VRF, or header-CBOR builtin.
- Compact does not verify the Mithril certificate or the RISC Zero receipt. `attest` checks `keccak256(bound || blockHash)` only. The recovery checker does not re-verify the certificate; the Mithril client does. `ed25519Verify` is a real builtin and is already the gate on hybrid-7. It does not check a Mithril certificate.
- The Mithril proof does not include a Praos VRF, a KES signature, or header CBOR.
- `admit` on the deployed exit-1 still does not read hybrid-7. That contract exports no witness-free reader, and a cross-contract call cannot use a witness. A new pair does: `qvitrn-exit-link` calls `stored` on `qvitrn-exit-book` and refuses a missing receipt. The receipt id matches `qvitrn-hybrid-exit7`. Executed in `scripts/exit-link.test.mjs`. Not deployed. Not a call on `3f2287d2…`.
- `qvitrn-spend-pin` checks the Keccak preimage and `ed25519Verify` on a spend. A bad signature and a bad preimage are refused by that test. token-1 issue, transfer, and burn on the indexed bytecode still compare the word `ed25519` and do not call `ed25519Verify`.
- Mode 1 `f125cd8d…` was not edited. The packed intent was not submitted.
- Mode 1, Mode 2, and both hybrid-4s contracts are still one-key. On 20 December the eight verifying keys stored on this machine (exit-1, the journal-gate deploy key, and the three committee seats) were hashed and compared with the live Preview committees. None match. hybrid-6 `58cd0ce8…` has committee length 0, so no key can sign a change. GitHub artifacts from this account do not contain a sealed deploy key. Evidence: [evidence/deploy-key-search.json](../evidence/deploy-key-search.json).
- Source pins added after a deploy do not protect the indexed bytecode. A new deploy is a new address.
- Keel is not spent from Midnight. Re-read on 20 December: continuity address `addr_test1wr93…` has balance 0. The three 21-ADA outputs are spent (`99e339e1…`, `fb01766b…`, `5772a318…`). Last touch is `d35a603d…` at height 5543207. Evidence: [evidence/continuity-recheck.json](../evidence/continuity-recheck.json).
- Fresh fee wallets were created on 20 December for a new deploy only. Preview `mn_addr_preview17uefzd…`. Preprod `mn_addr_preprod10kmmdx…`. A 2-of-3 committee is stored beside them, mode 0600, outside git. Public record: [evidence/fresh-wallets.json](../evidence/fresh-wallets.json). Nothing is deployed until those addresses hold NIGHT. This does not replace `f125cd8d…`.

## Frozen

Mode 1 `f125cd8d…`, Grade 2 `8d15ef41…`, hybrid-6 `58cd0ce8…`, and firewall `6a952eb4…` were not edited.
