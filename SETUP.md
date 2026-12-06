# Setup and testing

## How to test (short version)

Repo: `BikramBiswas786/qvitrn-mode1` (private for now). Hosted desk: <https://qvitrn-mode1-desk.netlify.app/>. Midnight Preview only. Nothing in this short version sends a transaction; the spend path that does is step 8.

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git && cd qvitrn-mode1
npm install                       # Node 22.6+
npm test                          # 22 + 36 tests pass
npm run keyof                     # recomputes the published keyOf vector c734ab74…
npm run read-preview              # live Mode 1 / Mode 2 / Grade 2 state from the Preview indexer
npm run check-evidence            # 80 indexer transactions found, 0 unlisted (see EVIDENCE.md)
npm run desk                      # desk page on http://127.0.0.1:8080/
```

Optional: compile with Compact 0.37.0 (`npm run compile:mode1`), run the proof server 9.0.2 on 127.0.0.1:6300 (step 6). To send transactions on Preview with five fresh wallets, see step 8. Limits: README.md. Custody rule and known issues: SECURITY.md.

## Full guide

Everything in steps 1 to 7 is read-only or local. Only step 8 sends transactions (Midnight Preview only). Commands are run from the repo root.

## 0. Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| git | any | clone |
| Node.js | 22.6 or newer (tested with 24.22.1) | tests, checker, indexer read, desk page |
| npm | comes with Node (tested with 11.21.1) | install |
| Compact compiler | 0.37.0 (via the `compact` installer) | step 3 |
| xz (`xz-utils` on Debian/Ubuntu) | any | Compact installer in step 3, which unpacks a `.tar.xz` |
| Python 3 + `pycryptodome` | optional | second keyOf checker in step 4 |
| Docker | optional | proof server in step 6 |
| RAM | 2 GB for steps 1 to 5; 8 GB or more (plus swap) for a spend proof | |

## 1. Clone and install

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git
cd qvitrn-mode1
npm install
```

Expected: `added 5 packages` (`@midnightntwrk/ledger-v9`, `@noble/hashes`, `@noble/post-quantum` and their dependencies).

## 2. Unit tests

```sh
npm test
```

Expected: two runs, both green.

```
ℹ tests 9   ℹ pass 9   ℹ fail 0      # src/mode1: custody (6), successor (2), desk CLI (1)
ℹ tests 2   ℹ pass 2   ℹ fail 0      # scripts/keyof.test.mjs
```

The custody tests write only to temporary directories. The keychain test uses a fake keychain hook (`QVITRN_KEYCHAIN`), not your real keychain.

## 3. Compile the contracts

Install the compiler once, then pin 0.37.0. The installer needs `xz` on `PATH` before you run it (Debian/Ubuntu: `sudo apt-get install xz-utils`).

```sh
curl --proto '=https' --tlsv1.2 -LsSf https://github.com/midnightntwrk/compact/releases/latest/download/compact-installer.sh | sh
export PATH="$HOME/.local/bin:$PATH"
compact update 0.37.0
compact compile --version        # 0.37.0 (60d8bf030 2026-12-01)
```

Compile without proving keys (fast, a few seconds each):

```sh
npm run compile:mode1     # -> managed/mode1/{contract,zkir,compiler}
npm run compile:mode2     # -> managed/mode2
npm run compile:grade2    # -> managed/grade2
```

Expected: each exits 0 with no output, and `managed/<name>/contract/index.js` exists.

Optional, with proving keys (slow; this is what a spend needs):

```sh
npm run compile:mode1:keys
ls -lh managed/mode1/keys
```

Expected: `spend.prover` is 553,678,623 bytes (529 MiB) and `register.prover` 276,840,654 bytes. Measured here: 133 s on a 16 GB Linux box.

## 4. Check `keyOf` and the intent against the published vector

JavaScript:

```sh
npm run keyof
```

Expected:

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

