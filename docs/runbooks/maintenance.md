# Maintenance handoff

The Preview probe that sends the handoff is `chain-handoff.mjs` in `qvitrn-prove-run` (workflow `handoff-deploy`). This file is the same lesson. A result is recorded only after that probe returns. Preview only. Nothing here is a mainnet action.

Midnight's published guide says a contract maintenance authority is a committee and a threshold, and then it says only a single key with threshold 1 is supported today. Multi-key authorities are described as planned. The ledger library used here (`@midnightntwrk/ledger-v9`) will *construct* a committee of three verifying keys with threshold 2. That is not the same thing as the Preview node accepting it. The throwaway probe in `chain-handoff.mjs` is how this repo finds out. The result is whatever the node returns. It is not filled in from the documentation.

## Keys that were not saved

Mode 1, Mode 2, and both hybrid-4s contracts cannot be changed. Their deploy keys were not saved. A maintenance update has to be signed by the current committee. There is no committee key in this environment, so there is no transaction to send. Do not send one.

| Contract | Address | What the indexer shows | Why it stays that way |
|---|---|---|---|
| Mode 1 | `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` | one-key committee | Deploy key was not saved. |
| Mode 2 | `7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2` | one-key committee | Deploy key was not saved. |
| hybrid-4s | `ca9d320d58383b9d78caf4eb16b212620749a229e93d65a568739a82fc7d5b39` | one-key committee | Deploy key was not saved. Authority was not replaced. |
| hybrid-4s (second) | `36b1f29bad7d3b02cc753bfea3104269dfbc0f636bbd3d51a6890dcd6704b78a` | one-key committee | Deploy key was not saved. Authority was not replaced. |

Losing the only maintenance key is how a contract becomes unchangeable by accident. The circuit is still the circuit. The address is still the address. Nobody can insert a verifier key for a later proof system, and nobody can rotate the committee either. Treat that as a failure of custody, not as an immutable lock.

## Locks that were deliberate

Grade 2 and hybrid-5 were emptied on purpose. An empty committee with threshold 1 cannot sign anything. That is an immutable lock. A later proof-system upgrade needs a new contract.

| Contract | Address | Lock | Rotation |
|---|---|---|---|
| Grade 2 | `8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a` | empty committee, threshold 1 | `00d86bed7b4681f1015d9d92189db133525e88b91a205aeab5d4a63ad185debe9c` |
| hybrid-5 | `8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e` | empty committee, threshold 1, counter 1 | indexer hash `7df9801ac407c2c2b899aec3b28623aff31fac957a15ddecf22a12247c1d5da9` (block 454403) |

Do not send a maintenance update to any address in the two tables above. `assertNotFrozen` in `scripts/committee/deploy-final.mjs` refuses those addresses before an update is built.

## New deploys

`deployContract` installs one signing key. That key can replace verifier keys. A new deploy must not stop there quietly.

`standardNewDeployFinal` is the last step:

1. Refuse the address if it is frozen.
2. When the deploy still holds its key and the script asked for a handoff, replace the authority with three verifying keys, threshold 2, then read it back.
3. Fail the handoff when the readback length, threshold, counter, or SHA-256 of any committee key or verifier key does not match.
4. If the contract is still one key, print a loud warning. Do not call that an immutable lock.

The throwaway that actually sends the handoff is `qvitrn-handoff.compact` via `chain-handoff.mjs` and the `handoff-deploy` workflow. It is not one of the frozen addresses. The fee comes from the `QVITRN_WALLET_SEED` Actions secret and is not printed.

Before that deploy, each verifying key is checked: 32 bytes, tag `schnorr`, and a point on secp256k1. The ledger must also accept the key. A bad list throws, and nothing is deployed.

The handoff is signed by the deploy key. The script then reads the indexer. It tries a maintenance update signed by one committee key, which should be refused, and the same update signed by two keys, which should land. If the node refuses a multi-key committee, the script writes the error text and the transaction id when one exists. It does not invent a success.

SHA-256 of a committee key is the hash of the indexer encoding `midnight:signature-verifying-key[v1]:` plus the 32-byte key. That is the same hash stored for Mode 1 in the evidence file. Circuit verifier keys, when the contract has any, are hashed the same way as `evidence/maintenance.json`. This throwaway has no spend circuit, so that list is empty.

## Custody of a key that must be kept

Any signing key that has to outlive the process is split 2-of-3 (Shamir, one byte-wise polynomial over GF(2^8), checksummed). Two shares restore it. One share does not. A wrong share does not. The restore check is local. It prints `pass` or `fail` and nothing else. A whole key is not written to a log, a result file, or an artifact. The throwaway does not need to keep its committee keys after the probe: the check runs in memory, then the shares are wiped. If the handoff does not land and the empty-committee cleanup does not land either, the loud warning is the record that a one-key contract was left behind with its key unsaved. That is the same lesson as Mode 1.

## What not to do

- Do not deploy this throwaway onto mainnet.
- Do not point a maintenance update at Mode 1, Mode 2, either hybrid-4s, Grade 2, or hybrid-5.
- Do not print a seed, a signing key, a share, or a passphrase to make a failure easier to debug.
- Do not record a committee the indexer did not return.

## Recorded Preview result (run 48178714263)

Throwaway contract `26a3cf6de6e100292175429c9a80ec05312bd2b5260258cf93874c91d36dbff2`.

| Step | Identifier | Block | Indexer hash | Result |
|---|---|---|---|---|
| Deploy | `00633974aacfee0e3e8e2bc4c987f2ccf5a81793e2d43371358e851b7f008beb2b` | 458319 | `98e32a11c83b5fc7832a59a612a46ecc1196443defa9ca8db0eeced4f8e44940` | ContractDeploy |
| Handoff (3 keys, threshold 2) | `00536f983af43fabfead81f9c8bde5681cf5b1a221a40ad2a02db278486e0d674e` | 458323 | `9cbf374f6f6f42f665ea8a3daac1a3b1e85f978c4689fc9b7500d4fe5aa879a7` | ContractUpdate. Readback length 3, threshold 2, counter 1. The three committee-key SHA-256 values matched. |
| One key | none | | | Refused. Error text: `Transaction submission error`. Readback stayed length 3, threshold 2, counter 1. |
| Two keys | `007340ec0bfbbb7381f6079da5a90b95d56e26e348239eb8e1a2b530f1fcbd480b` | 458330 | `218308a8618095fca7fb2dc2050aa0509848a786c34a52fd56aa5213eb455aa7` | Landed. Readback length 0, threshold 1, counter 2. That is an empty committee, not a second 2-of-3. |

Shamir restore from two shares passed. One share failed. A wrong share failed. No key material is in this file. The public JSON is `evidence/handoff-preview.json`. An earlier attempt, run 48174532621, failed before deploy because the private-state password had only two character classes.

Preview accepted a 3-key threshold-2 committee on this throwaway, and accepted a later update signed by two of those keys. The one-key update was refused. This does not change Mode 1, Mode 2, either hybrid-4s, Grade 2, or hybrid-5.
