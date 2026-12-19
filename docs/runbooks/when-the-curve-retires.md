# When the curve retires

This is the holder and issuer path. It is not a chain upgrade, not CIP-0206, and not an on-chain ML-DSA check.

## What stays

The account id is `accountOf(secret0)` under `qvitrn-account-seed4` and `qvitrn-account4`. Hybrid-7 and exit-1 compute the same id from the same secret. A later profile that adds an ML-DSA or SLH-DSA check, once Compact or Plutus can verify one, must keep that formula. The secret is not replaced because the signature algorithm changed.

## What a live hybrid-7 holder does

The exit contract is already open on Midnight Preview: `3f2287d297fd78526404362eefdc186b7805797a5b55f13b9e67e80b38f7afbd`. Deploy block 610915. Maintenance authority is 2-of-3, counter 1. Evidence is [evidence/exit1-preview.json](../../evidence/exit1-preview.json).

1. Stay on hybrid-7 while the Ed25519 gate is still accepted. The hash lock is already required on every spend.
2. Exit the asset on hybrid-7. The exit is holder-signed. It zeroes that balance and writes a receipt. It does not move the coins by itself.
3. Register the same `secret0` on exit-1. The account id matches. The key domain does not, so the hybrid-7 commitment does not spend exit-1. The minter account is already registered.
4. Call `admit` with the same destination, commitment, asset, and token that were used on the hybrid-7 exit. exit-1 stores the receipt id. It does not read the hybrid-7 contract. Anyone recomputes that id and compares it to the hybrid-7 receipt. A mismatch is a refused credit.
5. New spends on exit-1 are the hash lock only. There is no Ed25519 check to lose when the curve is retired.
6. Keel is already bound on this exit. `bindKeel` in block 611045 stored digest `faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f`. Those are the same public bytes as the Cardano silence vault. Silence recovery uses that digest. exit-1 does not spend the vault. A checker compares the two digests.

## What an issuer must not deploy

- A profile meant to survive a proof-system or signature change with one key, two keys, or an empty committee. `node scripts/surviving-deploy-gate.mjs` is the check the tests call: hybrid-7, exit-1, and token-1 require three keys at threshold two.
- Hybrid-6, or any other empty committee, as if it could take a new verifier later. It cannot. The gate accepts it only when the caller sets `locked`.
- An edit of Mode 1, Mode 2, hybrid-6, or a live hybrid-7 address. Those stay as deployed. The way out is a new profile plus the exit receipt.

## What this does not do

exit-1 does not verify ML-DSA or SLH-DSA. The Compact proof is still an elliptic-curve zk-SNARK. The Keel digest is stored on this exit contract, and silence recovery uses that same digest. Nothing here is a bridge, and nothing here is mainnet.
