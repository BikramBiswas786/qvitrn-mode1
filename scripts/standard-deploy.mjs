// Deploy standard on Midnight Preview, then hand the committee to 2-of-3.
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
import { openWallet, contractProviders, indexerLookup, log, idOf, balances, registerForDust, sleep } from "./tester/midnight.mjs";
import { authorityOf } from "./tester/authority.mjs";
import { buildReplaceUpdate, committeeAuthority } from "./committee/handoff.mjs";
import { assertNotFrozen } from "./committee/deploy-final.mjs";

const WALLET = join(homedir(), ".qvitrn", "standard-preview.json");
const PRIVATE = join(homedir(), ".qvitrn", "standard-private.json");
const COMMITTEE = join(homedir(), ".qvitrn", "fresh-committee");
const ZK = join(REPO_ROOT, "managed", "standard");
const EVIDENCE = process.env.QVITRN_EVIDENCE || join(REPO_ROOT, "evidence", "standard-preview.json");

if (!existsSync(join(ZK, "keys", "spend.prover"))) {
  console.error("managed/standard has no proving keys. Compile without --skip-zk first.");
  process.exit(1);
}

function loadSeed() {
  const body = JSON.parse(readFileSync(WALLET, "utf8"));
  if (body.network !== "preview") throw new Error("REFUSED: standard wallet is not preview");
  const seed = String(body.seed ?? "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(seed)) throw new Error("REFUSED: standard wallet seed is not 32 bytes");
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

async function dustReady(handle, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    let timer;
    try {
      const state = await Promise.race([
        handle.wallet.waitForSyncedState(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("wallet sync timed out")), 20_000);
        }),
      ]);
      if (state.dust.balance(new Date()) >= 1n) return true;
    } catch (error) {
      log(`dust sync ${String(error?.message || error).slice(0, 140)}`);
    } finally {
      clearTimeout(timer);
    }
    await sleep(10_000);
  }
  return false;
}

const EARLIER = [];

