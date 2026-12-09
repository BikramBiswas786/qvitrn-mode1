# Committees that cannot be replaced

Lesson, not a new deploy. The deploy maintenance key was not saved. The fee-wallet seed is not that key. Midnight samples the maintenance key at deploy. Without the saved key, nobody can sign a `ReplaceAuthority` for that contract.

| Contract | Address | Why it cannot be replaced |
|---|---|---|
| Mode 1 | `f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c` | Still length 1, threshold 1. Deploy key was not saved. |
| Mode 2 | `7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2` | Same. |
| hybrid-4s | `ca9d320d58383b9d78caf4eb16b212620749a229e93d65a568739a82fc7d5b39` | Same. Authority was not replaced. |
| hybrid-4s | `36b1f29bad7d3b02cc753bfea3104269dfbc0f636bbd3d51a6890dcd6704b78a` | Same. |
| Grade 2s | `949d4b7abd0008f71413d4d95c240e061faa168c69a052a4419fd7d29b42e5b6` | Length 1, threshold 1, counter 0. Deploy key was not in the public artifact. Not an immutable lock. |

Grade 2 `8d15ef41…` and hybrid-5 `8b6b569d…` are different: their committees are empty, so there is no key left to sign a replacement. That was a completed lock, not a lost key. Do not describe those two as lost-key contracts.

A one-key committee is not an immutable lock. A 2-of-2 committee is not a governed lock. A governed lock is length 3 or more and threshold 2 or more. Shamir 2-of-3 is an off-chain backup of one secret. It is not a ledger threshold.

The throwaway `26a3cf6d…` (run 48178714263) did save its keys long enough to hand off to length 3 threshold 2, refuse one key, and then let two keys empty the committee. That contract is now an empty committee. It does not repair the rows above.

Any later deploy has to save the deploy key, split it, and run the handoff before the key is discarded. That tooling belongs with the key manager ([docs/product/key-manager-brief.md](product/key-manager-brief.md)). This page does not perform that handoff on the contracts listed here.
