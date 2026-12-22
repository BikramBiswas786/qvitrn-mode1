// Proves the stored hybrid-9 call. The prover key is written to disk and this process
// drops it before curl talks to the proof server, so the two do not hold it at once.
// Does not print witnesses.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { NodeZkConfigProvider } from "@midnightntwrk/midnight-js-node-zk-config-provider";
import { LedgerTransaction, zkConfigToProvingKeyMaterial } from "@midnightntwrk/midnight-js-types";
import { createCheckPayload, createProvingPayload, parseCheckResult } from "@midnightntwrk/midnight-js-protocol/v9";
import { CostModel, Transaction } from "@midnightntwrk/ledger-v9";
import { assertLocalProofServer } from "./tester/preview.mjs";
import { REPO_ROOT } from "./tester/wallet-file.mjs";
import { log } from "./tester/midnight.mjs";

const UNPROVEN = join(homedir(), ".qvitrn", "hybrid9-unproven.bin");
const UNBOUND = join(homedir(), ".qvitrn", "hybrid9-unbound.bin");
const BODY = "/tmp/h9-prove-body.bin";
const OUT = "/tmp/h9-prove-out.bin";
const ZK = join(REPO_ROOT, "managed", "hybrid9");

await assertLocalProofServer("http://127.0.0.1:6300");
const zk = new NodeZkConfigProvider(ZK);

function circuitOf(keyLocation) {
  const text = String(keyLocation);
  const slash = text.lastIndexOf("/");
  const query = text.indexOf("?");
  if (slash >= 0) return text.slice(slash + 1, query >= 0 ? query : undefined);
  return text;
}

async function keyMaterial(keyLocation) {
  const name = circuitOf(keyLocation);
  if (name.startsWith("midnight/") || name.includes(":")) return undefined;
  return zkConfigToProvingKeyMaterial(await zk.get(name));
}

const provider = {
  async check(preimage, keyLocation) {
    const material = await keyMaterial(keyLocation);
    const payload = createCheckPayload(preimage, material?.ir);
    const response = await fetch("http://127.0.0.1:6300/check", {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: payload,
    });
    if (!response.ok) throw new Error(`check refused HTTP ${response.status}`);
    return parseCheckResult(new Uint8Array(await response.arrayBuffer()));
  },
  async prove(preimage, keyLocation, overwriteBindingInput) {
    let material = await keyMaterial(keyLocation);
    if (!material?.proverKey) throw new Error(`no prover key for ${circuitOf(keyLocation)}`);
    let payload = createProvingPayload(preimage, overwriteBindingInput, material);
    writeFileSync(BODY, Buffer.from(payload));
    const bytes = payload.length;
    payload = undefined;
    material = undefined;
    if (global.gc) global.gc();
    log(`proving ${bytes} payload bytes with the key released`);
    const sent = spawnSync("curl", [
      "-sf", "--max-time", "850",
      "-H", "Content-Type: application/octet-stream",
      "--data-binary", `@${BODY}`,
      "-o", OUT,
      "http://127.0.0.1:6300/prove",
    ], { encoding: "utf8" });
    if (sent.status !== 0) throw new Error(`prove refused: ${(sent.stderr || sent.stdout || "no response").slice(0, 240)}`);
    return new Uint8Array(readFileSync(OUT));
  },
  async lookupKey(keyLocation) {
    try {
      return await keyMaterial(keyLocation);
    } catch {
      return undefined;
    }
  },
};

const handle = LedgerTransaction.fromBytes("v9", "Unproven", new Uint8Array(readFileSync(UNPROVEN)));
const unproven = handle.deserialize({ v9: Transaction });
log(`proving hybrid-9 (${unproven.serialize().length} unproven bytes)`);
const proven = await unproven.prove(provider, CostModel.initialCostModel());
const stored = Buffer.from(proven.serialize());
writeFileSync(UNBOUND, stored, { mode: 0o600 });
chmodSync(UNBOUND, 0o600);
log(`hybrid-9 proof stored (${stored.length} unbound bytes)`);
