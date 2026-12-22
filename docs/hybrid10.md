# hybrid-10

Preview `0bece586f23c3354c74ca0cd6f7af29f2cbf720d18c2e2ff1951d0b4336459e3`.

Deploy block 656675. Committee handed to 2-of-3 before any issue. Minter registered at block 656735. Holder registered at block 656762. Issue of 25 at block 656852. Transfer of 10 at block 656881. After that read: minter 15, holder 10. The registration secret no longer opens the minter. The rotated secret does.

The spend does not call `ed25519Verify`. It opens the current Keccak-256 commitment and stores a different next one.

An earlier deployment, `6228c686…`, issued 25 and rotated, then the next witness was not stored, so that address was not used for the transfer. It is not this one.

Committee keys are classical Schnorr. The Compact proof is an elliptic-curve zk-SNARK. Not an audit. Not mainnet.
