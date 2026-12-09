# Benchmarks

One proved spend, measured. Not a minimum, and not a second machine yet. Key generation is listed apart from proving.

## Machine A (already recorded)

Source: [evidence/hybrid5-complete.json](../evidence/hybrid5-complete.json), the seed-only recovery on hybrid-5 `8b6b569d…`. Run `48184308524`. Lookup id `00ac2e5103834c5b89e0d3ff61b08f4b178513b362e3ee5037c05f6abaaf4fddeb`. Indexer hash `b90a07a14027d20b82dad87f4f2ec690a369e01472d64e5f8fdb3db5fb44580c`. Block 459153. L4.

| Field | Value |
|---|---|
| Machine | GitHub-hosted ubuntu-latest |
| Command | `node chain-hybrid5-recover.mjs` |
| Wall | 19:52.87 |
| Peak RSS | 3,541,096 kB |
| `/usr/bin/time` Swaps | 0 |
| Host swap | in use (`/swapfile` 3G with 1.2G used, `/swap2` 10G with 1.2G used) |
| Proof server | the job's proof server; this file does not invent a version the artifact did not name |

That wall time includes the recovery prove and submit. It is not the 128 s Mode 1 key generation on a 16 GB Linux box, and it is not the 237.85 s hybrid-4s key generation. Those stay key-generation measurements ([SETUP.md](../SETUP.md), [docs/testing/08-hybrid-4s.md](testing/08-hybrid-4s.md)).

## Machine B

Not recorded yet. Actions run [48249070197](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/48249070197) is a GitHub-hosted `ubuntu-22.04` repeat of the same recovery, with compile time written separately. It is still a GitHub-hosted runner, not the owner's machine, and not a different CPU class unless that job's `uname` says otherwise. This row is filled only from that job's artifacts. Until those artifacts exist, machine B is not a measurement.

The owner's own machine, if one is wanted, is still waiting on the owner.
