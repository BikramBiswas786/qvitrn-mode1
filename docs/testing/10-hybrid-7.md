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

A circuit run (L3) needs `compact compile --skip-zk` of `contracts/qvitrn-hybrid-7.compact`. A Preview deploy (L4) and the rehearsal are not done. [evidence/rehearsal.json](../../evidence/rehearsal.json) is `blocked`.
