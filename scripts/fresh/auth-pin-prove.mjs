// Proves one stored auth-pin call with the wallet closed.
// Usage: node scripts/fresh/auth-pin-prove.mjs replace|record|bind
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { httpClientProofProvider } from "@midnightntwrk/midnight-js-http-client-proof-provider";
import { NodeZkConfigProvider } from "@midnightntwrk/midnight-js-node-zk-config-provider";
import { LedgerTransaction } from "@midnightntwrk/midnight-js-types";
import { assertLocalProofServer } from "../tester/preview.mjs";
import { REPO_ROOT } from "../tester/wallet-file.mjs";
import { log } from "../tester/midnight.mjs";

const circuit = process.argv[2];
if (!["replace", "record", "bind"].includes(circuit)) throw new Error("usage: auth-pin-prove.mjs replace|record|bind");
const HOME = join(homedir(), ".qvitrn", "fresh");
const input = join(HOME, `auth-pin-${circuit}-unproven.bin`);
const output = join(HOME, `auth-pin-${circuit}-unbound.bin`);
const ZK = join(REPO_ROOT, "managed", "auth-pin");

await assertLocalProofServer("http://127.0.0.1:6300");
const unproven = LedgerTransaction.fromBytes("v9", "Unproven", new Uint8Array(readFileSync(input)));
const proof = httpClientProofProvider({
  url: "http://127.0.0.1:6300",
  zkConfigProvider: new NodeZkConfigProvider(ZK),
  timeout: 900_000,
});
log(`proving ${circuit} (${unproven.serialize().length} unproven bytes) with the wallet closed`);
const proven = await proof.proveTx(unproven);
const bytes = Buffer.from(proven.serialize());
writeFileSync(output, bytes, { mode: 0o600 });
chmodSync(output, 0o600);
log(`${circuit} proof stored (${bytes.length} unbound bytes)`);
process.exit(0);