Python (an independent implementation from MIP #462):

```sh
python3 -m venv .venv
.venv/bin/pip install pycryptodome
.venv/bin/python checker/check-keyof.py
```

Expected: the same `ok c734ab74…` line and five `refused …` lines.

To compute a commitment for your own test inputs (never paste a real secret):

```sh
node scripts/keyof.mjs --contract 1111111111111111111111111111111111111111111111111111111111111111 --account account-a --secret 0707070707070707070707070707070707070707070707070707070707070707
# c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1
```

## 5. Read the live Preview contracts (read-only)

```sh
npm run read-preview
```

This calls `https://indexer.preview.midnight.network/api/v4/graphql`, decodes the Mode 1 and Mode 2 ledgers with `@midnightntwrk/ledger-v9`, and prints the maintenance committee and a SHA-256 of each contract's state. Output on 2026-12-06 (IST):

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

## 5b. Re-check the Preview runs and the deployed verifier keys (read-only)

```sh
npm run check-evidence
```

Expected last line: `found 80, missing 0, other-contract 0, unlisted 0`. EVIDENCE.md lists every row. The indexer hashes, not the private runner links, are the public evidence.

If you compiled Mode 1 with keys (step 3, optional), compare its verifier keys to the deployed contract:

```sh
npm run check-verifier-keys -- mode1
# MATCH register (3225 bytes deployed, 3225 local)
# MATCH spend (3225 bytes deployed, 3225 local)
```

## 6. Run the desk page locally

```sh
npm run desk                      # http://127.0.0.1:8080/  (PORT=9000 npm run desk to change)
```

Optional, in another terminal, the local proof server (Docker):

```sh
docker run -d --name proof-server -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:9.0.2
npm run proof-server:check        # expects 9.0.2 on http://127.0.0.1:6300/version, refuses any non-loopback URL; prints attempt n/30 and seconds left, and waits up to 90s
```

What each tab should show:

| Tab | Expected |
|---|---|
| Sample | "Live Grade 2 state matches (sha256 4d353d7c9a9a…)", then Issued 1 · Cap 100 · Left 99 and four holders. If Grade 2's state has changed since the page was written, it says so and hides the figures. |
| Hold | Account `account-user`, a note that balances are read by `npm run read-preview`, a disabled Send button, and the custody notice. With no proof server: "No proof server answered on this machine." With one: "A proof server answers on 127.0.0.1:6300. This page still does not prove or submit." |
| Audit | keyOf checker: `keyOf: PASS`, expected = got = `c734ab74…`, and five PASS lines. Live contracts: Mode 1 "committee 1, still changeable", Mode 2 "committee 1, still changeable", Grade 2 "committee 0". |
| Prove | The `docker run` line above and the "Before every send" list. Status matches the Hold tab. |
| Spec | The lock in plain words, the three addresses, a link to MIP #462. |

### Hosted copy

The same page is hosted at <https://qvitrn-mode1-desk.netlify.app/>. Sample and Audit work there as in the table. The proof-server line is different: a page on an https site can only reach `http://127.0.0.1:6300` if

1. the browser allows it (Chrome 142 and later asks for "local network access" for the site; allow it), and
2. the proof server answers with an `Access-Control-Allow-Origin` header.

Checked here with Chrome 156 and a stand-in server on port 6300 (not the real proof server): without the permission Chrome blocks the request; with the permission but without the CORS header it is still blocked; with both, the page shows "A proof server answers". Whether `proof-server:9.0.2` sends that header was not checked here (no Docker). If the hosted page says "Not answering" while `npm run proof-server:check` passes, use the local desk (`npm run desk`), which reaches the proof server through its own loopback forwarder.

The hosted page also logs one Content-Security-Policy error for an inline script. It comes from the Netlify toolbar script that Netlify adds to the page, not from `desk/` (blocking `/.netlify/scripts/hud` removes it).

The older page at <https://qvitrn-standard.netlify.app/> is a different build; README.md, "Desk page", lists what differs.

## 7. Optional: the custody CLI (local only)

This is the store-before-proof gate on its own. It does not prove or send anything.

```sh
mkdir -p ./custody && chmod 700 ./custody
(umask 077 && head -c 24 /dev/urandom | base64 > ./custody/pass.txt)
chmod 600 ./custody/pass.txt    # -rw-------, same 0600 mode as the secret, backup and receipt
npm run -s desk-cli -- --account account-test --passphrase-file ./custody/pass.txt --dir ./custody
# {"ok":true,"where":"file"}        ("keychain" if secret-tool / security / PasswordVault stored and read it back)
npm run -s desk-cli -- --check --account account-test --dir ./custody
# {"verified":true,"where":"file"}
ls -l ./custody                     # account-test.{secret,backup.json,receipt.json,successor}, all -rw-------
```

`./custody/` is git-ignored. `pass.txt` is created with mode 0600 (`umask 077`, then `chmod 600`). A passphrase under 8 characters exits 2 with `{"ok":false}` and writes nothing. Running the first command again while a next secret is armed **keeps** that pending secret (`reused`); it is only replaced after the chain shows the rotation. See SECURITY.md, known issue 1 (fixed).

Without `--dir` it writes to `~/.qvitrn/mode1/`.

## 8. How to test a spend on Preview (five fresh wallets)

This step **sends transactions on Midnight Preview**. It refuses any other network: the network id must be `preview` and the indexer and relay hosts must be `indexer.preview.midnight.network` / `rpc.preview.midnight.network` (`scripts/tester/preview.mjs`). It refuses any proof server that is not on 127.0.0.1 or does not answer `9.0.2` on `/version`, and it checks again right before each proof and before each broadcast.

What it does (`scripts/tester/five-wallet.mjs`):

1. Creates five fresh wallets once (each: a Midnight wallet seed that pays its own fees, an Ed25519 key, and a Mode 1 account name `t1-…` to `t5-…`) in `~/.qvitrn/five.json`, mode 0600.
2. Your fee wallet registers its own NIGHT for Dust (fees on Midnight are paid in Dust), then sends each tester wallet tNIGHT; each wallet registers its NIGHT for Dust and waits until it has Dust.
3. Deploys a **fresh** Mode 1 contract (same `contracts/qvitrn-hybrid-3.compact`) with `t1` as the only issuer. It does not touch `f125cd8d…` or its accounts.
3a. **Locks the authority before anything is issued.** The deploy leaves a one-key maintenance committee that could replace the verifier keys. The run first **seals the deploy key** (PBKDF2-SHA-256 + AES-256-GCM under the run passphrase, the scheme of the custody backups) into the custody folder as `deploy-key.backup.json`, reads it back and decrypts it; if that fails it stops before the lock. Only then does it replace the committee with an empty one (threshold 1, the way Grade 2 `8d15ef41…` was locked; ported from `chain-grade2.mjs`) and read the authority back from the indexer. The plaintext copy in `five.json` (0600, local) is removed after the lock, and the sealed copy is deleted locally only after the indexer shows length 0. The plaintext key is never written into the custody folder. `issue` is refused unless the indexer shows committee length 0 (`scripts/tester/authority.mjs`; the check also runs inside every `issue` call).
4. Registers all five accounts. Each opening secret is stored (0600 file, read back) and sealed (AES-256-GCM, read back) **before** its proof starts.
5. `t1` issues 100 (only after step 3a), then `t1→t2 40`, `t2→t3 20`, `t3→t4 10`, `t4→t5 5`, `t5→t1 1`. Every spend is store-first: the next secret is generated, stored with read-back and sealed before the proof; any failure stops the run before anything is proved. The pending secret becomes the current one only when the indexer shows `keyOf(next)` for that account. A re-run reuses a pending secret; it never replaces it.
6. Writes `evidence/runs-<YYYY-MM-DD>.json`. Every run record carries `"deploy": "tester, non-canonical"` and `"conforming"`: `true` only after committee length 0 was read back from the indexer, otherwise `false` with a `nonConformingReason`. For every transaction the op, account, amount, transaction id, indexer hash, block height and block hash. No seed, key or secret is written there.

### Prerequisites

| Need | Notes |
|---|---|
| tNIGHT for a fee wallet | `npm run five-wallet:init` creates a **fresh** fee wallet for you and prints its Preview address (sample below). Paste that address into the faucet <https://faucet.preview.midnight.network/>. The run needs 5 × 100,000,000 NIGHT units in the fee wallet; one faucet request is enough (see "Funding: faucet, units and limits"). The script stops and tells you if the balance is short. |
| Lace (optional) | Not needed. If you already hold tNIGHT in Lace set to **Preview**, send it to the printed fee-wallet address instead of using the faucet. Lace only has to be on the Preview network; you never export its seed or paste it anywhere. |
| Docker, and the proof server 9.0.2 on 127.0.0.1:6300 | Install Docker first (Linux: Docker Engine, <https://docs.docker.com/engine/install/>; macOS or Windows: Docker Desktop, <https://docs.docker.com/desktop/>). Check `docker --version` and `docker run --rm hello-world`; on Linux either add your user to the `docker` group or put `sudo` in front of `docker`. Then `docker run -d -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:9.0.2` and `npm run proof-server:check`. Bind it to 127.0.0.1: it sees your secrets. (GitHub Actions needs none of this: the runner has Docker and the workflow starts the server.) |
| 8 GB RAM plus swap | The `spend` proving key is ~529 MiB; the earlier Preview spends used an 8 GB runner plus 10 GB swap. The script refuses under ~7.5 GB RAM+swap unless `QVITRN_ALLOW_LOW_RAM=1`. |
| Compact 0.37.0 compiler, `xz`, and the keys | Install the compiler and `xz` exactly as in [step 3](#3-compile-the-contracts) (the installer needs `xz` on `PATH`; `compact update 0.37.0`). Then `npm run compile:mode1:keys` (writes `managed/mode1/keys/`, ~133 s on a 16 GB box). |
| Node 22.6+ | `npm install` pulls the Midnight JS SDK packages pinned in `package.json`. |

### Funding: faucet, units and limits

Sample output of `npm run five-wallet:init` (**an example**: the address below is a placeholder, yours is printed by the script; paths depend on your home folder):

```
fee wallet file: /home/you/.qvitrn/wallet.json (created, mode 0600)
fee wallet Preview address: mn_addr_preview1<your fee wallet's address, about 60 characters>
Fund it with tNIGHT at https://faucet.preview.midnight.network/ (paste that address), or send tNIGHT to it from any
Preview wallet you already have (Lace set to Preview works; you do not need to export its seed).
five-wallet file: /home/you/.qvitrn/five.json: t1-<stamp>, t2-<stamp>, t3-<stamp>, t4-<stamp>, t5-<stamp>
Next: npm run five-wallet   (stops with the address again if the fee wallet has no tNIGHT yet; otherwise registers it for Dust and runs)
```

Only the public address is printed. Paste the `mn_addr_preview1…` address, nothing else; the seed stays in the 0600 file.

**What the Preview faucet gives** (read on 2026-12-06 IST):

- Each request sends **5,000 tNIGHT**, and the faucet is rate limited. Source: Midnight docs, [Funding a wallet](https://docs.midnight.network/guides/acquire-tokens) ("5,000 tNIGHT per faucet request") and [Networks and environments](https://docs.midnight.network/guides/networks-and-environments) ("each request sends 5,000 tNIGHT; both faucets are rate limited"). The docs also list a second Preview faucet, <https://midnight-tmnight-preview.nethermind.dev/>.
- The faucet needs the **unshielded** `mn_addr_…` address (it rejects shielded and Dust addresses), and a captcha, so you use it in a browser. The funds usually show up within a couple of minutes.
- **The exact limit is not on the official docs pages I read.** They say "rate limited" and, for the error `rate_limit_error` / `Reached maximum number of requests`, "wait a few hours and retry". A closed Midnight Service Desk issue ([midnightntwrk/servicedesk#111](https://github.com/midnightntwrk/servicedesk/issues/111), July 2026) quotes the faucet's own message "next attempt is allowed … in 24 hours" for one address; treat 24 hours per address as a report, not a documented guarantee. That issue also says a failed request used to count against the limit (a fix was reported in flight); I did not check whether it shipped.
- What I could not check: the faucet page itself needs JavaScript, so I could read only its one-line description ("dispenses a small amount of test tokens called tNight … on Midnight's preview only"), not any limit text it shows after you submit.

**What the run needs, in units.** Balances in code are integers in the smallest unit; the docs give **1 NIGHT = 10^6 of the smallest unit** (so 5,000 tNIGHT reads as `5000000000`). Therefore:

| | smallest units | tNIGHT |
|---|---|---|
| One tester wallet (`QVITRN_NIGHT_PER_WALLET`, default) | 100,000,000 | 100 |
| Five wallets (`NEED_NIGHT`, "5 × 100,000,000 NIGHT units") | 500,000,000 | 500 |
| One faucet request | 5,000,000,000 | 5,000 |

So one request covers the whole run with 4,500 tNIGHT to spare. That unit conversion comes from the docs; I have not confirmed it against a live balance read by this script (no `five-wallet` run has been made, see "What was verified"). The fee wallet's own NIGHT is also what it registers for Dust, so do not send all of it away: the script leaves what is not sent.

Fees are paid in Dust, which is generated from registered NIGHT; the run registers each wallet and waits until it holds 10^15 specks (1 Dust; Dust divides into 10^15 specks per the docs) before it pays a fee. How long that takes is not stated in a form I could rely on: by the docs' example rate (about 2.5 tDust a minute for 5,000 tNIGHT, linear) 100 tNIGHT would need on the order of 20 minutes, but that is arithmetic on the docs' figure, not something I measured here.

### Files (all outside the repo; the scripts refuse a path inside it, or a file other users can read)

```sh
mkdir -p ~/.qvitrn && chmod 700 ~/.qvitrn
# Fee wallet seed: created by `npm run five-wallet:init` at ~/.qvitrn/wallet.json (mode 0600, never overwritten, never printed).
# To use an existing Preview wallet seed instead, set QVITRN_WALLET_SEED or QVITRN_WALLET_FILE yourself.
# Passphrase for the AES-256-GCM custody backups (8+ characters; nobody can reset it).
printf '%s' '<your passphrase>' > ~/.qvitrn/pass.txt && chmod 600 ~/.qvitrn/pass.txt
```

Overrides: `QVITRN_WALLET_FILE`, `QVITRN_WALLET_SEED`, `QVITRN_FIVE_FILE` (default `~/.qvitrn/five.json`), `QVITRN_CUSTODY_DIR` (default `~/.qvitrn/mode1`), `QVITRN_PASSPHRASE_FILE`. `.gitignore` also covers these names in case one lands in the tree.

### Commands

```sh
npm run compile:mode1:keys
npm run proof-server:check                 # PASS proof server 9.0.2 at http://127.0.0.1:6300
npm run five-wallet:init                   # fresh fee wallet ~/.qvitrn/wallet.json + five wallets ~/.qvitrn/five.json; prints the fee wallet's PUBLIC address
# fund that address with tNIGHT at https://faucet.preview.midnight.network/ , then:
QVITRN_PASSPHRASE_FILE=~/.qvitrn/pass.txt npm run five-wallet
npm run check-evidence                     # re-verifies evidence/runs-*.json on the Preview indexer
# only if a run stopped before the lock (the sealed deploy key must still exist, same passphrase):
QVITRN_PASSPHRASE_FILE=~/.qvitrn/pass.txt npm run five-wallet:lock -- --contract <64 hex address>
```

`five-wallet:lock` checks the Preview guards and that `~/.qvitrn/five.json` (or `QVITRN_FIVE_FILE`) exists, loads the sealed deploy key (it refuses with no sealed file or the wrong passphrase, and a refusal never deletes the file), replaces the committee, reads length 0 back from the indexer and only then deletes the sealed key locally (and the plaintext copy in `five.json`). It also relabels the run in `evidence/runs-*.json` to `conforming: true`. It needs no proof server (the maintenance update carries no proof). The fee is paid by the first wallet in `five.json` (`--wallet <name>` to change). With no `five.json` it stops with `REFUSED: no five-wallet file at …` and **never creates wallets**; run `five-wallet:init` first.

A re-run continues instead of starting over. The contract address and deploy key are saved to `five.json` before the deploy tx is submitted, and the deploy tx id as soon as it is submitted. If the run dies before the chain confirms, the next `npm run five-wallet` picks that address up, confirms it on the indexer and carries on (lock, register, issue) rather than deploying a second contract. A saved address whose deploy was never submitted is dropped and deployed again; a submitted one that the indexer does not show is refused with a message, not replaced. If the contract is already locked (committee length 0 on the indexer), a re-run also removes the leftover local sealed deploy key. One contract has exactly one record in `evidence/runs-*.json`: the run step updates the record the `--prepare` step wrote (matched by contract address) instead of adding a second. This resume path is covered by tests with fakes (`scripts/tester/resume.test.mjs`); it has not been run against Preview.

Expected output of `five-wallet` (one line per step; ids differ):

```
… preview ok; proof server 9.0.2 on http://127.0.0.1:6300; 16.0 GB RAM+swap
… fee wallet mn_addr_preview1…: NIGHT …, Dust …
… dust-register fee-wallet tx 00… block … hash …   (first run only)
… fund-night t1-… tx 00… block … hash …
… dust-register t1-… tx 00… block … hash …
  (… the same for t2 to t5 …)
… deploy t1-… tx 00… block … hash …
… lock-authority t1-… tx 00… block … hash …
… authority locked: maintenance committee length 0 on <8 hex>…
… register t1-… tx 00… block … hash …        (× 5)
… issue t1-… tx 00… block … hash …
… transfer t1-… tx 00… block … hash …        (× 5)
… DONE contract <64 hex>; evidence evidence/runs-YYYY-MM-DD.json. Verify: npm run check-evidence
```

Expected output of `check-evidence` for a tester file: `tester file runs-YYYY-MM-DD.json: N tx found, 0 problem(s)`, then one `ok … | block … | hash …` line per transaction. It exits 1 if any transaction is missing, its hash or block differs from the file, a contract call does not touch the recorded contract, a run lacks `"deploy": "tester, non-canonical"`, `conforming` is not a boolean, `conforming: false` has no `nonConformingReason`, an `issue` sits on a non-conforming run, or a run marked `conforming: true` no longer shows committee length 0 on the indexer.

Single calls against the same contract: `npm run spend -- register --wallet t1-…`, `npm run spend -- issue --wallet t1-… --amount 5`, `npm run spend -- transfer --wallet t2-… --to t3-… --amount 1`.

Refusals you should see (no transaction is sent in any of these):

```
QVITRN_NETWORK_ID=mainnet npm run five-wallet
# ERROR: REFUSED: Preview only. network id is "mainnet", not "preview". Nothing was sent.
QVITRN_PROOF_SERVER=https://prover.example.com npm run five-wallet
# ERROR: REFUSED: the proof server must be on this machine (127.0.0.1). Nothing was proved.
QVITRN_PROOF_SERVER=http://127.0.0.1:6399 npm run five-wallet        # nothing listening there
# ERROR: REFUSED: no proof server answered at http://127.0.0.1:6399/version (fetch failed). Nothing was proved.
```

### On GitHub Actions instead of your machine

`.github/workflows/five-wallet.yml` runs the same flow on a runner (manual `workflow_dispatch`; type `preview` to confirm). It starts the proof server 9.0.2 in Docker on 127.0.0.1:6300, adds 10 GB swap and compiles the keys. It reads three repo secrets: `QVITRN_WALLET_SEED`, `QVITRN_FIVE_JSON` (the contents of your `~/.qvitrn/five.json` from `npm run five-wallet:init`) and `QVITRN_PASSPHRASE`. The steps run in this order:

1. `npm run five-wallet -- --prepare`: fund, deploy, seal the deploy key, then stop **before** the lock.
2. A separate step uploads the sealed deploy key as the `tester-deploy-key-sealed` artifact (AES-256-GCM; never the passphrase, never the plaintext key).
3. `npm run five-wallet`: lock the authority, register, issue, transfer.
4. `tester-evidence` (the evidence file) and `tester-custody-sealed` (the sealed custody files: `*.backup.json`, `*.current-backup.json`, `*.receipt.json`) are uploaded with `if: always()`.

If the run dies between steps 1 and 3, download `tester-deploy-key-sealed`, put the file at `$QVITRN_CUSTODY_DIR/<first 16 hex of the contract>/deploy-key.backup.json` and run `five-wallet:lock` with the same passphrase. To continue from the accounts on your machine: download `tester-custody-sealed`, then `QVITRN_PASSPHRASE_FILE=~/.qvitrn/pass.txt npm run custody:restore -- --from <artifact dir>/<path to the contract folder> --contract <address>`. The artifact copy of the sealed deploy key stays on GitHub after a successful lock (it is useless once the committee is empty); only the local copy is deleted. If an artifact expires (90 days) before anyone restored or used it, the accounts or the lock it covered are lost; that is the custody rule.

### Limits of this step

- Preview only; the scripts refuse anything else. Do not use real funds.
- The Compact proof is an elliptic-curve zk-SNARK; the Ed25519 half is classical. Not post-quantum end to end.
- Phones cannot prove: the spend key is ~529 MiB and the proof needs about 8 GB plus swap. There is no remote-prover option.
- The OS-keychain branch of the custody store is used when `secret-tool` / `security` / PasswordVault stores and reads back the secret; otherwise the 0600 file is used. Only the file path and a test hook have been exercised (see "What was verified").
- Secrets are screened by `src/mode1/dummy-guard.ts`: a published, repeating, counting or mostly-zero value is refused for every wallet seed, Ed25519 key, opening secret and next secret.
- If a run fails between deploy and the lock, re-run `npm run five-wallet` (it resumes the saved contract) or `five-wallet:lock`. If the sealed deploy key is lost and `five.json` no longer holds the deploy key, that contract stays unlocked (and unused: `issue` is refused, and its evidence run says `conforming: false`). Start a new run with a new `QVITRN_FIVE_JSON`.
- Not audited.
- A stranger cannot spend from `account-a` or `account-user`: their current secrets are private. Account `user` is retired: its hash lock is the published `0x07…07` test secret, so that half is void, but a spend still needs the Ed25519 key, which is in the private runner history.

## What was verified for this guide

Run on 2026-12-06 (IST) on Linux x86_64, 16 GB RAM, Node 24.22.1, from a fresh clone:

- Steps 1, 2, 4 (JS), 5 and 7: run, outputs as shown.
- Step 3 without keys: run with Compact 0.37.0, exit 0 for all three contracts.
- Step 6: local and hosted desk rendered in headless Chrome 156 (Playwright): Sample, Audit and Hold showed the values in the table; no `localStorage` written. With a stand-in server on 127.0.0.1:6300 the local desk showed "A proof server answers".
- Step 4 (Python): run in a venv with pycryptodome, output as shown.
- Step 8 (added 2026-12-06 IST), checked on the same Linux box: `npm test` 22 + 36 pass (guards, resumable deploy, one record per contract, custody incl. the pending-secret fix, dummy-secret guard, authority gate, evidence verifier, encoding vectors); `npm run compile:mode1:keys` with Compact 0.37.0 (spend.prover 553,678,623 bytes); a proof server 9.0.2 answered on 127.0.0.1:6300 and `five-wallet` passed its preflight, then stopped at the missing wallet file / passphrase as shown; the three refusals above were run and printed those lines.
- Not run here: `npm run five-wallet` against Preview (no fee wallet or transaction was used from this repo yet), the GitHub Actions workflow (no repo secrets set, never dispatched), Docker itself, a real OS keychain.
