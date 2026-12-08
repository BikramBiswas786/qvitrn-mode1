# hybrid-4 (key-bytes draft): refused on purpose

Source: contracts/qvitrn-hybrid-4.compact. Never deployed.

## What it is
A draft that derived the account id from caller-supplied Ed25519 key bytes.

## Why it is refused
Compact 0.37.0 (commit 60d8bf030, language 0.29.0) fails with:

`serialization is not yet supported for curve type Curve25519Point`

The standard library also excludes curve points from `serialize`. A circuit cannot prove that caller-supplied `Bytes<32>` is the Ed25519 point it verifies. Deploying it would leave the account id and the signing key unbound.

## What you can test
- `npm run hybrid4:deploy-gate` must exit with code 2. That is the correct result.
- Level 3 probe: compile the file with Compact 0.37.0 and confirm the error above. [confirm script name: `npm run compile:hybrid4`]
- Open question for reviewers: is there a supported way in Compact to bind an Ed25519 point to an account id? If you find one, report it.

## Status
Superseded by hybrid-4s. Keep the deploy gate permanently refusing.
