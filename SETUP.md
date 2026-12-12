# Setup and testing

## How to test (short version)

Repo: `BikramBiswas786/qvitrn-mode1` (public). Hosted desk: <https://qvitrn-mode1-desk.netlify.app/> and <https://qvitrn-standard.netlify.app/> (same review build). Midnight Preview only. Nothing in this short version sends a transaction. The only step that does is step 8: one fee wallet, one issue, one spend, one evidence file.

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git && cd qvitrn-mode1
npm install                       # Node 22.6+; about 3 s with a warm npm cache
npm test                          # two halves, both always run: 52 then 66 tests, fail 0 (missing tools show as skipped)
npm run keyof                     # recomputes the published keyOf vector c734ab74…
npm run read-preview              # live Mode 1 / Mode 2 / Grade 2 state from the Preview indexer (about 3 s)
npm run check-evidence            # last line: found 111, missing 0, other-contract 0, unlisted 0
npm run desk                      # desk page on http://127.0.0.1:8080/
```

Optional: compile with Compact 0.37.0 (step 3) and run the proof server 9.0.2 on 127.0.0.1:6300 (step 6). To send one issue and one spend on Preview from a single wallet, see step 8. Limits: README.md. Custody rule and known issues: SECURITY.md.

Primary evidence is the indexer transaction hash of each run, re-checked by `npm run check-evidence`. Links to `qvitrn-prove-run` are private runner logs; they return 404 without access and are not needed to check the hashes.

## Full guide

Steps 1 to 7 are read-only or local: they send nothing. Only step 8 sends transactions (Midnight Preview only). Run every command from the repo root. The 16 GB figure below is the machine used for key generation on 2026-12-06. It is not a minimum RAM requirement for a spend. One measured hybrid-5 recovery (`node chain-hybrid5-recover.mjs` on GitHub-hosted ubuntu-latest) took wall 19m53s, peak RSS 3,541,096 kB, process swaps 0, with the runner's swap files already in use. No minimum is invented from that single run. See [docs/benchmarks.md](docs/benchmarks.md).

| Step | What | Sends a transaction? | Time here |
|---|---|---|---|
| 0 | Prerequisites | no | depends on what you have |
| 1 | Clone and install | no | under 10 s (warm npm cache) |
| 2 | Unit tests | no | about 10 s |
| 3 | Compile the contracts (optional; needed for step 8) | no | under 1 s each; about 2 min with proving keys |
| 4 | Check `keyOf` and the intent | no | under 1 s |
| 5 | Read the live Preview contracts | no (read only) | about 3 s |
| 5b | Re-check the Preview runs and verifier keys | no (read only) | about 50 s |
| 6 | Desk page and proof server | no | a minute |
| 7 | Custody CLI (optional) | no | under 1 s |
| 8 | Single-wallet tester run on Preview | **yes, Preview** | waits: Dust up to 60 min, deploy up to 15 min, each proof up to 10 min |

## 0. Prerequisites

| Tool | Version | Needed for | Check with |
|---|---|---|---|
| git | any | clone | `git --version` |
| Node.js | 22.6 or newer (tested with 24.22.1) | everything | `node --version` |
| npm | comes with Node (tested with 11.21.1) | install | `npm --version` |
| Compact compiler | 0.37.0, via the `compact` installer | step 3 and step 8 | `compact compile --version` → `0.37.0 (60d8bf030 2026-12-01)` |
| xz (`xz-utils` on Debian/Ubuntu) | any | the Compact installer unpacks a `.tar.xz` | `xz --version` |
| Python 3 + `pycryptodome` | optional (tested with Python 3.13.5) | second keyOf checker in step 4 | `python3 --version` |
| Docker | optional for steps 1 to 7, needed for step 8 on your own machine | proof server `midnightntwrk/proof-server:9.0.2` on 127.0.0.1:6300 | `docker --version`, `docker run --rm hello-world` |
| RAM | 2 GB for steps 1 to 7; about 8 GB plus swap for step 8 | spend proof | `free -g` |
| Network | HTTPS to github.com, registry.npmjs.org and `indexer.preview.midnight.network` | install, steps 5, 5b, 8 | |

If this fails: `node --version` under 22.6 → `npm test` fails on `--experimental-strip-types`; install a current Node (22.6+). Missing `xz` → the Compact installer stops while unpacking; install `xz-utils` (Debian/Ubuntu) or `xz` (Homebrew), then rerun the installer.

## 1. Clone and install

Time: under 10 s here (clone plus `npm install` with a warm npm cache; a cold cache downloads about 180 packages).

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git
cd qvitrn-mode1
npm install                       # or: npm ci   (installs exactly what package-lock.json pins)
```

Expected (real output, 2026-12-06 IST):

```
npm warn deprecated node-domexception@1.0.0: Use your platform's native DOMException instead
npm warn deprecated @substrate/connect@0.8.11: versions below 1.x are no longer maintained

added 179 packages, and audited 180 packages in 3s
...
1 high severity vulnerability
```

npm 11 may also print `install-scripts … not yet covered by allowScripts` for `classic-level` and `msgpackr-extract`; nothing in steps 1 to 7 needs them. The one "high severity vulnerability" is `ws` 8.18.3, which `package.json` pins for the Midnight SDK (advisories GHSA-58qx-3vcg-4xpx, GHSA-96hv-2xvq-fx4p, GHSA-37g9-w4hg-h9qr). It is a known issue of this review build, not something to fix with `npm audit fix --force` (that moves `ws` outside the pinned range).

