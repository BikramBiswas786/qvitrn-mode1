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
import { openWallet, contractProviders, indexerLookup, log, idOf, balances, registerForDust, sleep } from "./tester/midnight.mjs";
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

const EARLIER = [
  {
    address: "a7ea0afef560d7f0f55c447543ab09b375efb9bb1fa7693bda57f6f56c6874a2",
    deployTx: "004c7589e084019f1edc81954331888795384514db6b422d928a6c77301bd93e2c",
    deployBlock: 681347,
    indexerHash: "16a18ab964f1827cae9e2bc256f174fba746613f970be7a868a9f73320ccf6a1",
    committee: { length: 1, threshold: 1, counter: 0 },
    handoff: "not sent",
    run: "51594677969",
    note: "Dust was spent by the deploy. Handoff was not sent. The deploy key died with the runner. No creating call.",
  },
  {
    address: "da73eccfd223e90203e7222b5bf944eebd6153165b8790e6784cb440fb8125dc",
    deployBlock: 681435,
    indexerHash: "168acc0be5dbe8adce288c65c41facc3d9bced64cda128d9b30300b59c26d9bf",
    deployIdentifiers: [
      "00c26b671a5088b247abedce86487e63194e9452aa7b4d87d6d63c162e1a97e4cf",
      "00e728132b2eb0da5beae731bcfc34bee719c4362d3ba28fd738edcddb190a5c88",
    ],
    handoffBlock: 681443,
    handoffHash: "81b389205af2b8876ec58c2e4300b9b50a5a99fd00c187c74e277e290cf8427f",
    handoffIdentifiers: [
      "00fa7c384ac9747fc74df2f5670b4eabae29171636a3f76b2e21732af185978998",
      "00185b2c19e46e232e4a8ad6a6f76a5571dee7ca85d03454c0fbb87621f38b8692",
    ],
    committee: { length: 3, threshold: 2, counter: 1 },
    run: "51595935740",
    note: "Schnorr 2-of-3 is indexed. Deploy tx 00e72813… and handoff tx 00185b2c… were written by the runner. The run was cancelled before any envelope prove. Private state died with the runner. No creating call.",
  },
  {
    address: "8f87867a937310b809be23badfc1160e690c27649684d37fc48da64eb317fcf8",
    deployBlock: 682034,
    indexerHash: "24bb7454ea5ee4ac9c10f3cb7e504c0c0ae3ad61a7febbc14d086fab4fcdcbee",
    deployIdentifiers: [
      "00fc5ae31cffda503048514fa2f3690c4ed4ec53016c8ca7973e926e4d7a9c8625",
      "003dc4b8e0dc5440d870f5a7be43395ae42e6072010fb6dcad6049c4f052572239",
    ],
    handoffBlock: 682044,
    handoffHash: "97a7bd0b4f196f248fc411d555d7c7e2d41c9c8a7fb6c6b67cc17593c36f6fba",
    handoffIdentifiers: [
      "000c129e658b2a8ee62d0e56b4b22a5c3d0a34e1884fc27e745db63898352710e1",
      "00e9c28119ff4d2b8b9f6f06486909b2636091ff0641b2d4ef23aa804553879126",
    ],
    committee: { length: 3, threshold: 2, counter: 1 },
    run: "51605897464",
    note: "Schnorr 2-of-3 is indexed. The deploy step did not return for an hour after the handoff, so the run was cancelled. Private state died with the runner. No creating call. On the two runner-written deploys, the wallet id was the second indexer identifier.",
  },
];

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
const fee = await openWallet(loadSeed(), config, "hybrid-9 fee");
const bal = await balances(fee);
log(`fee ${bal.unshieldedAddress} NIGHT ${bal.night} Dust ${bal.dust}`);
if (bal.night === 0n) throw new Error("fee wallet has no NIGHT. Nothing was deployed.");
if (bal.dust === 0n) {
  log("registering NIGHT for Dust");
  await registerForDust(fee).catch((error) => log(`dust register ${String(error?.message || error).slice(0, 140)}`));
  if (!(await dustReady(fee, 25 * 60_000))) throw new Error("Dust was not generated. Nothing was deployed.");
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
  seen = await authoritySoon(address);
  if (seen) break;
  await sleep(10_000);
}
if (!seen) throw new Error(`submitted ${deployTx} but the indexer has not shown the contract`);
log(`indexed committee length ${seen.committee?.length} threshold ${seen.threshold} counter ${seen.counter}`);
writePublic({
  profile: "hybrid-9",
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
writePublic(evidence);
log(`hybrid-9 deployed ${address}`);
log(`committee length ${seen.committee.length} threshold ${seen.threshold}. No issue was sent.`);
process.exit(0);
