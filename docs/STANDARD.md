# Q-VITRN hybrid token and asset standard

This is the standard. A wallet, a contract, or a reviewer that follows this page is implementing Q-VITRN. Midnight Preview holds the reference deployments. Acceptance of MIP #462 is a Midnight decision. It is not what makes these rules the standard.

## The rule

A fungible balance, an NFT owner, a semi-fungible quantity, or a data record changes only when one Compact transition does both of these:

1. Opens a Keccak-256 preimage of that account's current commitment.
2. Verifies an Ed25519 signature over the same intent.

The secret is a witness. It is not written. The transition writes a fresh commitment. An empty next key, or a next key equal to the current commitment, is refused. The asset moves and the key rotates, or nothing moves.

The hash preimage is the part a quantum attacker does not get from the Ed25519 public key. Shor's algorithm does not invert Keccak-256. The Compact proof is an elliptic-curve zk-SNARK. The Ed25519 signature is classical. Compact 0.37.0 has no `mlDsa65Verify`. A lattice signature in a wallet is not a chain check. The spend is not post-quantum end to end.

## What conforms

- Mode 1, `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c`, is the compatibility baseline. Domain `qvitrn-hybrid-key3`. Do not edit that source. Its committee is one key.
- hybrid-4s, `ca9d320d…` and `36b1f29b…`, is the account-from-secret profile with Preview spends. Both committees are still one key.
- hybrid-5, `8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e`, is the profile that puts a scheme word on the intent and keeps the hybrid-4s account id. It is deployed. Its committee is empty, so it cannot take a later verifier key. Register, issue, and transfer are recorded in evidence/runs.json run 48142905520. The circuit still checks Ed25519.
- Grade 2, `8d15ef41…`, adds two openings in one mint and an empty committee. One prover holds both secrets. That is not institutional dual control.
- hybrid-4 is not part of the standard. The deploy gate exits 2.

A new behavior is a new profile and a new address. Deployed code stays.

## What a developer runs

```sh
git clone https://github.com/BikramBiswas786/qvitrn-mode1.git && cd qvitrn-mode1
npm install
npm test
npm run keyof
npm run read-preview
npm run check-evidence
npm run hybrid4:deploy-gate
```

`hybrid4:deploy-gate` exits 2. That is correct. `check-evidence` must print `found 111, missing 0, other-contract 0, unlisted 0`. Before register and issue the line was found 109. Before the hybrid-6 deploy and lock the line was found 107. Tag `preview-phase-2026-12-09` printed found 106. `npm test` is 92 pass, 0 fail (29, then 63). The Python checker is `checker/check-keyof.py`. There is no `independent/keyof_check.py`. `npm run test:circuits` is separate and needs Compact 0.37.0.

## What this standard is not

- Not a claim that the whole spend is post-quantum.
- Not Preprod, not an institutional pilot, and not a production operation.
- Not mainnet. Mainnet is not authorized and has not been performed.
- Not a third-party audit.