If this fails: `git clone` asks for a password → check the URL (the repo is public and needs no login). `npm install` fails with `EBADENGINE` or a syntax error → Node is older than 22.6. A network error → retry; npm needs registry.npmjs.org.

## 2. Unit tests

Time: about 10 s.

```sh
npm test
```

Expected: both halves run, even if the first fails, and the run ends with a totals block. Real output at `935a18d` plus this change, with Compact 0.37.0 and `pycryptodome` installed:

```
npm test totals
  first half: 52 tests, 52 pass, 0 fail, 0 skipped (exit 0)
  second half: 66 tests, 66 pass, 0 fail, 0 skipped (exit 0)
  total: 118 tests, 118 pass, 0 fail, 0 skipped
```

On a machine without the Compact compiler or without `pycryptodome`, the same run is 113 pass, 0 fail, 5 skipped. Each skipped test is listed with its reason: four need the Compact compiler (`compact compile --version` must work), one needs `pip install -r checker/requirements.txt`. Skipped is not passed. `npm run test:circuits` sets `QVITRN_REQUIRE_TOOLS=1`, so there a missing tool is a failure, and it needs Compact 0.37.0. Do not read a green `npm test` as those circuit files having run.

The tests write only to temporary directories. The keychain test uses a fake keychain hook (`QVITRN_KEYCHAIN`), not your real keychain. No test touches the network except through fakes.

If this fails: a `fail` count above 0 → read the first `not ok` line. A failure in `tester.test.mjs` "git-ignored" means git is not on `PATH` or you are not inside the clone.

## 3. Compile the contracts

Optional for steps 4 to 7; **required for step 8** (with keys). Time: the installer depends on your download speed; each compile without keys under 1 s here; with keys about 2 min.

Install the compiler once, then pin 0.37.0. The installer needs `xz` on `PATH` (Debian/Ubuntu: `sudo apt-get install xz-utils`).

```sh
curl --proto '=https' --tlsv1.2 -LsSf https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh | sh
export PATH="$HOME/.local/bin:$PATH"
compact update 0.37.0
compact compile --version        # 0.37.0 (60d8bf030 2026-12-01)
```

Compile without proving keys (fast):

```sh
npm run compile:mode1     # -> managed/mode1
npm run compile:mode2     # -> managed/mode2   (qvitrn-rev-3)
npm run compile:grade2    # -> managed/grade2
npm run compile:token1    # -> managed/token1
npm run compile:hybrid4   # -> managed/hybrid4   (source compiles; not a deployed Preview contract)
npm run compile:hybrid4s  # -> managed/hybrid4s  (source compiles; Preview register+issue only, see EVIDENCE.md)
```

Expected: each exits 0 with no output (measured 0.6 s each), and `managed/<name>/contract/index.js` exists. `managed/` is git-ignored.

With proving keys (this is what step 8 needs):

```sh
npm run compile:mode1:keys
ls -l managed/mode1/keys
```

Expected: `spend.prover` is 553,678,623 bytes (529 MiB) and `register.prover` 276,840,654 bytes. Measured: 128 s on a 16 GB Linux box.

If this fails: `compact: command not found` → run the `export PATH=…` line, or open a new shell. `compact compile --version` shows another version → `compact update 0.37.0`. The keys compile is killed or very slow → it needs several GB of RAM; close other programs or add swap.

## 4. Check `keyOf` and the intent against the published vector

Time: under 1 s.

JavaScript:

```sh
npm run keyof
```

Expected (real output):

```
ok c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1
ok wordOf(25) 545bd83f11ea144bbad616cbd6b3b7bdc1bce29111f4d03e2c9b894750ed57ea
ok intent issue 25 9f89be7b2ded2fa22c6a7d2891141a77315828f4b1d10e30c72fe40df445b72a
refused empty next key
refused reused commitment
refused cross-contract commitment
refused Grade 2 domain
refused other account
```

