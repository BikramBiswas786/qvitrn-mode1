// Read-only: compare verifier keys from a local `compact compile` (with keys) to the ones
// stored in the deployed Preview contract. Usage:
//   node scripts/check-verifier-keys.mjs [mode1|mode2|grade2] [managed dir]
import { readFileSync } from "node:fs";
import { ContractState } from "@midnightntwrk/ledger-v9";

const ADDRESSES = {
  mode1: "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c",
  mode2: "7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2",
  grade2: "8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a",
};
const profile = process.argv[2] || "mode1";
const dir = process.argv[3] || `managed/${profile}`;
const address = ADDRESSES[profile];
if (!address) throw new Error(`unknown profile ${profile}`);
const response = await fetch("https://indexer.preview.midnight.network/api/v4/graphql", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ query: "query($a: HexEncoded!) { contract(address: $a) { state } }", variables: { a: address } }),
});
const stateHex = (await response.json()).data?.contract?.state;
if (!stateHex) throw new Error("indexer returned no state");
const state = ContractState.deserialize(Uint8Array.from(Buffer.from(stateHex, "hex")));
let failed = 0;
for (const op of state.operations()) {
  const deployed = Buffer.from(state.operation(op).verifierKey);
  let local;
  try {
    local = readFileSync(`${dir}/keys/${op}.verifier`);
  } catch {
    console.log(`MISSING ${op}: ${dir}/keys/${op}.verifier (compile with keys first)`);
    failed += 1;
    continue;
  }
  const same = deployed.equals(local);
  if (!same) failed += 1;
  console.log(`${same ? "MATCH" : "DIFFER"} ${op} (${deployed.length} bytes deployed, ${local.length} local)`);
}
process.exit(failed ? 1 : 0);
