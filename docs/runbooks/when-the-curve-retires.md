# When the curve retires

This is the holder and issuer path. It is not a chain upgrade, not CIP-0206, and not an on-chain ML-DSA check.

## What stays

The account id is `accountOf(secret0)` under `qvitrn-account-seed4` and `qvitrn-account4`. Hybrid-7 and exit-1 compute the same id from the same secret. A later profile that adds an ML-DSA or SLH-DSA check, once Compact or Plutus can verify one, must keep that formula. The secret is not replaced because the signature algorithm changed.

## What a live hybrid-7 holder does

1. Stay on hybrid-7 while the Ed25519 gate is still accepted. The hash lock is already required on every spend.
2. When the issuer opens an exit-1 contract, exit the asset on hybrid-7. The exit is holder-signed. It zeroes that balance and writes a receipt. It does not move the coins by itself.
3. Register the same `secret0` on exit-1. The account id matches. The key domain does not, so the hybrid-7 commitment does not spend exit-1.
4. Call `admit` with the same destination, commitment, asset, and token that were used on the hybrid-7 exit. exit-1 stores the receipt id. It does not read the hybrid-7 contract. The issuer, or anyone else, recomputes that id and compares it to the hybrid-7 receipt. A mismatch is a refused credit.
5. New spends on exit-1 are the hash lock only. There is no Ed25519 check to lose when the curve is retired.
6. The minter calls `bindKeel` with the public Keel recovery digest `faaffac2…`. That stores the same bytes on the exit contract. Keel still opens only after silence, on Cardano. exit-1 does not spend that vault and does not read the Keel contract. A checker compares the two digests.

## What an issuer must not deploy

- A profile meant to survive a proof-system or signature change with one key, two keys, or an empty committee. `node scripts/surviving-deploy-gate.mjs` is the check the tests call: hybrid-7, exit-1, and token-1 require three keys at threshold two.
- Hybrid-6, or any other empty committee, as if it could take a new verifier later. It cannot. The gate accepts it only when the caller sets `locked`.
- An edit of Mode 1, Mode 2, hybrid-6, or a live hybrid-7 address. Those stay as deployed. The way out is a new profile plus the exit receipt.

## What this does not do

exit-1 does not verify ML-DSA or SLH-DSA. The Compact proof is still an elliptic-curve zk-SNARK. Keel is still the silence rule, not this exit. Nothing here is a bridge, and nothing here is mainnet.
