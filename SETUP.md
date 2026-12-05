# Setup and testing

## How to test (short version)

Repo: `BikramBiswas786/qvitrn-mode1` (private for now). Hosted desk: <https://qvitrn-mode1-desk.netlify.app/>. Midnight Preview only; nothing below sends a transaction.

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git && cd qvitrn-mode1
npm install                       # Node 22.6+
npm test                          # 9 + 2 tests pass
npm run keyof                     # recomputes the published keyOf vector c734ab74…
npm run read-preview              # live Mode 1 / Mode 2 / Grade 2 state from the Preview indexer
npm run check-evidence            # 80 indexer transactions found, 0 unlisted (see EVIDENCE.md)
npm run desk                      # desk page on http://127.0.0.1:8080/
```

Optional: compile with Compact 0.37.0 (`npm run compile:mode1`), run the proof server 9.0.2 on 127.0.0.1:6300 (step 6). Limits: README.md. Custody rule and known issues: SECURITY.md.

## Full guide

Everything in steps 1 to 6 is read-only or local. Nothing in this guide sends a transaction. Commands are run from the repo root.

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

`./custody/` is git-ignored. `pass.txt` is created with mode 0600 (`umask 077`, then `chmod 600`). A passphrase under 8 characters exits 2 with `{"ok":false}` and writes nothing. Running the first command again **replaces** the stored next secret; see SECURITY.md, known issue 1.

Without `--dir` it writes to `~/.qvitrn/mode1/`.

## Optional: a spend (not included, not verified from this repo)

This repo has no register or spend script. The Preview spends were run from a separate private runner whose scripts include wallet material, so they were not copied. A spend from your own machine needs:

- the `spend` proving keys from `npm run compile:mode1:keys` (about 529 MiB for `spend.prover`);
- the proof server 9.0.2 on 127.0.0.1:6300 and 8 GB of RAM or more plus swap (the Preview spends ran on an 8 GB runner with 10 GB of swap);
- a Preview wallet with tNIGHT and generated DUST for fees, from the faucet at <https://faucet.preview.midnight.network/>;
- a registered account on Mode 1 (account names are first-come; `register` needs a fresh `keyOf` commitment and an Ed25519 signature), and its current secret.

A stranger cannot spend from `account-a` or `account-user`: their current secrets are private. Account `user` is retired: its hash lock is the published `0x07…07` test secret, so that half is void, but a spend still needs the Ed25519 key, which is in the private runner history.

## What was verified for this guide

Run on 2026-12-06 (IST) on Linux x86_64, 16 GB RAM, Node 24.22.1, from a fresh clone:

- Steps 1, 2, 4 (JS), 5 and 7: run, outputs as shown.
- Step 3 without keys: run with Compact 0.37.0, exit 0 for all three contracts.
- Step 6: local and hosted desk rendered in headless Chrome 156 (Playwright): Sample, Audit and Hold showed the values in the table; no `localStorage` written. With a stand-in server on 127.0.0.1:6300 the local desk showed "A proof server answers".
- Step 4 (Python): run in a venv with pycryptodome, output as shown.
- Not run here: Docker and the proof server, `proof-server:check`, any spend.
