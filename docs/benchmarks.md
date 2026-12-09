# Benchmarks

Two proved recoveries, side by side. Not a minimum. Neither machine is the owner's. Key generation is separate from proving.

## Machine A

Source: [evidence/hybrid5-complete.json](../evidence/hybrid5-complete.json). hybrid-5 `8b6b569d…`. Run `48184308524`. Lookup id `00ac2e5103834c5b89e0d3ff61b08f4b178513b362e3ee5037c05f6abaaf4fddeb`. Indexer hash `b90a07a14027d20b82dad87f4f2ec690a369e01472d64e5f8fdb3db5fb44580c`. Block 459153. L4.

| Field | Value |
|---|---|
| Machine | GitHub-hosted ubuntu-latest |
| Command | `node chain-hybrid5-recover.mjs` |
| Wall | 19:52.87 |
| Peak RSS | 3,541,096 kB |
| `/usr/bin/time` Swaps | 0 |
| Host swap | in use (`/swapfile` 3G with 1.2G used, `/swap2` 10G with 1.2G used) |

## Machine B

Source: Actions run [48249070197](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/48249070197). Same contract, a new recovery. Lookup id `00c85abd34919c2ec95627861b69606ec49d407cd5bd6c296aca6905f363c07eda` (the other identifier `00e437a774e2a7eebff04ba4dcbd5ff0955acf169c95bdbb73018fe59fcdca76d0` also resolves). Indexer hash `29ec12457b5189efe0b09276a8b3e3149710438d3daafe3db1a6893c2f92ec67`. Block 463456. L4. The transcript stored the hash in `tx`, not the lookup id.

| Field | Value |
|---|---|
| Machine | GitHub-hosted ubuntu-22.04. Ubuntu 22.04.5 LTS. Kernel `6.8.0-1073-azure`. x86_64. 2 CPUs. 7.8 GiB RAM. |
| Still | A GitHub-hosted runner. Not the owner's machine. Same CPU class as a typical GitHub x86_64 runner, not a different architecture. |
| Key generation | `compact compile qvitrn-hybrid-5.compact managed`. Wall 3:58.16. Peak RSS 3,617,232 kB. Process swaps 0. |
| Prove and submit | `node chain-hybrid5-recover.mjs`. Wall 16:09.13. Peak RSS 3,645,280 kB. Process swaps 0. The transfer's own `submitWallMs` was 251915. |
| Proof server | 9.0.2 |
| Swap snapshot | Taken before the extra swap file. `/swapfile` 3G, 0 used. The workflow then adds 10G. This artifact has no later `swapon` sample, so host swap during the prove is not claimed. |

The in-TTL resubmit of the same finalized bytes returned without an exception and without a transaction id in the transcript. The indexer shows no second contract action for it. That is not a second inclusion. A second proof of the same transfer arguments failed locally: `failed assert: pq rejected`. The transcript labels that failure L4 because the stack path contains `node_modules` and the classifier treats the substring `node` as a node error. The assert is local. It is L3. No node body was returned.

## Not this table

The owner's own machine is still waiting on the owner. The 128 s Mode 1 key build and the 237.85 s hybrid-4s key build stay key-generation measurements.
