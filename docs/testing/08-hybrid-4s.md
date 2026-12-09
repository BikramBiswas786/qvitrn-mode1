# hybrid-4s (Option S): legacy profile

Source: contracts/qvitrn-hybrid-4s.compact.
Contracts (Midnight Preview): ca9d320d... and 36b1f29b... (full ids are in the evidence index).

## What it is
Legacy. hybrid-6 is the active profile at `58cd0ce8…` (immutable lock, no spend yet). hybrid-5 is an earlier Preview address and is legacy because `nft-move`, `sft-move`, and `data-move` do not reject the same account. This profile derived the account id from the first secret, so ids cannot be squatted and do not depend on the signature scheme:

```text
accountSeed = keccak256([pad(32, "qvitrn-account-seed4"), secret0])
account     = keccak256([pad(32, "qvitrn-account4"), accountSeed])
```

`register` recomputes the account from the witness `secret0` and refuses a mismatch. The constructor stores the issuer account and key. The stored Ed25519 point is compared with `==`. Secrets come from one seed, so a lost file is recoverable:

```text
secret_0 = keccak256([pad(32, "qvitrn-secret-0"), seed, contractId, slot])
secret_n = keccak256([pad(32, "qvitrn-secret-n"), seed, contractId, account, n])   for n >= 1
```

## Evidence
- ca9d320d...: register, issue, then CI run 47877376507 (register-holder, transfer 1, nft-mint).
- 36b1f29b...: CI run 47885973884 (deploy, register, issue 25, transfer 1, nft-mint).
- Key generation: CI run 47751804222. spend.prover is 553,678,182 bytes, SHA-256 starts 1359c3e7..., compiler 0.37.0, 237.85 seconds on a runner using swap. That is key generation, not proving time.

## What you can test
- Level 1: `npm ci && npm test && npm run keyof && pip install -r checker/requirements.txt && python3 checker/check-keyof.py`. The Python checker is the Mode 1 vector (`c734ab74…`). There is no `independent/keyof_check.py`.
- Level 2: `npm run read-preview` and `npm run check-evidence` (found 111 on this tree; found 109 before hybrid-6 register and issue; found 107 before the hybrid-6 deploy and lock; found 106 at tag `preview-phase-2026-12-09`; found 98 on commit `1efe0e4`). On 8 December 2026 the same check was found 92, and both hybrid-4s contracts were a one-key committee, length 1, threshold 1, counter 0. That is not an immutable lock and not a governed lock. Their deploy keys were not saved, so those committees cannot be replaced.
- Level 4: `npm run hybrid4:deploy-gate` exits 2. That refuses hybrid-4. It is not a hybrid-4s circuit test. There is no `scripts/hybrid4-guards.test.mjs`.
- Level 5: the desk page does not prove or submit. The proved spends already on these two contracts are the CI runs below. A new spend needs the proof server and a disposable wallet; do not deploy a third contract until the maintenance authority is replaced.

## Not yet tested (most useful to add)
SFT actions, data actions, a seed-only recovery on a live contract, and negative cases on the compiled circuit: a wrong `secret0` refused, a reused next key refused, overflow at 2^64 - 1 refused.

## Known limits
- One-key maintenance authority on both contracts (a classical trust point) until it is replaced with an empty committee, or with at least 3 keys and threshold 2 or more.
- No audit, no Preprod run, no mainnet.
