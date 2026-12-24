// Deploy hybrid-9 on Midnight Preview, then hand the committee to 2-of-3.
// Does not issue. Does not print seeds, deploy keys, or committee signing keys.
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { ed25519 } from "@noble/curves/ed25519.js";
import * as ledger from "@midnightntwrk/ledger-v9";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenDeployTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { REPO_ROOT } from "./tester/wallet-file.mjs";
import { previewConfigFromEnv } from "./tester/preview.mjs";
import { openWallet, contractProviders, indexerLookup, log, idOf, balances, registerForDust, waitForDust, sleep } from "./tester/midnight.mjs";
import { authorityOf } from "./tester/authority.mjs";
import { buildReplaceUpdate, committeeAuthority } from "./committee/handoff.mjs";
import { assertNotFrozen } from "./committee/deploy-final.mjs";

const WALLET = join(homedir(), ".qvitrn", "hybrid9-preview.json");
const PRIVATE = join(homedir(), ".qvitrn", "hybrid9-private.json");
const COMMITTEE = join(homedir(), ".qvitrn", "fresh-committee");
const ZK = join(REPO_ROOT, "managed", "hybrid9");
const EVIDENCE = process.env.QVITRN_EVIDENCE || join(REPO_ROOT, "evidence", "hybrid9-preview.json");

if (!existsSync(join(ZK, "keys", "spend.prover"))) {
  console.error("managed/hybrid9 has no proving keys. Compile without --skip-zk first.");
  process.exit(1);
}

function loadSeed() {
  const body = JSON.parse(readFileSync(WALLET, "utf8"));
  if (body.network !== "preview") throw new Error("REFUSED: hybrid-9 wallet is not preview");
  const seed = String(body.seed ?? "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(seed)) throw new Error("REFUSED: hybrid-9 wallet seed is not 32 bytes");
  return seed;
}

function loadPrivate() {
  if (!existsSync(PRIVATE)) {
    const body = {
      network: "preview",
      pqSecret: randomBytes(32).toString("hex"),
      edSeed: randomBytes(32).toString("hex"),
      address: null,
      deployKey: null,
      deployTx: null,
      handoffTx: null,
    };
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

function pad(text) {
  const out = new Uint8Array(32);
  out.set(new TextEncoder().encode(text));
  return out;
}

function pointOf(raw) {
  const point = ed25519.Point.fromHex(raw);
  return { x: point.x, y: point.y };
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

const { Contract, pureCircuits } = await import(join(ZK, "contract", "index.js"));
const config = previewConfigFromEnv();
const fee = await openWallet(loadSeed(), config, "hybrid-9 fee");
const bal = await balances(fee);
log(`fee ${bal.unshieldedAddress} NIGHT ${bal.night} Dust ${bal.dust}`);
if (bal.night === 0n) throw new Error("fee wallet has no NIGHT. Nothing was deployed.");
if (bal.dust === 0n) {
  log("registering NIGHT for Dust");
  await registerForDust(fee);
  if (!(await waitForDust(fee, 1n, 25 * 60_000))) throw new Error("Dust was not generated. Nothing was deployed.");
}

const bag = loadPrivate();
const providers = contractProviders(fee, config, ZK, "qvitrn-hybrid9");
let address = bag.address;
let deployTx = bag.deployTx;

if (!address) {
  const secret = Buffer.from(bag.pqSecret, "hex");
  const ed = Buffer.from(bag.edSeed, "hex");
  const account = pureCircuits.accountOf(secret);
  const pk = pointOf(ed25519.getPublicKey(ed));
  const compiled = CompiledContract.make("QvitrnHybrid9", Contract).pipe(
    CompiledContract.withWitnesses({
      pqSecret: (context) => [context.privateState, secret],
      nextSecret: (context) => [context.privateState, pad("")],
    }),
    CompiledContract.withCompiledFileAssets(ZK),
  );
  log("creating hybrid-9 deploy");
  const made = await createUnprovenDeployTx(providers, {
    compiledContract: compiled,
    privateStateId: "hybrid9",
    initialPrivateState: {},
    args: [pk, account],
  });
  address = made.public.contractAddress;
  bag.address = address;
  bag.deployKey = made.private.signingKey;
  savePrivate(bag);
  assertNotFrozen(address);
  log(`submitting hybrid-9 deploy ${String(address).slice(0, 8)}…`);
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
if (!seen) throw new Error(`submitted ${deployTx} but the indexer has not shown the contract`);
log(`indexed committee length ${seen.committee?.length} threshold ${seen.threshold} counter ${seen.counter}`);

if (!(seen.committee?.length === 3 && Number(seen.threshold) === 2)) {
  if (seen.committee?.length !== 1) throw new Error(`unexpected committee length ${seen.committee?.length}. Not handing off.`);
  const nextAuthority = committeeAuthority(members(), 2, BigInt(seen.counter) + 1n);
  const update = buildReplaceUpdate({
    address,
    againstCounter: BigInt(seen.counter),
    nextAuthority,
    signers: [{ index: 0, signingKey: bag.deployKey }],
  });
  log("waiting for Dust before the handoff");
  if (!(await waitForDust(fee, 1n, 8 * 60_000))) {
    await registerForDust(fee).catch((error) => log(`dust register ${String(error?.message || error).slice(0, 140)}`));
    if (!(await waitForDust(fee, 1n, 12 * 60_000))) throw new Error("Dust was not available for the handoff. Nothing further was sent.");
  }
  let handoffTx = null;
  let last = "none";
  for (let round = 1; round <= 6 && !handoffTx; round += 1) {
    try {
      handoffTx = await sendMaintenance(fee, update);
    } catch (error) {
      last = String(error?.message || error);
      log(`handoff attempt ${round} ${last.slice(0, 180)}`);
      try { await fee.wallet.waitForSyncedState(); } catch { /* resync is best-effort */ }
      await sleep(30_000);
    }
  }
  if (!handoffTx) throw new Error(`handoff refused: ${last.slice(0, 300)}`);
  bag.handoffTx = handoffTx;
  savePrivate(bag);
  log(`handoff submitted ${handoffTx}`);
  const handoffDeadline = Date.now() + 15 * 60_000;
  while (Date.now() < handoffDeadline) {
    seen = await authorityOf(config.indexer, address).catch(() => null);
    if (seen?.committee?.length === 3 && Number(seen.threshold) === 2) break;
    await sleep(10_000);
  }
}
if (!(seen?.committee?.length === 3 && Number(seen.threshold) === 2)) {
  throw new Error("handoff did not land as length 3 threshold 2. Not issuing.");
}

const found = await indexerLookup(deployTx, config.indexer).catch(() => null);
const evidence = {
  profile: "hybrid-9",
  network: "preview",
  contract: address,
  deployTx,
  handoffTx: bag.handoffTx ?? null,
  indexerHash: found?.hash ?? null,
  block: found?.block?.height ?? null,
  committee: { length: seen.committee.length, threshold: Number(seen.threshold), counter: Number(seen.counter) },
  issued: false,
  claims: "New address. Rotating spend. Committee is 2-of-3 before any creating operation. Committee keys are classical. Not an edit of hybrid-6 or the four asset profiles. Not an audit. Not mainnet. Not post-quantum end to end.",
};
writeFileSync(EVIDENCE, JSON.stringify(evidence, null, 2) + "\n");
log(`hybrid-9 deployed ${address}`);
log(`committee length ${seen.committee.length} threshold ${seen.threshold}. No issue was sent.`);
