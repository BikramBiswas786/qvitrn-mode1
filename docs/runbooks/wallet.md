# Preview fee wallet

Midnight Preview only. This wallet is disposable and holds faucet tNIGHT only. Do not put real funds in it. Do not use it on any other Midnight network. This runbook states no mainnet date.

The seed is a secret. Nothing below prints it, and you must not print it either. Do not use `echo`, `cat`, `jq` on its own, `bash -x`, or an editor that saves a copy into this repository. Do not paste a seed, key, preimage, or passphrase into a commit, issue, log, or chat.

Workflows that need a repository secret fail in a step named `secrets preflight` before they swap, start a proof server, compile, or deploy. A missing secret prints `Missing repository secret: NAME` and exits 1. A present secret prints `NAME is set`. The value is not printed.

## 1. Create a fresh wallet

From a clone of this repo, on a machine that will not commit `~/.qvitrn`:

```sh
mkdir -p ~/.qvitrn && chmod 700 ~/.qvitrn
npm run tester:init
```

`tester:init` writes `~/.qvitrn/wallet.json` (mode 0600, `{ "network": "preview", "seed": "<not shown>" }`) and `~/.qvitrn/tester.json` (mode 0600, two Mode 1 account names and keys, no wallet seed). It prints only the public Preview address (`mn_addr_preview1…`) and the account names. It makes no network call. It does not overwrite an existing wallet file.

If a wallet file is already there and you need a new one, move the old file outside the repo (for example `~/.qvitrn/wallet.json.old`, mode 0600) and run `tester:init` again. Do not point `QVITRN_WALLET_FILE` at a path inside the clone.

Create the passphrase that seals custody backups. It is not the wallet seed. Keep it mode 0600 and outside the repo:

```sh
(umask 077 && head -c 24 /dev/urandom | base64 > ~/.qvitrn/pass.txt)
chmod 600 ~/.qvitrn/pass.txt
```

## 2. Fund it from the Preview faucet

Paste only the printed `mn_addr_preview1…` address into the Preview faucet:

https://faucet.preview.midnight.network/

The faucet wants the unshielded address. Do not paste the seed. One request is enough for the tester minimum (the run wants at least 100 tNIGHT; one faucet request is larger than that). Wait until the funds show up. You can also send tNIGHT from a Lace wallet that is set to Preview. Do not export that Lace seed.

## 3. Register for Dust

Fees on Preview are Dust, generated from this wallet's own tNIGHT. The wallet must register that NIGHT for Dust generation. This repo does that inside `npm run tester:run`. There is no separate dust-only command.

That command needs Compact 0.37.0 keys, a proof server 9.0.2 on `127.0.0.1:6300`, and the passphrase file. It refuses any network id other than `preview`.

```sh
npm run compile:mode1:keys
docker run -d --name proof-server -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:9.0.2
npm run proof-server:check
QVITRN_PASSPHRASE_FILE=~/.qvitrn/pass.txt npm run tester:run -- --prepare
```

`--prepare` registers the fee wallet for Dust, waits until it holds at least 1 Dust (10^15 specks), deploys a fresh Preview contract, seals the deploy key, and stops before the authority lock. It logs the public address and the dust-register transaction id. It does not log the seed. A later `npm run tester:run` without `--prepare` continues that tester flow. `hybrid5-deploy` does not register Dust; the wallet must already hold Dust before that workflow runs.

## 4. Store the seed only in the repository secret

The durable copy is the GitHub Actions secret `QVITRN_WALLET_SEED`. Pipe the field into `gh`. Do not let it touch the terminal.

```sh
umask 077
jq -er '.seed' "$HOME/.qvitrn/wallet.json" | gh secret set QVITRN_WALLET_SEED --repo BikramBiswas786/qvitrn-mode1
```

If the private prove-run repo spends from the same disposable wallet, set the same name there with a second pipe. Do not reuse a wallet that holds real value.

