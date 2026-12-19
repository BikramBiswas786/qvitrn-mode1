# MIP #462 — hash-only soundness note

This note is not an accepted Midnight Improvement Proposal. MIP #462 stays open. Nothing here changes a deployed Preview or Preprod contract. Frozen addresses stay frozen: Mode 1 `f125cd8d…`, Grade 2 `8d15ef41…`, hybrid-6 `58cd0ce8…`, firewall script `6a952eb4…`. The 111 Preview records are not edited.

Compact proofs are still elliptic-curve zk-SNARKs. Cardano and Midnight are not post-quantum chains. This note records what the five research pods actually check, and what they do not.

## Pod A — XMSS-Keccak inside Compact

Source: [contracts/qvitrn-slh-dsa.compact](../contracts/qvitrn-slh-dsa.compact).

Height 10, Winternitz `w = 16`, 67 chains (64 message nibbles plus 3 checksum nibbles). The spend circuit has no Ed25519 verify. `compact compile --skip-zk` with Compact 0.37.0 (commit `60d8bf03033698ffcad47d905f861fcfae639859`) emits `spend.zkir`:

| item | value |
|---|---|
| keccak256 opcodes | 1026 |
| instructions | 7402 |
| zkir bytes | 785968 |
| zkir sha256 | `1171794d1527dbf401f2da0f51263c05cab4bd812af81beb05b7f0256c553aee` |
| proving key | not generated |

1026 is `67 × 15` chain steps, plus 20 Merkle hashes (both orders at each of 10 levels, then a select), plus 1 leaf. The earlier "~550 calls" estimate counted one hash per level and fewer unrolled chain steps. The opcode count is the one that compiled.

`zkir-v3 compile` was then run on that ZKIR. On this host (`MemTotal` 4,024,312 kB, `swapon` refused) RSS climbed from 447,068 kB to 3,258,656 kB in 72 seconds, about 38 MiB/s, and was still climbing. The process was killed there. `spend.prover` and `spend.verifier` were still 0 bytes. The circuit typechecks. Its proving key does not fit in 4 GiB, and the finished key size is unknown because keygen never reached a write. The same compiler did finish the 1-Keccak journal gate (prover 22,025,274 bytes). Numbers are in [docs/xmss-keccak-keygen.json](xmss-keccak-keygen.json).

The proof system that would wrap this circuit is still the Compact elliptic-curve SNARK. The signature relation is hash-based. The zero-knowledge wrapper is not. Deployed Preview and Preprod contracts are unchanged and still use Ed25519 plus one preimage. This circuit does not replace them.

## Pod B — 4096-leaf WOTS accumulator on Cardano

Source: `receipt-escrow` `on-chain/validators/xmss_treasury.ak`. Aiken v1.1.24, Plutus V3. Depth 12, 4096 leaves, 512-byte spent bitmask. The hash is BLAKE2b-256, the same family as Keel WOTS. It is not Keccak. Keel and Q-VITRN meet only at `midnightBound`.

`aiken check`: 49 passed, 0 failed. The open that matters:

| test | mem | cpu |
|---|---:|---:|
| wots_leaf_opens_once | 4,041,237 | 1,316,181,120 |
| cap | 4,200,000 | 1,400,000,000 |

That test is one 67-chain open, the depth-12 path, the bitmask write, and a second open that stops on the spent bit. It is under the cap. It is not a mainnet submission.

## Pod C — header chain, not a light client

Source: `receipt-escrow` `coprocessor/ouroboros-zk-client/`.

On the Koios Preprod fixture the checker accepts 8 blocks, heights 5535988 through 5535995, tip `56414fd3…`, and finds recovery `02b499a7…` in the tip's transaction list. `midnightBound` recomputes to `08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4`. The journal `qvitrn-zk-bridge` is built to hash is

`keccak256(midnightBound || tip) = f503313edda9a1a55261a4e9df78b859fc2be4c3643ed6a78b731d0c6bd4000e`.

Koios `block_info` did not return header CBOR, a VRF proof, or a KES signature. Linkage is `parent_hash` plus height and slot direction. A raw BLAKE2b-256 header hash is tested only on bodies this crate hashes itself. At fetch time the tip had 1617 confirmations, which is under `k = 2160`.

There is no SP1 proof. Succinct's own table says local SP1 proving wants 8 GB for a mock or network proof and 16 GB for a core proof. This host has 4,024,312 kB and `swapon` is not permitted, so that prover was not started.

