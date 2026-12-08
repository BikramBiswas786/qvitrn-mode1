# hybrid-4s (Option S): the current profile

Source: contracts/qvitrn-hybrid-4s.compact.
Contracts (Midnight Preview): ca9d320d... and 36b1f29b... (full ids are in the evidence index).

## What it is
The account id is derived from the first secret, so ids cannot be squatted and do not depend on the signature scheme:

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
- Level 1: `npm ci && npm test && npm run keyof && python3 independent/keyof_check.py` (the Python check uses independent/vectors-option-s.json).
- Level 2: `npm run read-preview` and `npm run check-evidence` (found 92, missing 0, unlisted 0). Record the maintenance committee length, threshold and counter of both contracts. Both were deployed with the default authority and it was not replaced, so expect a one-key committee. [verify]
- Level 4: `node scripts/hybrid4-guards.test.mjs`.
- Level 5: register, issue, transfer, NFT mint through the desktop client. Record wall time and peak memory with the machine name.

## Not yet tested (most useful to add)
SFT actions, data actions, a seed-only recovery on a live contract, and negative cases on the compiled circuit: a wrong `secret0` refused, a reused next key refused, overflow at 2^64 - 1 refused.

## Known limits
- One-key maintenance authority on both contracts (a classical trust point) until it is replaced with an empty committee, or with at least 3 keys and threshold 2 or more.
- No audit, no Preprod run, no mainnet.