```sh
jq -er '.seed' "$HOME/.qvitrn/wallet.json" | gh secret set QVITRN_WALLET_SEED --repo BikramBiswas786/qvitrn-prove-run
```

`tester-run` also reads two other secrets. They are not the wallet seed. Pipe them the same way, and do not print the files:

```sh
gh secret set QVITRN_TESTER_JSON --repo BikramBiswas786/qvitrn-mode1 < "$HOME/.qvitrn/tester.json"
gh secret set QVITRN_PASSPHRASE --repo BikramBiswas786/qvitrn-mode1 < "$HOME/.qvitrn/pass.txt"
```

Check names only, after each `gh secret set` exits 0:

```sh
gh secret list --repo BikramBiswas786/qvitrn-mode1
```

GitHub will not show the values again. Only then delete the local copies, so the repository secrets are the only copies. `shred -u` where you have it, otherwise `rm`:

```sh
shred -u ~/.qvitrn/wallet.json ~/.qvitrn/tester.json ~/.qvitrn/pass.txt 2>/dev/null || rm -f ~/.qvitrn/wallet.json ~/.qvitrn/tester.json ~/.qvitrn/pass.txt
```

Do not commit any of these files. `.gitignore` is a backstop, not the store. `tester.json` holds account keys. The redirect above is the only time those contents should leave the machine, and they go to the secret store, not to the terminal.

Which workflow checks which name:

| Workflow | Secrets the preflight requires |
|---|---|
| `tester-run` | `QVITRN_WALLET_SEED`, `QVITRN_TESTER_JSON`, `QVITRN_PASSPHRASE` |
| `hybrid5-deploy` | `QVITRN_WALLET_SEED` |
| `supply-chain` | none |

On prove-run, each workflow preflights only the secrets that run uses: `QVITRN_WALLET_SEED` and `QVITRN_KEYS_JSON` on the deploy and spend workflows. `preview-prove` also requires `QVITRN_KEYS_USER_JSON` for hybrid, rev, grade2, holder, rev-holder, and desk, and `QVITRN_DESK_BACKUP_PASSPHRASE` for holder and rev-holder. `phone` requires only `QVITRN_WALLET_SEED`. `compile-4s` and `prove-4s-local` do not read those secrets.

## 5. Rotate after any exposure

Treat the seed as exposed if it was printed, committed, logged, uploaded in plaintext, screenshotted, or pasted anywhere. Do not keep using it. Deleting the line from a public place does not make the old seed safe.

1. Create a new disposable Preview wallet (step 1). `tester:init` will not overwrite the old file; move the old file out of the way without printing it.
2. Fund the new public address from the Preview faucet (step 2).
3. Register the new wallet for Dust (step 3).
4. Overwrite `QVITRN_WALLET_SEED` with the pipe in step 4. That replaces the old secret value. Set it again on every repo that had the old value.
5. Delete the old local file and the new local file after the new secret is set. Do not commit either seed.

Rotate `QVITRN_TESTER_JSON`, `QVITRN_PASSPHRASE`, `QVITRN_KEYS_JSON`, `QVITRN_KEYS_USER_JSON`, and `QVITRN_DESK_BACKUP_PASSPHRASE` the same way if those values were exposed. The preflight names the missing secret and does not print the new value.


## 6. hybrid-7 runner (private prove-run)

The hybrid-7 workflow on `biswasbikram016/qvitrn-prove-run` does not print `QVITRN_WALLET_SEED`. It copies `local-secrets/wallet.json` to the runner home, sets mode 600, and prints `fee wallet staged`. The dust snapshot is copied to `/tmp` the same way. `local-secrets/` is not in this repository and must not be copied into a public repository.

A scan of job 149396062696 (run 48614647270) on 11 December 2026 found the fee address only in truncated form (`mn_addr_preview…`). It found no seed assignment, no 128-hex value, and no 24-word phrase. That log does not call for a rotation.

If a later log prints a seed, follow section 5 before the next run.
