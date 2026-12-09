# Questions for counsel

These questions are for counsel. This file does not answer them. It is not legal advice, not a memorandum, and not a conclusion about any jurisdiction. Do not treat a draft answer in a review comment as an answer. Counsel answers in a separate writing.

The facts counsel would need are in [key-manager-brief.md](key-manager-brief.md): an off-chain 2-of-3 Shamir split of one deploy-time maintenance secret; a possible later on-chain committee that is **not** shown to work on Midnight Preview; holder seeds that this operator must not be able to rebuild; Preview testnet units only. No customer is named. No revenue is claimed.

1. If the operator holds one Shamir share of a maintenance key that can change another party's contract, is the operator a custodian, a bailee, an escrow agent, a trustee, or none of those, and under which law?
2. Does holding a single share, which cannot reconstruct the secret alone, change that classification, or does the duty arise only at reconstruction?
3. Does agreeing in advance to reconstruct when a second holder asks create a joint-control arrangement, a partnership, or a money-services business?
4. The maintenance key is not the key that spends a holder balance. It can replace verifier keys or the authority. Does that power change the classification relative to holding a spend key or a wallet seed?
5. What written instrument, if any, is required before accepting a share: bailment terms, an escrow agreement, a power of attorney, or a statement that no such instrument exists? This question asks what to request, not for the instrument to be drafted here.
6. Who is liable if a share is lost, disclosed, reconstructed without authority, or used to replace a verifier key? Does the answer differ for the operator, the second holder, and the cold holder?
7. May the operator refuse to reconstruct, and is that refusal itself a regulated act or a breach of a duty counsel thinks would attach?
8. If the holders sit in different countries, which law governs the key, and is moving a share across a border an export of a cryptographic product that needs a separate review?
9. May the operator keep a journal that names the holders? For how long, in what form, and what must not be written (the share, the seed, a secret, a preimage)?
10. On the operator's death, incapacity, or the dissolution of the operator's company, what successor arrangement would counsel want to see before any share is accepted? Does that successor need a license this operator does not have?
11. Is a key, or a Shamir share of a key, property for tax purposes in the jurisdictions counsel is asked about? This question does not assert that it is.
12. Does the analysis change if the counterparty is an individual rather than a firm, or if the operator is also one of the three holders?
13. Preview dust and tNIGHT are testnet units. Does a rehearsal that never touches mainnet still create a custody duty, a consumer-protection duty, or a record-keeping duty?
14. The on-chain committee, if Task C ever shows one, would be threshold signatures on the ledger, which is not the same as Shamir. Does counsel need that distinction in the terms, and should terms forbid describing Shamir as on-chain multi-signature control?
15. What must the operator not say in a pilot conversation — custody, insurance, a guarantee of recovery, a guarantee of a 3-key committee — until counsel has answered the questions above?
16. Is insurance or a bond something counsel would require before a share of someone else's key is accepted, and is the absence of insurance a reason to refuse the share?
17. Does sealing a key under a passphrase the operator also knows (the tester backup scheme) count as the operator holding the key in the clear for any of the questions above?

No answers are provided. No statute is interpreted. No jurisdiction is chosen.