function writePublic(body) {
  writeFileSync(EVIDENCE, JSON.stringify({ ...body, earlierAttempts: EARLIER }, null, 2) + "\n");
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

async function authoritySoon(address) {
  let timer;
  try {
    return await Promise.race([
      authorityOf(config.indexer, address),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("authority read timed out")), 25_000);
      }),
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function sendMaintenanceBounded(handle, update) {
  let timer;
  try {
    return await Promise.race([
      sendMaintenance(handle, update),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("handoff submit timed out")), 180_000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

const { Contract, pureCircuits } = await import(join(ZK, "contract", "index.js"));
const config = previewConfigFromEnv();
const fee = await openWallet(loadSeed(), config, "standard fee");
const bal = await balances(fee);
log(`fee ${bal.unshieldedAddress} NIGHT ${bal.night} Dust ${bal.dust}`);
if (bal.night === 0n) throw new Error("fee wallet has no NIGHT. Nothing was deployed.");
if (bal.dust === 0n) {
  log("registering NIGHT for Dust");
  await registerForDust(fee).catch((error) => log(`dust register ${String(error?.message || error).slice(0, 140)}`));
  if (!(await dustReady(fee, 25 * 60_000))) throw new Error("Dust was not generated. Nothing was deployed.");
}

const bag = loadPrivate();
const providers = contractProviders(fee, config, ZK, "qvitrn-standard");
let address = bag.address;
let deployTx = bag.deployTx;

if (!address) {
  const secret = Buffer.from(bag.pqSecret, "hex");
  const ed = Buffer.from(bag.edSeed, "hex");
  const account = pureCircuits.accountOf(secret);
  const pk = pointOf(ed25519.getPublicKey(ed));
  const compiled = CompiledContract.make("QvitrnStandard", Contract).pipe(
    CompiledContract.withWitnesses({
      pqSecret: (context) => [context.privateState, secret],
      nextSecret: (context) => [context.privateState, pad("")],
    }),
    CompiledContract.withCompiledFileAssets(ZK),
  );
  log("creating standard deploy");
  const made = await createUnprovenDeployTx(providers, {
    compiledContract: compiled,
    privateStateId: "standard",
    initialPrivateState: {},
    args: [pk, account],
  });
  address = made.public.contractAddress;
  bag.address = address;
  bag.deployKey = made.private.signingKey;
  savePrivate(bag);
  assertNotFrozen(address);
  log(`submitting standard deploy ${String(address).slice(0, 8)}…`);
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
  seen = await authoritySoon(address);
  if (seen) break;
  await sleep(10_000);
}
if (!seen) throw new Error(`submitted ${deployTx} but the indexer has not shown the contract`);
log(`indexed committee length ${seen.committee?.length} threshold ${seen.threshold} counter ${seen.counter}`);
writePublic({
  profile: "standard",
  network: "preview",
  status: "partial",
  contract: address,
  deployTx,
  handoffTx: bag.handoffTx ?? null,
  committee: {
    length: seen.committee?.length ?? null,
    threshold: Number(seen.threshold),
    counter: Number(seen.counter),
  },
  issued: false,
  claims: "Indexed. The handoff is not confirmed by this write. Committee keys are classical Schnorr. Not an edit of 9b7d97f6 or the four asset addresses. Not an audit. Not mainnet. Not post-quantum end to end.",
});
log("public evidence written before handoff");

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
  if (!(await dustReady(fee, 8 * 60_000))) {
    await registerForDust(fee).catch((error) => log(`dust register ${String(error?.message || error).slice(0, 140)}`));
    if (!(await dustReady(fee, 12 * 60_000))) throw new Error("Dust was not available for the handoff. Nothing further was sent.");
  }
  let handoffTx = null;
  let last = "none";
  for (let round = 1; round <= 6 && !handoffTx; round += 1) {
    try {
      handoffTx = await sendMaintenanceBounded(fee, update);
    } catch (error) {
      last = String(error?.message || error);
      log(`handoff attempt ${round} ${last.slice(0, 180)}`);
      const now = await authoritySoon(address);
      if (now?.committee?.length === 3 && Number(now.threshold) === 2) {
        seen = now;
        handoffTx = "indexed-before-submit-returned";
        log("indexer already shows the 2-of-3. Continuing without the submit return.");
        break;
      }
      try {
        await Promise.race([fee.wallet.waitForSyncedState(), sleep(20_000)]);
      } catch { /* resync is best-effort */ }
      await sleep(15_000);
    }
  }
  if (!handoffTx) throw new Error(`handoff refused: ${last.slice(0, 300)}`);
  bag.handoffTx = handoffTx;
  savePrivate(bag);
  log(`handoff submitted ${handoffTx}`);
  const handoffDeadline = Date.now() + 15 * 60_000;
  while (Date.now() < handoffDeadline) {
    seen = await authoritySoon(address);
    if (seen?.committee?.length === 3 && Number(seen.threshold) === 2) break;
    await sleep(10_000);
  }
}
if (!(seen?.committee?.length === 3 && Number(seen.threshold) === 2)) {
  throw new Error("handoff did not land as length 3 threshold 2. Not issuing.");
}

const found = await indexerLookup(deployTx, config.indexer).catch(() => null);
const evidence = {
  profile: "standard",
  network: "preview",
  contract: address,
  deployTx,
  handoffTx: bag.handoffTx ?? null,
  indexerHash: found?.hash ?? null,
  block: found?.block?.height ?? null,
  committee: { length: seen.committee.length, threshold: Number(seen.threshold), counter: Number(seen.counter) },
  issued: false,
  claims: "Q-VITRN standard. Rotating spend, envelope, and holder exit. Committee is 2-of-3 before any creating operation. Not a proved verifier swap until replace and rollback are indexed on this address. Hybrid-7 96da9258 remains that record. Committee keys are classical Schnorr. Not post-quantum end to end. Not an audit. Not mainnet.",
};
writePublic(evidence);
log(`standard deployed ${address}`);
log(`committee length ${seen.committee.length} threshold ${seen.threshold}. No issue was sent.`);
process.exit(0);
