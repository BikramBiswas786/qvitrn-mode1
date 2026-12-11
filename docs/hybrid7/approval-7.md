# Experimental approval registry

Not part of the normative standard. Not for MIP #462. Not for the forum posts.

No authority over verifier keys. The proof system is unchanged. Not a Preview deployment. Not post-quantum upgrade governance.

`contracts/qvitrn-approval-7.compact` records that two of three seats approved a hash. It is not Midnight's maintenance committee. Nothing in this contract can insert a verifier key, and nothing forces the maintenance authority to follow the recorded hash. Its honest use is a public, checkable record of who approved which hash before a maintenance update.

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

`npm test` compiles this with `--skip-zk` and executes it in the Compact runtime. That is L3. It is not a chain run. The seat-binding note has been read. Experimental deploy to Preview is now permitted for this module only.
