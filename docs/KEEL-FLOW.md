# Keel flow

The cross-chain link is a hash of public bytes. It is not a bridge and it does not change the Midnight proof.

`evidence/keel-qvitrn-flow.json` is the descriptor. Keel continuity stores `blake2b-256` of those bytes. This repository stores `keccak-256` of the same bytes, which is the hash Q-VITRN already uses for preimage locks and receipts.

| | |
| --- | --- |
| Bind tx | [`5772a318…`](https://preprod.cardanoscan.io/transaction/5772a318147716b7cd0acb772dfc26656b8328d3ff21b16089a1f085366de38e) |
| BLAKE2b commit | `fb5204d6…` |
| Keccak commit | `9f190f7e…` |

The descriptor names the indexed Preprod contracts from run 49734027026. Spending the continuity output reveals the descriptor. It does not spend a Q-VITRN balance, and a Q-VITRN receipt does not spend the Keel vault. Not ML-DSA. Not end-to-end post-quantum. Not mainnet.
