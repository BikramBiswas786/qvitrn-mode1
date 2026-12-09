# What the circuit enforces, and what it assumes

Profile behind this page: Mode 1 is `qvitrn-hybrid-3` at `f125cd8d…`. Grade 2 is `qvitrn-grade2` at `8d15ef41…`. Both are Midnight Preview.

## The claim

A Mode 1 spend is a Keccak-256 secret preimage plus an Ed25519 signature, both checked inside one Compact circuit. The preimage is the part Shor's algorithm does not recover from the Ed25519 public key. The proof is an elliptic-curve zk-SNARK. The signature is classical. Mode 1's maintenance committee is one key, outside the circuit, and that key can replace the verifier keys. The spend is not post-quantum end to end.

## What the circuit enforces

Mode 1 `register` and `spend` in `contracts/qvitrn-hybrid-3.compact`:

- The spender proves knowledge of the current secret. `keyOf` is Keccak-256 of the domain, the contract, the account, and that secret.
- The same proof commits to the next secret. The stored commitment becomes that next key, so the opened secret does not work again.
- Ed25519 must verify over the intent. A hash preimage without that signature is refused. A signature without the preimage is refused.
- The contract id in the intent is this contract. Amounts do not wrap.

Grade 2 `mint` in `contracts/qvitrn-grade2.compact`:

- The one proof must open officer A's secret and officer B's secret, and both Ed25519 signatures must verify over the same mint intent.
- The maintenance committee length is 0. No key can replace the verifier keys on `8d15ef41…`.

`npm run check-evidence` on this tree prints found 111, missing 0. Before register and issue the line was found 109. Before the hybrid-6 deploy and lock the line was found 107. Tag `preview-reviewer-2026-12-08` printed found 92. `npm run check-verifier-keys -- mode1` byte-matches the Mode 1 verifier keys to `f125cd8d…`. Mode 1's source is not edited, so those keys still match the indexed transactions.

## What the circuit assumes

- The Compact proof system is classical. A break of that proof system is outside the circuit.
- Ed25519 is classical. Recovering that key does not by itself open the hash lock. It also does not make the proof post-quantum.
- Mode 1's trust anchor is not in the circuit. The indexer shows a 1-of-1 maintenance committee on `f125cd8d…`. That one key can replace the verifier keys and remove the hash lock. Grade 2's empty committee closes that on `8d15ef41…` only. Mode 1 is the contract this repo shows first, and it is still 1-of-1. Replacing it needs the maintenance key created at deploy. That key is not the fee-wallet seed. Midnight does not derive it from the wallet.
- Grade 2's second officer is not a separate control. Both officers' secrets are witnesses of the one mint proof, so the party who builds the proof holds both. The circuit does not check that two parties held them apart.
- Preview only. MIP #462 is open, not accepted. No mainnet authorization.
