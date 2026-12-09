# Testing

Preview reviewer release. Maintenance locks pending. Negative probes pending. Not audited.

Start at [docs/testing/README.md](docs/testing/README.md). One guide per model. Public transaction ids only. Never post a seed, secret, preimage, or private key.

## Commands a clean clone can run

```bash
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git
cd qvitrn-mode1
npm ci
npm test
npm run keyof
pip install -r checker/requirements.txt
python3 checker/check-keyof.py
npm run read-preview
npm run check-evidence
npm run secret-scan
npm run hybrid4:deploy-gate
```

Checked on 8 December 2026, clean clone, on a machine with no Compact compiler:

- `npm test`: 92 pass, 0 fail (29, then 63). Commit `1efe0e4` was 22 then 52. The circuit files are not in this command.
- `npm run test:circuits`: needs Compact 0.37.0. It type-checks the local profiles and runs those vectors. It is not part of the clean-clone command.
- `npm run keyof` and `python3 checker/check-keyof.py` (after `pip install -r checker/requirements.txt`): `c734ab74…`.
- `npm run check-evidence`: `found 111, missing 0, other-contract 0, unlisted 0`, then `negative.json ok`. Before hybrid-6 register and issue the line was found 109. Before the hybrid-6 deploy and lock the line was found 107. Tag `preview-phase-2026-12-09` printed found 106. Commit `1efe0e4` printed found 98. The 8 December line, before hybrid-5 register, issue, and transfer, was found 92.
- `npm run hybrid4:deploy-gate`: exit 2. That is correct.
- `npm run secret-scan`: `secret scan ok`.

`npm run read-preview` needs the public Preview indexer. `npm run test:circuits` and every `npm run compile:*` command need Compact 0.37.0. A `--skip-zk` compile is not a proof. The compile commands are in [docs/COMMUNITY.md](docs/COMMUNITY.md).

There is no `independent/keyof_check.py` and no `scripts/hybrid4-guards.test.mjs`. Do not run those.

## Not in this release

A governed committee of 3 or more keys, SFT and data actions on hybrid-4s, an independent audit, and Preprod. See [STATUS.md](STATUS.md). hybrid-5 is deployed and locked. Register, issue, and transfer are recorded in evidence/runs.json run 48142905520.
