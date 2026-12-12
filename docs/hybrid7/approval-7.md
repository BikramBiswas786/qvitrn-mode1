# Approval registry

Side module. Not part of the normative token standard. A side note in MIP #462 does not change that proposal. Not for the forum posts.

No authority over verifier keys. The proof system is unchanged. Not post-quantum upgrade governance.

`contracts/qvitrn-approval-7.compact` records that two of three seats approved a hash. It is not Midnight's maintenance committee. Nothing in this contract can insert a verifier key, and nothing forces the maintenance authority to follow the recorded hash. Its use is a public, checkable record of who approved which hash before a maintenance update.

## How the seats are bound

The three seat hashes are constructor arguments. They are fixed in the deploy transaction. There is no enroll circuit, so a later caller cannot set the seats. That is the answer to the first-caller window.

A seat hash is `keccak256(pad(32, "qvitrn-approval-7"), secret)`. It does not include the contract address, because the address is not known when the deploy arguments are built. Use a fresh secret for each deploy. The recorded approval lives only on this contract.

## How a seat is authenticated

A seat is a Keccak-256 preimage. `approve` checks `seatOf(secret)` against the named seat hash. This file has no Ed25519 check and no other classical signature.

## Who can reset it

No one. No circuit writes `seat0`, `seat1`, or `seat2` after the constructor. There is no admin key, no replace, and no reset.

## What a call does

`approve` names two different seat numbers in public, proves the preimage of each, stores `approvedHash`, and increments `approvalCounter`. One seat, the same seat twice, an outsider, an empty hash, and a replay are refused. `proofTag` is `ec-snark`. No circuit writes it.

Compact 0.37.0 has no `mlDsa65Verify`. The compiler rejects that call. The Compact proof remains an elliptic-curve zk-SNARK.

## Preview record

| | |
|---|---|
| Address | `a4d144be06ed8d243b29cff83d5fc59bcf3c984d6b7f2e7cfb92653020a161be` |
| Deploy | `00b83173d044612d1f1debf99aafbc86a0b2743ee0f7ee1293d125fdb1d444d243` block 496044 |
| Approve | `0034b58aa74fbb3ffdcf212f3ac0617fce03689cfb50f7f059e487e71a1d72a54b` block 496052 |
| Level | L4. Evidence: `evidence/approval7-deploy.json` |

The three seat secrets were split 2-of-3, restored from two holder stores, and refused from one, before the approve. The shares are outside the repository. This contract still cannot insert a verifier key.

The client follow for a later network is `followVerifier` in `src/mode1/artifact-registry.ts`. It selects artifacts by verifier-key hash on `preview`, `preprod`, or `mainnet`. It does not read this registry, and this registry does not move verifier keys.

