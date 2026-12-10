# Repository map

The canonical source is [BikramBiswas786/qvitrn-mode1](https://github.com/BikramBiswas786/qvitrn-mode1). This login cannot push there (403). The fork that holds this follow-up is [biswasbikram016/qvitrn-mode1](https://github.com/biswasbikram016/qvitrn-mode1), branch `agent/71-evidence`. The owner merges that branch.

Preview proving CI is [biswasbikram016/qvitrn-prove-run](https://github.com/biswasbikram016/qvitrn-prove-run). It exists because the older account ran out of free GitHub-hosted proving minutes. The fee wallet stays in `local-secrets/` on that private runner. It is not copied into this repository.

Run 15 evidence is [evidence/rehearsal.json](../evidence/rehearsal.json). The same bytes are kept as [evidence/rehearsal-run15.json](../evidence/rehearsal-run15.json) because a later rehearsal overwrites `rehearsal.json`. SHA-256 `0df66c023910d3cbfbe84283e486e2928e85c315842208ac2a11e9110de12769`. The Actions artifact zip SHA-256 is `27f50871a8cf700d771b08b0a11e89aec7473d31be6a8bf91d9cf008173a930f` on [run 48614647270](https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270). Artifacts expire. Keep this copy.

`node scripts/check-rehearsal.mjs` accepts that record without calling the indexer. `npm run check-evidence` checks it after the indexed runs.
