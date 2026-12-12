# hybrid-7 tests

Local only. No Preview transaction is sent by these commands.

```sh
node --experimental-strip-types --test scripts/hybrid7-source.test.mjs scripts/hybrid7/governed-lock.test.mjs scripts/claims-check.test.mjs src/mode1/artifact-registry.test.ts
node scripts/claims-check.mjs
```

`scripts/hybrid7-source.test.mjs` is L1. It checks the source text: account-id domains, the hybrid-6 file is a different profile, the spend guards, the unused reserved maps, and the exit circuit.

`scripts/hybrid7-circuit.test.mjs` is L3, local, no transaction. It registers, refuses a wrong `secret0` at register, issues `2^64 - 1`, and refuses one more unit. Compact reports that refusal as a failed `Uint<64>` cast (`18446744073709551616` does not fit), which is the overflow check firing in a wider field. The test then refuses an exit aimed at the holder's own account and accepts an exit that sets the fungible balance to 0 and writes the receipt. `reserved` and `sigKeyHash` stay empty.

`scripts/hybrid7/governed-lock.test.mjs` is L1. It checks the 2-of-3 rule, the explicit immutable-lock option, and the refusal of the hybrid-6 address. The generated committee keys stay in the test process and are not written.

`src/mode1/artifact-registry.test.ts` is L1. The client picks artifacts by verifier-key hash. An unknown or refused hash stops. One-key, 2-of-2, and immutable authorities warn.

A circuit run (L3) needs `compact compile --skip-zk` of `contracts/qvitrn-hybrid-7.compact`.

## Preview rehearsal, L4

[evidence/rehearsal.json](../../evidence/rehearsal.json) is `pass`. Contract `96da92585feb8370201cb3b7a7c62e5d325aaeda01f9376d0eff953cf6c8059a`. Deploy transaction `00622761937470d35f94078327d0fab008626092020e73b14f66fd69597cbee925`, block 484487. Record: [run 48614647270](https://github.com/biswasbikram016/qvitrn-prove-run/actions/runs/48614647270). Preserved copy SHA-256 `0df66c023910d3cbfbe84283e486e2928e85c315842208ac2a11e9110de12769`.

On Midnight Preview we replaced all verifier keys on a live governed contract through its maintenance authority. The address, state and balances stayed the same, and it rolled back cleanly. This is the mechanism Midnight describes for upgrades. A real proof-system change and a post-quantum verifier are still ahead.

The circuit still checks a Keccak-256 preimage and an Ed25519 signature. It does not check ML-DSA. A spend is not post-quantum end to end.

Step 3 was refused by the node, custom error 136. Step 8, the empty committee, was refused by the node, custom error 134. The old artifacts after the replacement failed in the client, not at the node.

hybrid-6 is unchanged. This is not an audit and not mainnet.
