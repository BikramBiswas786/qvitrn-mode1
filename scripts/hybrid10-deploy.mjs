// Deploy hybrid-10 on Midnight Preview, then hand the committee to 2-of-3.
// Does not issue. Does not print seeds or signing keys.
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import * as ledger from "@midnightntwrk/ledger-v9";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenDeployTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { REPO_ROOT } from "./tester/wallet-file.mjs";
import { previewConfigFromEnv } from "./tester/preview.mjs";
import { openWallet, contractProviders, indexerLookup, log, idOf, balances, sleep } from "./tester/midnight.mjs";
import { authorityOf } from "./tester/authority.mjs";
import { buildReplaceUpdate, committeeAuthority } from "./committee/handoff.mjs";
import { assertNotFrozen } from "./committee/deploy-final.mjs";

const WALLET = join(homedir(), ".qvitrn", "hybrid9-preview.json");
const PRIVATE = process.env.QVITRN_H10_PRIVATE || join(homedir(), ".qvitrn", "hybrid10-private.json");
const COMMITTEE = join(homedir(), ".qvitrn", "fresh-committee");
const ZK = join(REPO_ROOT, "managed", "hybrid10");
const EVIDENCE = process.env.QVITRN_H10_EVIDENCE || join(REPO_ROOT, "evidence", "hybrid10-preview.json");

function loadSeed() {
  const body = JSON.parse(readFileSync(WALLET, "utf8"));
  if (body.network !== "preview") throw new Error("REFUSED: wallet is not preview");
  return String(body.seed).trim().toLowerCase();
}

function loadPrivate() {
  if (!existsSync(PRIVATE)) {
    const body = { network: "preview", pqSecret: randomBytes(32).toString("hex") };
    mkdirSync(join(homedir(), ".qvitrn"), { recursive: true, mode: 0o700 });
    writeFileSync(PRIVATE, JSON.stringify(body, null, 2), { mode: 0o600 });
    chmodSync(PRIVATE, 0o600);
  }
  return JSON.parse(readFileSync(PRIVATE, "utf8"));
}

function savePrivate(body) {
  writeFileSync(PRIVATE, JSON.stringify(body, null, 2), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
}

function pad() {
  return new Uint8Array(32);
}

function members() {
  return [0, 1, 2].map((seat) => {
    const body = JSON.parse(readFileSync(join(COMMITTEE, `member-${seat}.json`), "utf8"));
    if (!body.verifyingKey) throw new Error(`member-${seat} has no verifying key`);
    return body;
  });
}

async function sendMaintenance(handle, update) {
  const noProof = { check: async () => [], prove: async () => new Uint8Array(), lookupKey: async () => undefined };
  const unproven = ledger.Transaction.fromParts(
    "preview",
    undefined,
    undefined,
    ledger.Intent.new(new Date(Date.now() + 3600_000)).addMaintenanceUpdate(update),
  );
  const unbound = await unproven.prove(noProof, ledger.CostModel.initialCostModel());
  const adopted = handle.wallet.adoptTransaction(unbound.serialize(), "Unbound");
  const recipe = await handle.wallet.balanceUnboundTransaction(adopted, { ttl: new Date(Date.now() + 3600_000) });
  const signed = await handle.wallet.signRecipe(recipe, (data) => handle.keystore.signDataAsync(data));
  const finalized = await handle.wallet.finalizeRecipe(signed);
  return idOf(await handle.wallet.submitTransaction(handle.wallet.adoptTransaction(finalized.serialize(), "Finalized")));
}

if (!existsSync(join(ZK, "keys", "register.prover"))) throw new Error("hybrid-10 proving keys are missing");
const { Contract, pureCircuits } = await import(join(ZK, "contract", "index.js"));
const config = previewConfigFromEnv();
const fee = await openWallet(loadSeed(), config, "hybrid-10 fee");
const bal = await balances(fee);
log(`NIGHT ${bal.night} Dust ${bal.dust}`);
if (bal.dust === 0n) throw new Error("no Dust. Nothing was deployed.");
const bag = loadPrivate();
const providers = contractProviders(fee, config, ZK, "qvitrn-hybrid10");
let address = bag.address;
let deployTx = bag.deployTx;

if (!address) {
  const secret = Buffer.from(bag.pqSecret, "hex");
  const account = pureCircuits.accountOf(secret);
  const compiled = CompiledContract.make("QvitrnHybrid10", Contract).pipe(
    CompiledContract.withWitnesses({
      pqSecret: (context) => [context.privateState, secret],
      nextSecret: (context) => [context.privateState, pad()],
    }),
    CompiledContract.withCompiledFileAssets(ZK),
  );
  log("creating hybrid-10 deploy");
  const made = await createUnprovenDeployTx(providers, {
    compiledContract: compiled,
    privateStateId: "hybrid10",
    initialPrivateState: {},
    args: [account],
  });
  address = made.public.contractAddress;
  bag.address = address;
  bag.deployKey = made.private.signingKey;
  savePrivate(bag);
  assertNotFrozen(address);
  const sent = await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx });
  deployTx = idOf(sent);
  bag.deployTx = deployTx;
  savePrivate(bag);
  log(`deploy submitted ${deployTx}`);
} else {
  log(`resuming ${String(address).slice(0, 8)}…`);
}

const deadline = Date.now() + 20 * 60_000;
let seen = null;
while (Date.now() < deadline) {
  seen = await authorityOf(config.indexer, address).catch(() => null);
  if (seen) break;
  await sleep(10_000);
}
if (!seen) throw new Error("deploy was not indexed");
if (!(seen.committee?.length === 3 && Number(seen.threshold) === 2)) {
  if (seen.committee?.length !== 1) throw new Error(`unexpected committee length ${seen.committee?.length}`);
  const nextAuthority = committeeAuthority(members(), 2, BigInt(seen.counter) + 1n);
  const update = buildReplaceUpdate({
    address,
    againstCounter: BigInt(seen.counter),
    nextAuthority,
    signers: [{ index: 0, signingKey: bag.deployKey }],
  });
  log("submitting 2-of-3 handoff");
  bag.handoffTx = await sendMaintenance(fee, update);
  savePrivate(bag);
  const handoffDeadline = Date.now() + 15 * 60_000;
  while (Date.now() < handoffDeadline) {
    seen = await authorityOf(config.indexer, address).catch(() => null);
    if (seen?.committee?.length === 3 && Number(seen.threshold) === 2) break;
    await sleep(10_000);
  }
}
if (!(seen?.committee?.length === 3 && Number(seen.threshold) === 2)) throw new Error("handoff did not land");
const found = await indexerLookup(deployTx, config.indexer).catch(() => null);
writeFileSync(EVIDENCE, JSON.stringify({
  profile: "hybrid-10",
  network: "preview",
  contract: address,
  deployTx,
  handoffTx: bag.handoffTx ?? null,
  block: found?.block?.height ?? null,
  hash: found?.hash ?? null,
  committee: { length: seen.committee.length, threshold: Number(seen.threshold), counter: Number(seen.counter) },
  issued: false,
}, null, 2) + "\n");
log(`hybrid-10 ${address}`);
log(`committee length ${seen.committee.length} threshold ${seen.threshold}. No issue was sent.`);
