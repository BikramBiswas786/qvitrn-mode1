// Prove one already-built transaction. Does not open a wallet.
// The input file is mode 0600 and is not printed.
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { LedgerTransaction } from "@midnightntwrk/midnight-js-types";
import { httpClientProofProvider } from "@midnightntwrk/midnight-js-http-client-proof-provider";
import { NodeZkConfigProvider } from "@midnightntwrk/midnight-js-node-zk-config-provider";

const inPath = process.argv[2];
const outPath = process.argv[3];
const keyDir = process.argv[4] || process.env.ZK_DIR;
if (!inPath || !outPath || !keyDir) throw new Error("usage: prove-file.mjs in out keyDir");
const log = (m) => console.log(new Date().toISOString(), m);
log("keys " + keyDir);
const zkConfigProvider = new NodeZkConfigProvider(keyDir, { verify: "off" });
const proofProvider = httpClientProofProvider({
  url: "http://127.0.0.1:6300",
  zkConfigProvider,
  timeout: 600_000,
});
const bytes = readFileSync(inPath);
log("proving " + bytes.length + " bytes");
const wrapped = LedgerTransaction.fromBytes("v9", "Unproven", bytes);
const proven = await proofProvider.proveTx(wrapped);
const out = typeof proven?.serialize === "function" ? proven.serialize() : proven;
if (!out || typeof out.length !== "number") throw new Error("prove did not return bytes");
writeFileSync(outPath, Buffer.from(out), { mode: 0o600 });
chmodSync(outPath, 0o600);
log("proven " + out.length);
