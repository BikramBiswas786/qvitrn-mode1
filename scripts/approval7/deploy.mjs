// Experimental deploy of qvitrn-approval-7 on Midnight Preview.
// Generates three fresh seat secrets, computes their hashes, deploys with them as constructor args.
// Does not print secrets. Writes public address and tx id only.
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes, createHash } from "node:crypto";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenDeployTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { REPO_ROOT, loadFunderSeed } from "../tester/wallet-file.mjs";
import { previewConfigFromEnv } from "../tester/preview.mjs";
import { openWallet, contractProviders, indexerLookup, log, idOf } from "../tester/midnight.mjs";

const ZK = join(REPO_ROOT, "managed", "approval7");
if (!existsSync(join(ZK, "contract", "index.js"))) {
  console.error("managed/approval7 missing. Run: npm run compile:approval7 && compact compile with keys if needed");
  process.exit(1);
}
const { Contract } = await import(join(ZK, "contract", "index.js"));

function seatOf(secret) {
  const domain = Buffer.alloc(32);
  domain.write("qvitrn-approval-7");
  const input = Buffer.concat([domain, secret]);
  return createHash("sha3-256").update(input).digest(); // Keccak-256 is SHA3-256
}

const config = previewConfigFromEnv();
const fee = await openWallet(loadFunderSeed().seed, config, "fee wallet");
const providers = contractProviders(fee, config, ZK, "approval7-deploy");

const secrets = [randomBytes(32), randomBytes(32), randomBytes(32)];
const seats = secrets.map(seatOf);
// Do not log secrets
secrets.forEach(s => s.fill(0));

const contract = CompiledContract.make("QvitrnApproval7", Contract);
const deployTx = await createUnprovenDeployTx(providers, contract, seats[0], seats[1], seats[2]);
const submitted = await submitTxAsync(providers, deployTx);
const txId = idOf(submitted);
log(`deploy tx ${txId}`);
const found = await indexerLookup(txId, config.indexer).catch(() => null);
const address = found?.contractAddress || "pending";
writeFileSync(join(REPO_ROOT, "evidence", "approval7-deploy.json"), JSON.stringify({
  profile: "qvitrn-approval-7-experimental",
  status: found ? "deployed" : "submitted",
  level: "L4",
  txId,
  address,
  note: "experimental approval registry, no authority over verifier keys",
  secrets: "none",
}, null, 2));
log(`address ${address}`);
await fee.wallet.stop().catch(() => {});
