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

Checked on 8 December 2026, clean clone of `2946ce8`, on a machine with no Compact compiler:

- `npm test` first process: 22 pass, 0 fail. These do not need Compact.
- `npm test` second process: 52 pass, 7 fail. The seven failures are `compact: command not found` while loading `arithmetic-replay`, `fungible-1`, `governance-1`, `nft-1`, `nft-auth-1`, `sft-et-1`, and `token1`. Those files compile on import. A missing compiler is not a failed vector.
- `npm run keyof` and `python3 checker/check-keyof.py` (after `pip install -r checker/requirements.txt`): `c734ab74…`.
- `npm run check-evidence`: `found 92, missing 0, other-contract 0, unlisted 0`.
- `npm run hybrid4:deploy-gate`: exit 2. That is correct.
- `npm run secret-scan`: `secret scan ok`.

`npm run read-preview` needs the public Preview indexer. The seven vector files, and every `npm run compile:*` command, need Compact 0.37.0. A `--skip-zk` compile is not a proof. The compile commands are in [docs/COMMUNITY.md](docs/COMMUNITY.md).

There is no `independent/keyof_check.py` and no `scripts/hybrid4-guards.test.mjs`. Do not run those.

## Not in this release

The immutable-lock or governed-lock choice, negative probes, SFT and data actions on hybrid-4s, hybrid-5, an audit, and Preprod. See [STATUS.md](STATUS.md).