A RISC Zero proof was produced. `r0vm` 3.2.0, `RISC0_DEV_MODE=0`, segment limit 2^16. The guest checks the same Koios fixture the native checker checks: eight parent hashes link, heights step by one, slots increase, and the recovery transaction string is in the tip's transaction list. It then commits `keccak256(midnightBound || tip)`. Peak RSS of `r0vm` stayed near 582 MB. A second process loaded the receipt file and `receipt.verify` accepted image id `4945ce5b666115a2df13a3cf4fbf61bd346bd6419f0fbe154189d94d1be20c26`. The journal is `f503313edda9a1a55261a4e9df78b859fc2be4c3643ed6a78b731d0c6bd4000e`. The bincode receipt is 873,104 bytes, sha256 `20b14f83f1f964cd899e66c654264b627f3d28f89ebaec4e803e12c17062b72b`. The seal itself is 218,076 bytes plus the 32-byte journal. It is a STARK of that guest. It is not a Praos VRF check, not a KES check, and not a hash of header CBOR, because Koios did not return those bytes. `qvitrn-zk-bridge` does not verify this receipt. It only checks that the journal equals `keccak256(bound || blockHash)`, which anyone who knows those two public values can satisfy. Source and the receipt are in `receipt-escrow` under `coprocessor/ouroboros-risc0/` and `evidence/risc0-header-receipt.bin`.

## Pod D — Compact journal gate, keys generated

Source: [contracts/qvitrn-zk-bridge.compact](../contracts/qvitrn-zk-bridge.compact).

`attest` discloses `bound`, `blockHash`, and `journal`, requires `journal == keccak256(bound || blockHash)`, and then writes `attestedKeel`. That is one Keccak check. Anyone who knows the two public inputs can pass it. It does not verify a STARK, a VRF, or a KES signature.

That call is now on Midnight Preview. Contract `d5b269810c1c7cad7d1642bba8a5958e0e30c640dd2baafa75495c6a352a1215`, maintenance 2-of-3, counter 1. Deploy `6d9b6f2c…` block 613558, handoff `841b68fa…` block 613567, `attest` `4ced0704…` block 613578. The indexer state contains `midnightBound` `08a36527…`, Preprod block hash `56414fd3…` (height 5535995), and journal `f503313e…`. Record: [evidence/zk-bridge-preview.json](../evidence/zk-bridge-preview.json). This is not the Mode 1 intent. That intent was not submitted, and Mode 1 `f125cd8d…` was not edited.

Full `compact compile` (not `--skip-zk`) succeeded:

| file | bytes | sha256 |
|---|---:|---|
| attest.prover | 22,025,274 | `984f0b7cf9e1578866dcd544ea91416bb4a53f2cca95155cdd806163dcf5320f` |
| attest.verifier | 2,073 | `5d30d6e26ae4688a79f9c539ce15dbf2f29b6c2838cf12d27fbc52552c3d79df` |

Keys are in [contracts/compiled/qvitrn-zk-bridge/](../contracts/compiled/qvitrn-zk-bridge/). The verifier key is an elliptic-curve SNARK key. It is not a post-quantum seal of the Cardano header.

## Pod E — Keccak AIR and FRI

Source: [research/pq-zk-ligero/](../research/pq-zk-ligero/).

The statement is `keccak256(domain || contract || account || secret) == key_of`. The witness is the bit trace of one Keccak-f[1600]. The field is Goldilocks `P = 0xFFFFFFFF00000001`. There is no elliptic curve, no pairing, and no trusted setup.

The low-degree test is 8 queries on a 256-point domain against a polynomial of degree less than 128:

`(128/256)^8 = 2^-8`.

That is the soundness this build can claim. It is not 128-bit soundness. FRI folds 256 evaluations down to 4 and checks that those 4 points have degree at most 2. Each query opens a full trace row (width 9600), so the proof is about 1.2 MB. The opened rows are not committed; the roots and the timings are.

Release run, honest witness, wrong key refused (`docs/pq-zk-ligero-bench.json`):

| item | value |
|---|---|
| key_of | `a319c66610e25cc2e7501f7ed535e134b892d8fe9a6662ba7e53b48b665773a0` |
| row_root | `28f910a1fc27f56659cd58c3cb43e256c1d6e260bf91622cbf615c8dbcbd2caf` |
| prove | 1104 ms |
| verify | 63 ms |
| proof bytes | 1,242,256 |
| wrong key | refused |

A quantum computer that breaks the Compact SNARK does not, by that fact, forge this FRI transcript. A classical adversary who can hit a `2^-8` Schwartz–Zippel collision can. Do not quote this prover as the soundness of a live Q-VITRN spend.

## What remains classical

- Midnight authorization on the deployed profiles is still Ed25519 plus one Keccak preimage. Pod A is a new circuit. It is not swapped in.
- The Pod A and Pod D zero-knowledge proofs, if produced, are Compact SNARKs.
- The Cardano check trusts the Koios payload for parent linkage. It is not an Ouroboros Praos light client.
- No ML-DSA, no Falcon, no mainnet, no claim of end-to-end post-quantum.