Python (an independent implementation from MIP #462; a few seconds including the venv):

```sh
python3 -m venv .venv
.venv/bin/pip install pycryptodome
.venv/bin/python checker/check-keyof.py
```

That path is `checker/check-keyof.py`. It is the Python checker that exists, and it is the file `npm test` runs from `scripts/supply-chain.test.mjs`. There is no `independent/keyof_check.py`.

Expected: the same `ok c734ab74…` line and the same 5 `refused …` lines.

To compute a commitment for your own test inputs (never paste a real secret):

```sh
node scripts/keyof.mjs --contract 1111111111111111111111111111111111111111111111111111111111111111 --account account-a --secret 0707070707070707070707070707070707070707070707070707070707070707
# c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1
```

If this fails: a different hash → a checker or vector file was changed (`checker/vectors-hybrid3.json`, `scripts/keyof.mjs`, `scripts/tester/encoding.mjs`); run `git status` and restore them. Python `ModuleNotFoundError: Crypto` → install `pycryptodome` inside the venv, not `pycrypto`.

## 5. Read the live Preview contracts (read-only)

Time: about 3 s.

```sh
npm run read-preview
```

This calls `https://indexer.preview.midnight.network/api/v4/graphql`, decodes the Mode 1 and Mode 2 ledgers with `@midnightntwrk/ledger-v9`, and prints the maintenance committee and a SHA-256 of each contract's state. Real output on 2026-12-06 (IST):

```
mode1 f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c
  maintenance committee length 1 (threshold 1, counter 1)
  state sha256 cc2fd4dd87bc1e86a65e8a2cdd9b19dea1a8cb27f8f5f70537edf890b392aeab
  minter account-a
  account account-a balance 18 commitment 75093a6a2f39d971ae887866e17ed010ee8fdf7e42e4c83c585dcc2f50179e8c
  account account-user balance 7 commitment 8281ea051076a098cf9b0813166401791670fdff568ce0bb7e45ce18b86ca32d
  account user balance 0 commitment 79ca3dd5b40bf06ddd8519e99c057c65f5201473de3bfec4cd9880d2ea5a04fb
mode2 7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2
  maintenance committee length 1 (threshold 1, counter 1)
  state sha256 5c27035f1b6cba266f139aaaffde68548d812410c7f9f3289fec70624a553583
  minter account-a
  account account-a balance 17 commitment 77ba86a350da1fa1f043c859e9d7c95916787295c0d8613aa783404e33784b08
  account account-user balance 8 commitment 6ce9f9adc29e74a6355af2f0e4849e4864ed9842163d813513a00c4997b49f46
  account user balance 0 commitment a86365cb80c7ac377f1a3b0a8afbb6e18ab8d41b9bf9b505a1d90da4e5d08af7
grade2 8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a
  maintenance committee length 0 (threshold 1, counter 1)
  state sha256 4d353d7c9a9aec3569d2677034c232372e0168b264fb029aed1abb0ed5abc705
```

Balances, commitments and state hashes change whenever someone spends on Preview. The block above is after Mode 1 desk spend `0033e474…` (run 47565937779, block 413969) and Mode 2 holder spend `00f1f004…` (run 47573209450, block 414736). What should hold:

- `account-user`'s commitment is not a hash you can open: the secret is private. You can check that it is 32 bytes and that it changes after each spend.
- **Known limit:** Mode 1 and Mode 2 show a one-key maintenance committee (length 1, threshold 1). The authority-lock claim is checked on Grade 2, which shows length 0.

Account `user` is retired. Its live commitment can be recomputed by anyone, because it was registered with the vector's published test secret (SECURITY.md, known issue 7). The hash lock is void; a spend still needs the Ed25519 key, which is in the private runner history:

```sh
node scripts/keyof.mjs --contract f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c --account user --secret 0707070707070707070707070707070707070707070707070707070707070707
# 79ca3dd5b40bf06ddd8519e99c057c65f5201473de3bfec4cd9880d2ea5a04fb   (same as "account user … commitment" above)
```

If this fails: `fetch failed` or a timeout → the Preview indexer is unreachable from your network; retry later. Different balances or hashes → someone spent on Preview since this was written; the rules above still apply.

## 5b. Re-check the Preview runs and the deployed verifier keys (read-only)

Time: about 50 s (it looks up every listed transaction on the indexer).

```sh
npm run check-evidence
```

Expected last line (real output, 2026-12-07): `found 83, missing 0, other-contract 0, unlisted 0`. Above it, one `ok … | block … | hash …` line per transaction. EVIDENCE.md lists every row. The indexer hashes, not the private runner links, are the public evidence. The three identifiers added after the earlier `found 80` line are the hybrid-4s deploy, register, and issue on `ca9d320d…`. On 8 December 2026 the continue spends and the second hybrid-4s contract were added to evidence/runs.json. On commit `1efe0e4`, evidence/runs.json also records hybrid-5 register, issue, and transfer (run 48142905520), and that checkout printed `found 98`. After the later hybrid-5 spends and the Grade 2s deploy, tag `preview-phase-2026-12-09` printed `found 106, missing 0, other-contract 0, unlisted 0`. Run 48249070197 added one recovery. Run 48319799409 added hybrid-6 register and issue. The last line on this tree is `found 111, missing 0, other-contract 0, unlisted 0`. Before that the line was `found 109`. Use the 111 line. The throwaway handoff is in evidence/handoff-preview.json and is not one of those rows.

If you compiled Mode 1 with keys (step 3), compare its verifier keys to the deployed contract:

```sh
npm run check-verifier-keys -- mode1
# MATCH register (3225 bytes deployed, 3225 local)
# MATCH spend (3225 bytes deployed, 3225 local)
```

If this fails: `missing` above 0 → the indexer did not answer for some transactions; rerun. `unlisted` above 0 → a new action landed on a listed contract after EVIDENCE.md was written; open an issue with the output. `check-verifier-keys` prints `MISSING register: … (compile with keys first)` → run `npm run compile:mode1:keys` first. `DIFFER` → your compiler is not 0.37.0 or the contract file was changed.

## 6. Run the desk page locally, and the proof server

Time: about a minute (plus the Docker image download the first time).

```sh
npm run desk                      # prints: desk on http://127.0.0.1:8080/   (PORT=9000 npm run desk to change)
```

The local proof server (Docker), in another terminal. Step 8 needs it; the desk only reports whether it answers:

```sh
docker run -d --name proof-server -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:9.0.2
npm run proof-server:check        # PASS proof server 9.0.2 at http://127.0.0.1:6300
```

`proof-server:check` refuses any non-loopback URL, prints `attempt n/30` and the seconds left, and waits up to about 90 s. With nothing listening it ends with (real output):

```
waiting for proof server (attempt 30/30, 3s left)…
FAIL proof server. Expected 9.0.2 at http://127.0.0.1:6300/version. Last: fetch failed
```

What each tab should show:

| Tab | Expected |
|---|---|
| Sample | "Live Grade 2 state matches (sha256 4d353d7c9a9a…)", then Issued 1 · Cap 100 · Left 99 and four holders. If Grade 2's state has changed since the page was written, it says so and hides the figures. |
| Hold | Account `account-user`, a note that balances are read by `npm run read-preview`, a disabled Send button, and the custody notice. With no proof server: "No proof server answered on this machine." With one: "A proof server answers on 127.0.0.1:6300. This page still does not prove or submit." |
| Audit | keyOf checker: `keyOf: PASS`, expected = got = `c734ab74…`, and 5 PASS lines. Live contracts: Mode 1 "committee 1, still changeable", Mode 2 "committee 1, still changeable", Grade 2 "committee 0". |
| Prove | The `docker run` line above and the "Before every send" list. Status matches the Hold tab. |
| Spec | The lock in plain words, the three addresses, a link to MIP #462. |

### Hosted copy

The same page is hosted at <https://qvitrn-mode1-desk.netlify.app/>. Sample and Audit work there as in the table. The proof-server line is different: a page on an https site can only reach `http://127.0.0.1:6300` if

1. the browser allows it (Chrome 142 and later asks for "local network access" for the site; allow it), and
2. the proof server answers with an `Access-Control-Allow-Origin` header.

Checked here with Chrome 156 and a stand-in server on port 6300 (not the real proof server): without the permission Chrome blocks the request; with the permission but without the CORS header it is still blocked; with both, the page shows "A proof server answers". Whether `proof-server:9.0.2` sends that header was not checked here (no Docker). If the hosted page says "Not answering" while `npm run proof-server:check` passes, use the local desk (`npm run desk`), which reaches the proof server through its own loopback forwarder.

The hosted page also logs one Content-Security-Policy error for an inline script. It comes from the Netlify toolbar script that Netlify adds to the page, not from `desk/` (blocking `/.netlify/scripts/hud` removes it).

The same page is also at <https://qvitrn-standard.netlify.app/>. Both URLs are the review build. Send stays disabled.

If this fails: `EADDRINUSE` from `npm run desk` → port 8080 is taken; use `PORT=9000 npm run desk`. `proof-server:check` fails → `docker ps` should list `proof-server`; if Docker says permission denied on Linux, add your user to the `docker` group (then log out and in) or prefix `sudo`. Bind the port to `127.0.0.1` only: the proof server sees your secrets.

## 7. Optional: the custody CLI (local only)

This is the store-before-proof gate on its own. It does not prove or send anything. Time: under 1 s.

```sh
mkdir -p ./custody && chmod 700 ./custody
(umask 077 && head -c 24 /dev/urandom | base64 > ./custody/pass.txt)
chmod 600 ./custody/pass.txt    # -rw-------, same 0600 mode as the secret, backup and receipt
npm run -s desk-cli -- --account account-test --passphrase-file ./custody/pass.txt --dir ./custody
# {"ok":true,"where":"file"}        ("keychain" if secret-tool / security / PasswordVault stored and read it back)
npm run -s desk-cli -- --check --account account-test --dir ./custody
# {"verified":true,"where":"file"}
ls -l ./custody                     # account-test.{secret,backup.json,receipt.json,successor} and pass.txt, all -rw-------
```

`./custody/` is git-ignored. A passphrase under 8 characters exits 2 with `{"ok":false}` and writes nothing. Running the first command again while a next secret is armed **keeps** that pending secret (`reused`); it is only replaced after the chain shows the rotation. See SECURITY.md, known issue 1 (fixed). Without `--dir` it writes to `~/.qvitrn/mode1/`.

If this fails: `{"ok":false}` → the passphrase file is shorter than 8 characters or readable by others (`chmod 600`).

## 8. Single-wallet tester run on Preview (last step; sends transactions)

> **This step sends transactions on Midnight Preview.** One fee wallet pays the fees. Do the prerequisites in the table below first (steps 1, 2, and 3 with keys, plus the proof server from step 6). Preview only, test tokens only; never use real funds.

The scripts refuse any other network: the network id must be `preview` and the indexer and relay hosts must be `indexer.preview.midnight.network` / `rpc.preview.midnight.network` (`scripts/tester/preview.mjs`). They refuse any proof server that is not on 127.0.0.1 or does not answer `9.0.2` on `/version`, and check again right before each proof and before each broadcast.

### What the run does (`scripts/tester/tester-run.mjs`)

One wallet, one fresh contract, one issue, one spend:

1. **One fee wallet.** `npm run tester:init` creates a fresh Midnight wallet seed at `~/.qvitrn/wallet.json` (mode 0600, never printed) and prints its public address for the faucet. It also writes `~/.qvitrn/tester.json` (mode 0600) with two Mode 1 accounts, `holder-…` (the issuer) and `recipient-…`: a name and an Ed25519 key each. Mode 1 accounts are contract entries, not wallets; the one fee wallet pays every fee. A transfer needs a registered recipient other than the sender (`contracts/qvitrn-hybrid-3.compact`, `"same account"` and `"recipient key"` checks), which is why there are two accounts.
2. **Dust.** The fee wallet registers its own NIGHT for Dust (fees on Midnight are paid in Dust) and waits until it holds 1 Dust. No NIGHT is sent to any other address.
3. **Fresh deploy.** It deploys a **fresh** Mode 1 contract (same `contracts/qvitrn-hybrid-3.compact`) with `holder` as the only issuer. It does not touch `f125cd8d…` or its accounts. The address and deploy key are saved to `tester.json` before the deploy is submitted, and the tx id as soon as it is submitted (see "Re-runs" below).
4. **Lock before issue.** The deploy leaves a one-key maintenance committee that could replace the verifier keys. The run first **seals the deploy key** (PBKDF2-SHA-256 + AES-256-GCM under the run passphrase, the scheme of the custody backups) into the custody folder as `deploy-key.backup.json`, reads it back and decrypts it; if that fails it stops before the lock. Only then does it replace the committee with an empty one (threshold 1, the way Grade 2 `8d15ef41…` was locked) and read the authority back from the indexer. The plaintext copy in `tester.json` is removed after the lock, and the sealed copy is deleted locally only after the indexer shows length 0. `issue` is refused unless the indexer shows committee length 0 (`scripts/tester/authority.mjs`; the check also runs inside every `issue` call).
5. **Register** `holder` and `recipient`. Each opening secret is stored (0600 file or OS keychain, read back) and sealed (AES-256-GCM, read back) **before** its proof starts.
6. **One issue, one spend.** `holder` issues 100 only after the lock in item 4, then spends 40 to `recipient`. Every spend is store-first: the next secret is generated, stored with read-back and sealed before the proof; any failure stops the run before anything is proved. The pending secret becomes the current one only when the indexer shows `keyOf(next)` for that account. A re-run reuses a pending secret; it never replaces it.
7. **One evidence record.** It writes one run record for the contract in `evidence/runs-<YYYY-MM-DD>.json`, with `"deploy": "tester, non-canonical"` and `"conforming"`: `true` only after committee length 0 was read back from the indexer, otherwise `false` with a `nonConformingReason`. The record says this is one wallet: `"feeWallets": 1`, `"accounts"` (the `holder` and `recipient` names), `"fundedBy": "fees paid by one fee wallet"` and `"token": "fungible"`. The two Mode 1 names are contract entries. They hold no NIGHT. The fee wallet pays every fee. The run moves the fungible token only. For every transaction: op, account, amount, transaction id, indexer hash, block height and block hash. No seed, key or secret is written there. `npm run check-evidence` exits 1 if `feeWallets` is not 1, `token` is not `fungible`, `fundedBy` is empty, `accounts` is not the two names, or more than one fee wallet is listed.

### Prerequisites for this step

| Need | Notes |
|---|---|
| Steps 1, 2 and 3 **with keys** | `npm run compile:mode1:keys` writes `managed/mode1/keys/` (about 2 min). Without the keys, `tester:run` stops with `managed/mode1/keys has no register.prover or spend.prover. Run npm run compile:mode1:keys …` before opening any wallet. |
| Docker and the proof server 9.0.2 on 127.0.0.1:6300 | Install Docker (Linux: Docker Engine, <https://docs.docker.com/engine/install/>; macOS or Windows: Docker Desktop, <https://docs.docker.com/desktop/>). Then `docker run -d --name proof-server -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:9.0.2` and `npm run proof-server:check` (step 6). Bind it to 127.0.0.1: it sees your secrets. (On GitHub Actions the workflow starts it for you.) |
| About 8 GB RAM plus swap | The `spend` proving key is about 529 MiB; the earlier Preview spends used an 8 GB runner plus 10 GB swap. The script refuses under about 7.5 GB RAM+swap unless `QVITRN_ALLOW_LOW_RAM=1`. |
| tNIGHT in the fee wallet | One faucet request is enough (see "Funding"). The script stops before sending anything if the balance is short and prints the address again. |
| A passphrase file | 8+ characters, mode 0600, outside the repo. It seals the custody backups and the deploy key. Nobody can reset it. |
| Lace (optional) | Not needed. If you already hold tNIGHT in Lace set to **Preview**, send it to the printed fee-wallet address instead of using the faucet. You never export the Lace seed or paste it anywhere. |

### Funding: faucet, units and limits

Sample output of `npm run tester:init` (real output from a throwaway home folder; the address is replaced by a placeholder, yours is printed by the script, and the `<stamp>` part differs):

```
fee wallet file: /home/you/.qvitrn/wallet.json (created, mode 0600)
fee wallet Preview address: mn_addr_preview1<your fee wallet's address>
Fund it with tNIGHT at https://faucet.preview.midnight.network/ (paste that address), or send tNIGHT to it from any
Preview wallet you already have (Lace set to Preview works; you do not need to export its seed).
tester file: /home/you/.qvitrn/tester.json: accounts holder-<stamp>, recipient-<stamp>
Next: npm run tester:run   (stops with the address again if the fee wallet has no tNIGHT yet; otherwise registers it for Dust and runs)
```

`tester:init` makes no network call and sends nothing. Run it again and it keeps both files (`already existed, kept`). Only the public address is printed. Paste the `mn_addr_preview1…` address, nothing else; the seed stays in the 0600 file.

**What the Preview faucet gives** (read on 2026-12-06 IST):

- Each request sends **5,000 tNIGHT**, and the faucet is rate limited. Source: Midnight docs, [Funding a wallet](https://docs.midnight.network/guides/acquire-tokens) ("5,000 tNIGHT per faucet request") and [Networks and environments](https://docs.midnight.network/guides/networks-and-environments) ("each request sends 5,000 tNIGHT; both faucets are rate limited"). The docs also list a second Preview faucet, <https://midnight-tmnight-preview.nethermind.dev/>.
- The faucet needs the **unshielded** `mn_addr_…` address (it rejects shielded and Dust addresses), and a captcha, so you use it in a browser. The funds usually show up within a couple of minutes.
- **The exact limit is not on the official docs pages I read.** They say "rate limited" and, for the error `rate_limit_error` / `Reached maximum number of requests`, "wait a few hours and retry". A closed Midnight Service Desk issue ([midnightntwrk/servicedesk#111](https://github.com/midnightntwrk/servicedesk/issues/111), July 2026) quotes the faucet's own message "next attempt is allowed … in 24 hours" for one address; treat 24 hours per address as a report, not a documented guarantee. That issue also says a failed request used to count against the limit (a fix was reported in flight); I did not check whether it shipped.
- What I could not check: the faucet page itself needs JavaScript, so I could read only its one-line description ("dispenses a small amount of test tokens called tNight … on Midnight's preview only"), not any limit text it shows after you submit.

**What the run needs, in units.** Balances in code are integers in the smallest unit; the docs give **1 NIGHT = 10^6 of the smallest unit** (so 5,000 tNIGHT reads as `5000000000`).

| | smallest units | tNIGHT |
|---|---|---|
| Minimum the run checks for before it sends anything (`QVITRN_MIN_NIGHT`, default) | 100,000,000 | 100 |
| One faucet request | 5,000,000,000 | 5,000 |

So one faucet request is 50 times the minimum. The run sends no NIGHT to any other address; it registers the fee wallet's own NIGHT for Dust, and every fee (Dust registration, deploy, lock, two registers, issue, spend: up to 7 transactions) is paid in Dust. The unit conversion is the one in the Midnight docs (1 NIGHT = 10^6 of the smallest unit). Keep the whole faucet amount in the fee wallet: Dust is generated from the NIGHT it holds.

The run waits until the fee wallet holds 10^15 specks (1 Dust; Dust divides into 10^15 specks per the docs) before it pays a fee (`QVITRN_MIN_DUST`). By the docs' example rate (about 2.5 tDust a minute for 5,000 tNIGHT, linear), 1 Dust takes under a minute once the registration has landed.

### Files (all outside the repo; the scripts refuse a path inside it, or a file other users can read)

```sh
mkdir -p ~/.qvitrn && chmod 700 ~/.qvitrn
# Fee wallet seed and tester file: created by `npm run tester:init` (mode 0600, never overwritten, never printed).
# To use an existing Preview wallet instead, set QVITRN_WALLET_SEED or QVITRN_WALLET_FILE yourself.
# Passphrase for the AES-256-GCM custody backups (8+ characters; nobody can reset it):
(umask 077 && head -c 24 /dev/urandom | base64 > ~/.qvitrn/pass.txt) && chmod 600 ~/.qvitrn/pass.txt
```

Overrides: `QVITRN_WALLET_FILE`, `QVITRN_WALLET_SEED`, `QVITRN_TESTER_FILE` (default `~/.qvitrn/tester.json`), `QVITRN_CUSTODY_DIR` (default `~/.qvitrn/mode1`), `QVITRN_PASSPHRASE_FILE`, `QVITRN_MIN_NIGHT`, `QVITRN_MIN_DUST`. `.gitignore` also covers these names in case one lands in the tree.

### Commands

```sh
npm run compile:mode1:keys                 # step 3, about 2 min
npm run proof-server:check                 # PASS proof server 9.0.2 at http://127.0.0.1:6300
npm run tester:init                        # fee wallet ~/.qvitrn/wallet.json + accounts ~/.qvitrn/tester.json; prints the PUBLIC address
# fund that address with tNIGHT at https://faucet.preview.midnight.network/ , wait until it arrives, then:
QVITRN_PASSPHRASE_FILE=~/.qvitrn/pass.txt npm run tester:run
npm run check-evidence                     # re-verifies evidence/runs-*.json on the Preview indexer
```

Expected output of `tester:run` (**sample layout, not a real run**: one line per step, ids, blocks and amounts differ):

```
… preview ok; proof server 9.0.2 on http://127.0.0.1:6300; 16.0 GB RAM+swap
… tester file: /home/you/.qvitrn/tester.json (accounts holder-<stamp>, recipient-<stamp>)
… fee wallet mn_addr_preview1…: NIGHT 5000000000, Dust 0
… dust-register fee-wallet tx 00… block … hash …          (first run only)
… waiting for Dust (at least 1000000000000000 specks) on the fee wallet
… deploy holder-<stamp> tx 00… block … hash …
… deploy key sealed for <8 hex>… (read back and decrypted)
… lock-authority fee-wallet tx 00… block … hash …
… authority locked: maintenance committee length 0 on <8 hex>…
… register holder-<stamp> tx 00… block … hash …
… register recipient-<stamp> tx 00… block … hash …
… issue holder-<stamp> tx 00… block … hash …
… transfer holder-<stamp> tx 00… block … hash …
… DONE contract <64 hex>; evidence evidence/runs-YYYY-MM-DD.json. Verify: npm run check-evidence
```

The script waits up to 10 minutes for each register or spend to show on the indexer, up to 15 minutes for the deploy, and up to 60 minutes for Dust. Each proof needs the local proof server and several GB of RAM.

Expected output of `check-evidence` for a tester file: `tester file runs-YYYY-MM-DD.json: N tx found, 0 problem(s)`, then one `ok … | block … | hash …` line per transaction. It exits 1 if any transaction is missing, its hash or block differs from the file, a contract call does not touch the recorded contract, a run lacks `"deploy": "tester, non-canonical"`, `conforming` is not a boolean, `conforming: false` has no `nonConformingReason`, an `issue` sits on a non-conforming run, a run marked `conforming: true` no longer shows committee length 0 on the indexer, `"feeWallets"` is not 1, `"token"` is not `"fungible"`, `"fundedBy"` is empty, `"accounts"` is not the two names, or more than one fee wallet is listed.

Single calls against the same contract (the fee wallet pays): `npm run spend -- register --account holder-…`, `npm run spend -- issue --account holder-… --amount 5`, `npm run spend -- transfer --account holder-… --to recipient-… --amount 1`.

### Refusals you should see (real output; no transaction is sent in any of these)

```
QVITRN_NETWORK_ID=mainnet npm run tester:run
# ERROR: REFUSED: Preview only. network id is "mainnet", not "preview". Nothing was sent.
QVITRN_PROOF_SERVER=https://prover.example.com npm run tester:run
# ERROR: REFUSED: the proof server must be on this machine (127.0.0.1). Nothing was proved.
QVITRN_PROOF_SERVER=http://127.0.0.1:6399 npm run tester:run        # nothing listening there
# ERROR: REFUSED: no proof server answered at http://127.0.0.1:6399/version (fetch failed). Nothing was proved.
npm run tester:lock -- --contract <64 hex>                          # before tester:init
# ERROR: REFUSED: no tester file at /home/you/.qvitrn/tester.json. This command never creates accounts. Run `npm run tester:init` first, or point QVITRN_TESTER_FILE at the file the deploy used.
```

### If this fails

| Message | Likely cause | Fix |
|---|---|---|
| `managed/mode1 is missing` / `managed/mode1/keys has no …` | step 3 not done, or done without keys | `npm run compile:mode1:keys` |
| `REFUSED: no proof server answered at http://127.0.0.1:6300/version` | proof server not running | start it (step 6), then `npm run proof-server:check` |
| `REFUSED: … GB RAM+swap` | under about 7.5 GB RAM+swap | add swap, or use the GitHub Actions workflow below |
| `Set QVITRN_PASSPHRASE_FILE …` | no passphrase given | create `~/.qvitrn/pass.txt` as above and pass `QVITRN_PASSPHRASE_FILE` |
| `No wallet file at …` | `tester:init` not run | `npm run tester:init` |
| `REFUSED: … is readable by other users` | file mode too open | `chmod 600 <file>` |
| `The fee wallet holds … NIGHT units; this run needs at least …` | faucet not used yet, or funds not arrived | fund the printed address at the faucet, wait a few minutes, rerun. Nothing was sent. |
| `The fee wallet has no Dust yet` | Dust still generating | rerun later; the registration is kept |
| `The deploy tx … was submitted but is not confirmed …` | indexer slow | rerun in a few minutes; it picks the contract up |
| `The contract is not locked and no deploy key is stored or sealed. Refusing to issue.` | sealed deploy key lost | that contract stays unused (`issue` is refused); start again with a new `tester.json` (move the old one away) |
| `… is already registered with a key this machine does not hold` | a different custody folder or tester file | point `QVITRN_CUSTODY_DIR` / `QVITRN_TESTER_FILE` at the ones the run used |

### Re-runs and recovery

A re-run continues instead of starting over. If the run dies before the chain confirms the deploy, the next `npm run tester:run` picks the saved address up, confirms it on the indexer and carries on (lock, register, issue, spend) rather than deploying a second contract. A saved address whose deploy was never submitted is dropped and deployed again; a submitted one that the indexer does not show is refused with a message, not replaced. If the contract is already locked (committee length 0 on the indexer), a re-run also removes the leftover local sealed deploy key. The issue and the spend are marked done in `tester.json` once they return, and a re-run skips them. (If the run dies while one of them is in flight, check the account on the indexer before re-running; the pending secret is kept and settled first.) One contract has exactly one record in `evidence/runs-*.json`: the run step updates the record the `--prepare` step wrote (matched by contract address) instead of adding a second. This resume path is covered by tests with fakes (`scripts/tester/resume.test.mjs`). Known limit: SECURITY.md item 9 (deploy crash window).

Only if a run stopped before the lock (the sealed deploy key must still exist; same passphrase):

```sh
QVITRN_PASSPHRASE_FILE=~/.qvitrn/pass.txt npm run tester:lock -- --contract <64 hex address>
```

`tester:lock` checks the Preview guards and that `~/.qvitrn/tester.json` (or `QVITRN_TESTER_FILE`) exists, loads the sealed deploy key (it refuses with no sealed file or the wrong passphrase, and a refusal never deletes the file), and only then opens the fee wallet. It replaces the committee, reads length 0 back from the indexer and only then deletes the sealed key locally (and the plaintext copy in `tester.json`). It also relabels the run in `evidence/runs-*.json` to `conforming: true`. It needs no proof server (the maintenance update carries no proof). With no `tester.json` it stops with `REFUSED: no tester file at …` and **never creates accounts**.

### On GitHub Actions instead of your machine

`.github/workflows/tester-run.yml` runs the same single-wallet flow on a runner (manual `workflow_dispatch`; type `preview` to confirm). It starts the proof server 9.0.2 in Docker on 127.0.0.1:6300, adds 10 GB swap and compiles the keys. It reads three repo secrets: `QVITRN_WALLET_SEED` (the fee wallet seed, holding tNIGHT), `QVITRN_TESTER_JSON` (the contents of your `~/.qvitrn/tester.json` from `npm run tester:init`) and `QVITRN_PASSPHRASE`. The steps run in this order:

1. `npm run tester:run -- --prepare`: Dust for the fee wallet, deploy, seal the deploy key, then stop **before** the lock.
2. A separate step uploads the sealed deploy key as the `tester-deploy-key-sealed` artifact (AES-256-GCM; never the passphrase, never the plaintext key).
3. `npm run tester:run`: lock the authority, register both accounts, one issue, one spend.
4. `tester-evidence` (the evidence file) and `tester-custody-sealed` (the sealed custody files: `*.backup.json`, `*.current-backup.json`, `*.receipt.json`) are uploaded with `if: always()`.

If the workflow dies between its first step (`--prepare`) and its third step (`tester:run`), download `tester-deploy-key-sealed`, put the file at `$QVITRN_CUSTODY_DIR/<first 16 hex of the contract>/deploy-key.backup.json` and run `tester:lock` with the same passphrase. To continue from the accounts on your machine: download `tester-custody-sealed`, then `QVITRN_PASSPHRASE_FILE=~/.qvitrn/pass.txt npm run custody:restore -- --from <artifact dir>/<path to the contract folder> --contract <address>`. The artifact copy of the sealed deploy key stays on GitHub after a successful lock (it is useless once the committee is empty); only the local copy is deleted. If an artifact expires (90 days) before anyone restored or used it, the accounts or the lock it covered are lost; that is the custody rule.

### Limits of this step

- Preview only; the scripts refuse anything else. Do not use real funds.
- The Compact proof is an elliptic-curve zk-SNARK; the Ed25519 half is classical. Not post-quantum end to end.
- Phones cannot prove: the spend key is about 529 MiB and the proof needs about 8 GB plus swap. There is no remote-prover option.
- The OS-keychain branch of the custody store is used when `secret-tool` / `security` / PasswordVault stores and reads back the secret; otherwise the 0600 file is used. Only the file path and a test hook have been exercised (see "What was verified").
- Secrets are screened by `src/mode1/dummy-guard.ts`: a published, repeating, counting or mostly-zero value is refused for every wallet seed, Ed25519 key, opening secret and next secret.
- If the sealed deploy key is lost and `tester.json` no longer holds the deploy key, that contract stays unlocked (and unused: `issue` is refused, and its evidence run says `conforming: false`). Start again with a new `tester.json`.
- Not audited.
- A stranger cannot spend from `account-a` or `account-user` on the canonical contracts: their current secrets are private. Account `user` is retired: its hash lock is the published `0x07…07` test secret, so that half is void, but a spend still needs the Ed25519 key, which is in the private runner history.

## What was verified for this guide

Run on 2026-12-06 (IST) on Linux x86_64, 16 GB RAM, Node 24.22.1, npm 11.21.1, Compact 0.37.0, Python 3.13.5, from a fresh clone of the public repo with this branch checked out:

- Steps 1, 2, 4 (JS and Python), 5, 5b (`check-evidence`), 7: run; outputs and times as shown.
- Step 3: all three compiles without keys (exit 0, about 0.6 s each) and `compile:mode1:keys` (128 s; `spend.prover` 553,678,623 bytes, `register.prover` 276,840,654 bytes); `check-verifier-keys -- mode1` printed the two MATCH lines.
- Step 6: `npm run desk` served the page (HTTP 200). `proof-server:check` with nothing on port 6300 printed the FAIL lines shown. Earlier the same day the local and hosted desk were rendered in headless Chrome 156 (Playwright) with the tab contents in the table, and with a stand-in server on 127.0.0.1:6300 the local desk showed "A proof server answers"; that browser check was not repeated for this revision.
- Step 8: on 2026-12-06, `npm test` was 22 + 39 pass (guards, single-wallet tester file, resumable deploy, one record per contract, custody incl. the pending-secret fix, dummy-secret guard, authority gate, evidence verifier including `feeWallets: 1`, encoding vectors, workflow order). That count is not the current one. A later check on this integration printed `ℹ tests 26` then `ℹ tests 63` (89 pass, 0 fail), after the hybrid-5 seed-chain tests, the committee tests, and the secret-scan tests. This tree prints 29 pass, then 63 pass (92). `npm run test:circuits` was not run. `tester:init` was run in a throwaway home folder (output above; no network call). The four refusals above, the missing-keys stop and the default-port refusal (`no proof server answered at http://127.0.0.1:6300/version`) were run and printed those lines. The indexed Preview transactions are `evidence/runs.json`, rechecked by `npm run check-evidence`.
