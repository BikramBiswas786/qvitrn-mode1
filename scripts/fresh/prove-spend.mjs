// Proves the stored spend with no wallet open. The unproven bytes stay mode 0600
// outside the repo. Nothing here is printed except the byte length.
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { httpClientProofProvider } from "@midnightntwrk/midnight-js-http-client-proof-provider";
import { NodeZkConfigProvider } from "@midnightntwrk/midnight-js-node-zk-config-provider";
import { LedgerTransaction } from "@midnightntwrk/midnight-js-types";
import { assertLocalProofServer } from "../tester/preview.mjs";
import { REPO_ROOT } from "../tester/wallet-file.mjs";
import { log } from "../tester/midnight.mjs";

const HOME = join(homedir(), ".qvitrn", "fresh");
const UNPROVEN = join(HOME, "spend-unproven.bin");
const UNBOUND = join(HOME, "spend-unbound.bin");
const ZK = join(REPO_ROOT, "managed", "spend-pin");

await assertLocalProofServer("http://127.0.0.1:6300");
const unproven = LedgerTransaction.fromBytes("v9", "Unproven", new Uint8Array(readFileSync(UNPROVEN)));
const proof = httpClientProofProvider({
  url: "http://127.0.0.1:6300",
  zkConfigProvider: new NodeZkConfigProvider(ZK),
  timeout: 900_000,
});
log(`proving spend (${unproven.serialize().length} unproven bytes) with the wallet closed`);
const proven = await proof.proveTx(unproven);
const bytes = Buffer.from(proven.serialize());
writeFileSync(UNBOUND, bytes, { mode: 0o600 });
chmodSync(UNBOUND, 0o600);
log(`spend proof stored (${bytes.length} unbound bytes)`);
process.exit(0);
