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

Checked on 8 December 2026 for tag `preview-reviewer-2026-12-08`:

- `npm test`: 95 pass, 0 fail (25, then 70).
- `npm run keyof` and `python3 checker/check-keyof.py`: `c734ab74…`.
- `npm run check-evidence`: `found 92, missing 0, other-contract 0, unlisted 0`.
- `npm run hybrid4:deploy-gate`: exit 2. That is correct.
- `npm run secret-scan`: `secret scan ok`. The earlier failure was the scanner matching its own test fixture. Test files are skipped. The detector still rejects an assigned seed.

`npm run read-preview` needs the public Preview indexer. Compile commands need Compact 0.37.0 and are listed in [docs/COMMUNITY.md](docs/COMMUNITY.md). A `--skip-zk` compile is not a proof.

There is no `independent/keyof_check.py` and no `scripts/hybrid4-guards.test.mjs`. Do not run those.

## Not in this release

The immutable-lock or governed-lock choice, negative probes, SFT and data actions on hybrid-4s, hybrid-5, an audit, and Preprod. See [STATUS.md](STATUS.md).
