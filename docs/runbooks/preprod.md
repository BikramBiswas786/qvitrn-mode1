# Preprod

Hybrid-7 is indexed on Midnight Preprod. It is not end-to-end post-quantum and not mainnet.

| Item | Value |
|---|---|
| Run | 49395278106 |
| Contract | `4118b4ae33b7092e817143d19490154e5f6f893f31ba1b0fc2c0dcdc0a446d4d` |
| Deploy | `00f6e0a93b5c02ca8ffdd786c06e3bd7e15c45b0571052e9f516897ac4e065583b` block 3844461 |
| Replace | `00c05531c19de8d91b96f183578a9fbd32bc8a16f64502e5c16d527fb5922f6d0d` |
| Rollback | `0048151041223955643bfb68c925a7449e0b42e24b98a0ca5599932a719e4724dd` |
| Evidence | `evidence/preprod-hybrid7.json` |
| Hosts | `wss://rpc.preprod.shielded.tools`, `https://indexer.preprod.shielded.tools/api/v4/graphql` |
| Proof | elliptic-curve zk-SNARK, proof server `midnightntwrk/proof-server:9.0.2` |
| Circuit literal | `midnight-preview` (profile noun, not the network name) |

Other profiles are not Preprod evidence until their own indexed transactions exist. The suite workflow uses one fee wallet for those deploys. Do not send another 5000 tNIGHT to an address whose runner has already exited.

Not ML-DSA. Not an accepted MIP. Not mainnet.
