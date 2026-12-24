# MIP #462 PR description — replacement text

Status: the GitHub pull request body could not be edited from this environment (403 Resource not accessible by integration). This file holds the corrected text so it can be pasted by hand.

## Replace the false sentence

Remove any sentence that says “Hybrid-6, and only hybrid-6, rotates.”

Replace it with:

Rotation is live on hybrid-3, hybrid-6, Hybrid-7, Grade 2, nft-auth-1 attach and detach, hybrid-8, hybrid-9, and hash-only hybrid-10. hybrid-9 is the current both-checks profile: it sets a 2-of-3 committee before issuance, rotates the Keccak commitment on spend, and checks Ed25519. hybrid-6 rotates and then cannot be re-keyed because its committee is empty. The specification file on branch qvitrn-hybrid-token is 555e3ac. The pull request is open and not accepted.

## Current pins (24 December 2026)

- hybrid-9 exercise: 4e004c8
- exit-1 receipt-id admit indexed: f1a440f (block 668194)
- hash-approval-gate (32-bit contract-level measurement only): 039fc60d… deploy 671460, approve 671830. Wrong signature, tamper, and key reuse fail before a proof exists. Replay is the node, code 244, after a proof existed. Slot 17 fails `bit17` and slot 31 fails `bit31`. Not a committee. Not the 64-bit gate. Evidence evidence/hash-approval-gate.json
- different-check verifier swap: the 24 December indexer note was a finding, not a rehearsal. Status in evidence/different-scheme-swap-rehearsal.json is "blocked / not performed". The committee is Schnorr. The verifier circuit being inserted can differ. A fresh-contract rehearsal is evidence/different-check-swap.json when that file says passed.

## Limits that must stay in the description

- Compact proof is an elliptic-curve zk-SNARK.
- Not end-to-end post-quantum.
- Not ML-DSA.
- Not mainnet.
- Not an external audit.
- Committee keys remain classical Schnorr.
- “About 75 percent post-quantum” is an author posture for the durable Keccak account identity and the rotating hybrid spend, not a measurement and not a claim that a spend survives a quantum forgery of the current proof.
