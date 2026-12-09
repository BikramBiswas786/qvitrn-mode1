# Grade 2s

Deployed. One key. Not usable for governance. Do not deploy another copy.

Address `949d4b7abd0008f71413d4d95c240e061faa168c69a052a4419fd7d29b42e5b6`. Midnight Preview. Run [48184541626](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/48184541626). Block 458720. Deploy lookup id `00578145483459c65daf50b73f0a8843b3e2d92e300bc39bc5f7d19178941ba1d1`. Indexer hash `7f56c9455135eb4dc6962e4a453fe94e0ce9b4b6ae63dcce910ce6679091fb1d`.

Maintenance readback: length 1, threshold 1, counter 0, Schnorr. That is a one-key committee. It is not an immutable lock and not a governed lock. The deploy maintenance key was not saved in the public artifact, so this committee cannot be replaced. `registerA`, `registerB`, `propose`, and `confirm` have not been sent.

Earlier attempts [48143233340](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/48143233340) and [48172203709](https://github.com/BikramBiswas786/qvitrn-prove-run/actions/runs/48172203709) failed before any transaction. They are not this contract. `chain-grade2s.mjs` on prove-run main exits 2 before it reads a wallet seed, and the deploy workflow's first step exits 1 with the same refusal. A second deploy is refused on purpose.

## What the circuits are

The source is prove-run `contracts/qvitrn-grade2s.compact`, not this tree's Grade 2 file.

| Circuit | Role | Verifier key |
|---|---|---|
| `registerA` | registers officer A | 2,073 bytes, SHA-256 `63fe1995382c9f0fd29ce56e7c82c848693644bdb0c169ac937c985b5ef4eb0e` |
| `registerB` | registers officer B | 2,073 bytes, SHA-256 `172e08039c41d5782a685a0c6571baa170b25070b98fab11c3625b19728884a8` |
| `propose` | first half of a mint | 3,225 bytes, SHA-256 `ff86f28721efd604cb4d99d5705c09083344d6b7352bbb9ac8daf8ce69a0df33` |
| `confirm` | second half of a mint | 3,225 bytes, SHA-256 `2e40973a36b46f83989e8cc82cc01c0120b862c9eaabbf3302235a4165a2ccf2` |

A mint is `propose`, then `confirm`. Each circuit is one proof. Two transactions of one proof each is not two people, and it is not dual control. Grade 2 `8d15ef41…` is the same kind of limit in one circuit: one proof holds both openings. That sentence is about Grade 2. It is not a claim that Grade 2s has minted.

## What would be two-party approval

Not this contract.

- Off-chain: two officers approve on separate machines, then one transaction is built. That is the desk-1 design. It is not on chain, and it is not this deploy.
- On chain: a new profile, reviewed before anyone deploys it. This page does not specify that profile.

For any new deploy, the deploy maintenance key has to be saved and split, and the committee handoff has to run, the way the key manager does ([docs/product/key-manager-brief.md](product/key-manager-brief.md)). Grade 2s did not do that. The lesson is [docs/lost-keys.md](lost-keys.md).

## Level

The deploy is L4. No register and no mint have been sent, so there is no L4 mint. This page is not an audit.
