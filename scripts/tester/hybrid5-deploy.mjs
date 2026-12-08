// Deploy qvitrn-hybrid-5 on Midnight Preview and write the public tx id.
// Needs managed/hybrid5 compiled with keys, a loopback proof server 9.0.2,
// and QVITRN_WALLET_SEED (the fee wallet). Does not print the seed or the deploy key.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ed25519 } from "@noble/curves/ed25519.js";
import { randomBytes } from "node:crypto";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenDeployTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { REPO_ROOT, loadFunderSeed } from "./wallet-file.mjs";
import { previewConfigFromEnv } from "./preview.mjs";
import { openWallet, contractProviders, indexerLookup, log, idOf } from "./midnight.mjs";
import { authorityOf } from "./authority.mjs";
import { warnIfOneKey } from "../committee/deploy-final.mjs";
import { writeEvidence } from "./common.mjs";

const ZK = join(REPO_ROOT, "managed", "hybrid5");
if (!existsSync(join(ZK, "contract", "index.js"))) {
  console.error("managed/hybrid5 is missing. Run: compact compile contracts/qvitrn-hybrid-5.compact managed/hybrid5");
  process.exit(1);
}
const { Contract, pureCircuits } = await import(join(ZK, "contract", "index.js"));

const pad = (text) => {
  const out = new Uint8Array(32);
  out.set(new TextEncoder().encode(text));
  return out;
};
const pointOf = (raw) => {
  const point = ed25519.Point.fromHex(raw);
  return { x: point.x, y: point.y };
};

const config = previewConfigFromEnv();
const fee = await openWallet(loadFunderSeed().seed, config, "fee wallet");
const providers = contractProviders(fee, config, ZK, "qvitrn-hybrid5");
const secret = randomBytes(32);
const ed = randomBytes(32);
const account = pureCircuits.accountOf(secret);
const pk = pointOf(ed25519.getPublicKey(ed));
const compiled = CompiledContract.make("QvitrnHybrid5", Contract).pipe(
  CompiledContract.withWitnesses({
    pqSecret: (context) => [context.privateState, secret],
    nextSecret: (context) => [context.privateState, pad("")],
  }),
  CompiledContract.withCompiledFileAssets(ZK),
);
log("creating hybrid-5 deploy");
const made = await createUnprovenDeployTx(providers, {
  compiledContract: compiled,
  privateStateId: "hybrid5",
  initialPrivateState: {},
  args: [pk, account],
});
const address = made.public.contractAddress;
log(`submitting hybrid-5 deploy ${address.slice(0, 8)}…`);
const sent = await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx });
const tx = idOf(sent);
const deadline = Date.now() + 15 * 60_000;
let seen = null;
while (Date.now() < deadline) {
  seen = await authorityOf(config.indexer, address).catch(() => null);
  if (seen) break;
  await new Promise((r) => setTimeout(r, 10_000));
}
if (!seen) {
  console.error(`submitted ${tx} but the indexer has not shown ${address} yet`);
  process.exit(1);
}
const found = await indexerLookup(tx, config.indexer).catch(() => null);
const evidence = {
  profile: "qvitrn-hybrid-5",
  contract: address,
  runs: [{
    contract: address,
    entries: [{ op: "deploy", account: "minter", tx, indexerHash: found?.hash ?? null, block: found?.block?.height ?? null }],
  }],
};
writeEvidence(join(REPO_ROOT, "evidence", "runs-hybrid5.json"), evidence);
log(`hybrid-5 deployed ${address} tx ${tx} committee length ${seen.committee?.length}`);
warnIfOneKey(seen, address);
await fee.wallet.stop().catch(() => {});
