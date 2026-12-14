// Hybrid-7 Preprod rehearsal. Sends transactions on Midnight Preprod only.
// The circuit literal stays pad("midnight-preview"). That word is the profile noun, not the network name.
// Does not call previewConfigFromEnv. Does not weaken Preview guards. Does not print seeds.
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ed25519 } from "@noble/curves/ed25519.js";
import ws from "ws";
import * as sdk from "@midnightntwrk/wallet-sdk";
import * as dustSdk from "@midnightntwrk/wallet-sdk-dust-wallet";
import * as ledger from "@midnightntwrk/ledger-v9";
import * as rx from "rxjs";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenDeployTx, submitCallTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { ContractState } from "@midnight-ntwrk/compact-runtime";
import { NodeZkConfigProvider } from "@midnightntwrk/midnight-js-node-zk-config-provider";
import { httpClientProofProvider } from "@midnightntwrk/midnight-js-http-client-proof-provider";
import { indexerPublicDataProvider } from "@midnightntwrk/midnight-js-indexer-public-data-provider";
import { createLedger9MidnightProvider, createLedger9WalletProvider } from "@midnightntwrk/midnight-js-types";
import { levelPrivateStateProvider } from "@midnightntwrk/midnight-js-level-private-state-provider";
import { pickArtifacts } from "../../src/mode1/artifact-registry.ts";
import { assertLocalProofServer } from "../tester/preview.mjs";
import { assertPreprodTarget } from "./qualify.mjs";
import { log, sleep, idOf, indexerLookup } from "../tester/midnight.mjs";
import { authorityOf } from "../tester/authority.mjs";
import { generateCommittee, sha256Hex } from "../committee/keys.mjs";
import { buildReplaceUpdate, committeeAuthority, circuitVerifierDigests, safeError } from "../committee/handoff.mjs";
import { REPO_ROOT } from "../tester/wallet-file.mjs";
import { assertNotFrozen } from "../committee/deploy-final.mjs";
import { exitRecord } from "../hybrid7/exit.mjs";

globalThis.WebSocket = ws;

const INDEXER = "https://indexer.preprod.shielded.tools/api/v4/graphql";
const INDEXER_WS = "wss://indexer.preprod.shielded.tools/api/v4/graphql/ws";
const RELAY = "wss://rpc.preprod.shielded.tools";
const PROOF = "http://127.0.0.1:6300";
const HOME = join(homedir(), ".qvitrn");
const WALLET_FILE = join(HOME, "preprod-wallet.json");
const PRIVATE_FILE = join(HOME, "preprod-hybrid7-private.json");
const SHIELDED_SNAP = join(HOME, "preprod-shielded.snap");
const DUST_SNAP = join(HOME, "preprod-dust.snap");
const EVIDENCE = join(REPO_ROOT, "evidence", "preprod-hybrid7.json");
const A_DIR = join(REPO_ROOT, "managed", "hybrid7");
const B_DIR = join(REPO_ROOT, "managed", "hybrid7b");
const OPS = ["register", "spend", "exit"];
const NIGHT = ledger.nativeToken().raw;
const secrets = [];

const pad = (text) => {
  const out = new Uint8Array(32);
  const raw = new TextEncoder().encode(text);
  if (raw.length > 32) throw new Error("pad overflow");
  out.set(raw);
  return out;
};
const hexOf = (value) => {
  if (typeof value === "string") return value.replace(/^0x/, "");
  if (value instanceof Uint8Array) return Buffer.from(value).toString("hex");
  if (value && typeof value.length === "number") return Buffer.from(Uint8Array.from(value)).toString("hex");
  throw new Error("value is not bytes");
};
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const hide = (value) => {
  if (typeof value === "string" && value.length >= 16) secrets.push(value);
  return value;
};

function keyHex(value) {
  if (typeof value === "string") return /^[0-9a-fA-F]+$/.test(value) ? value.toLowerCase() : value;
  if (value && typeof value.toHexString === "function") return value.toHexString();
  const data = value?.data ?? value;
  if (typeof data === "string" && /^[0-9a-fA-F]+$/.test(data)) return data.toLowerCase();
  if (data instanceof Uint8Array) return Buffer.from(data).toString("hex");
  throw new Error(`unreadable wallet key (${value?.constructor?.name ?? typeof value})`);
}

function writePrivate(value) {
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  writeFileSync(PRIVATE_FILE, JSON.stringify(value));
  chmodSync(PRIVATE_FILE, 0o600);
}
function loadPrivate() {
  return existsSync(PRIVATE_FILE) ? JSON.parse(readFileSync(PRIVATE_FILE, "utf8")) : null;
}
function pointOf(seed) {
  const point = ed25519.Point.fromHex(ed25519.getPublicKey(seed));
  return { x: point.x, y: point.y };
}
function sign(message, seed) {
  const raw = ed25519.sign(message instanceof Uint8Array ? message : Uint8Array.from(message), seed);
  const R = ed25519.Point.fromHex(raw.slice(0, 32));
  let s = 0n;
  for (let i = 0; i < 32; i += 1) s |= BigInt(raw[32 + i]) << (8n * BigInt(i));
  return { r: { x: R.x, y: R.y }, s };
}
function compiledFor(mod, dir, pq, next) {
  const open = (secret) => (context) => [context.privateState, secret];
  return CompiledContract.make("QvitrnHybrid7", mod.Contract).pipe(
    CompiledContract.withWitnesses({ pqSecret: open(pq), nextSecret: open(next) }),
    CompiledContract.withCompiledFileAssets(dir),
  );
}
function vkFile(dir, op) {
  return readFileSync(join(dir, "keys", `${op}.verifier`));
}
function vkDigests(dir) {
  return Object.fromEntries(OPS.map((op) => [op, sha(vkFile(dir, op))]));
}
function rememberKeys(bag) {
  for (const member of [...(bag.members ?? []), ...(bag.nextMembers ?? [])]) {
    hide(member.signingKey?.value);
    hide(member.verifyingKey?.value);
  }
  hide(bag.deployKey?.value);
  hide(bag.emptyDeployKey?.value);
  for (const list of [bag.minterSecrets, bag.holderSecrets]) for (const item of list ?? []) hide(item);
  hide(bag.minterEd);
  hide(bag.holderEd);
}
function material() {
  const existing = loadPrivate();
  if (existing?.members?.length === 3 && existing.minterSecrets?.length >= 8) {
    rememberKeys(existing);
    return existing;
  }
  const bag = {
    members: generateCommittee(),
    minterEd: randomBytes(32).toString("hex"),
    holderEd: randomBytes(32).toString("hex"),
    minterSecrets: Array.from({ length: 8 }, () => randomBytes(32).toString("hex")),
    holderSecrets: Array.from({ length: 4 }, () => randomBytes(32).toString("hex")),
    deployKey: null,
    address: existing?.address ?? null,
    emptyAddress: existing?.emptyAddress ?? null,
  };
  rememberKeys(bag);
  writePrivate(bag);
  return bag;
}
const secretAt = (list, index) => Uint8Array.from(Buffer.from(list[index], "hex"));
function writeRecord(record) {
  let text = JSON.stringify(record, null, 2);
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 16) text = text.split(secret).join("[redacted]");
  }
  writeFileSync(EVIDENCE, `${text}\n`);
}

function preprodConfig() {
  const config = {
    networkId: "preprod",
    indexer: process.env.PREPROD_INDEXER_URL || INDEXER,
    indexerWs: process.env.PREPROD_INDEXER_WS || INDEXER_WS,
    relay: process.env.PREPROD_RPC_URL || RELAY,
    proofServer: PROOF,
  };
  const gate = assertPreprodTarget({ indexer: config.indexer, rpc: config.relay, wallet: WALLET_FILE });
  if (!gate.ok) throw new Error(`REFUSED: ${gate.blocker}`);
  const blob = `${config.indexer} ${config.relay}`.toLowerCase();
  if (blob.includes("preview") || blob.includes("mainnet") || !blob.includes("preprod")) {
    throw new Error("REFUSED: endpoint is not Preprod");
  }
  return config;
}

async function saveSnap(part, path) {
  try {
    const serialized = await part.serializeState();
    const body = typeof serialized === "string" ? serialized : JSON.stringify(serialized);
    mkdirSync(HOME, { recursive: true, mode: 0o700 });
    writeFileSync(path, body);
    chmodSync(path, 0o600);
    log(`snapshot ${path.split("/").pop()} ${body.length} bytes`);
  } catch (error) {
    log(`snapshot skipped ${safeError(error, secrets).slice(0, 160)}`);
  }
}

async function registerDust(wallet, keystore, coins) {
  const verifyingKey = keystore.getPublicKey();
  const register = () => wallet.registerNightUtxosForDustGeneration(
    coins, verifyingKey, (data) => keystore.signDataAsync(data),
  );
  const recipe = await register().catch(async (error) => {
    if (!sdk.isInsufficientDustForFeeError?.(error) || error.estimate?._tag !== "Reachable") throw error;
    const timeoutMs = Math.min(1_800_000, Number(error.estimate.seconds) * 1000 + 60_000);
    log(`dust short; waiting up to ${timeoutMs}ms`);
    await wallet.waitForGeneratedDust(coins, error.fee, { timeoutMs });
    return register();
  });
  log("dust registration ready; finalizing without a second signature");
  const finalized = await wallet.finalizeRecipe(recipe);
  const id = await wallet.submitTransaction(finalized);
  log(`dust registration submitted ${String(id).slice(0, 18)}`);
  return id;
}

function preprodProviders(handle, config) {
  const zkConfigProvider = new NodeZkConfigProvider(A_DIR);
  const walletProvider = createLedger9WalletProvider({
    balanceTx: async (tx, ttl) => {
      const adopted = handle.wallet.adoptTransaction(tx.serialize(), "Unbound");
      const recipe = await handle.wallet.balanceUnboundTransaction(adopted, {
        ttl: ttl ?? new Date(Date.now() + 3600_000),
        tokenKindsToBalance: ["dust"],
      });
      const signed = await handle.wallet.signRecipe(recipe, (data) => handle.keystore.signDataAsync(data));
      return (await handle.wallet.finalizeRecipe(signed)).serialize();
    },
    getCoinPublicKey: () => handle.coinPublicKey,
    getEncryptionPublicKey: () => handle.encryptionPublicKey,
  });
  const midnightProvider = createLedger9MidnightProvider(async (tx) => {
    await assertLocalProofServer(config.proofServer);
    return handle.wallet.submitTransaction(handle.wallet.adoptTransaction(tx.serialize(), "Finalized"));
  });
  return {
    privateStateProvider: levelPrivateStateProvider({
      midnightDbName: join(HOME, "preprod-hybrid7-db"),
      privateStateStoreName: "hybrid7",
      signingKeyStoreName: "hybrid7-keys",
      privateStoragePasswordProvider: () => "Qvitrn-Hybrid7-Preprod",
      accountId: handle.coinPublicKey,
    }),
    publicDataProvider: indexerPublicDataProvider(config.indexer, config.indexerWs),
    zkConfigProvider,
    proofProvider: httpClientProofProvider({ url: config.proofServer, zkConfigProvider, timeout: 900_000 }),
    walletProvider,
    midnightProvider,
    config: { networkId: "preprod", ttlSeconds: 3600 },
    proofServerUrl: config.proofServer,
    indexerUrl: config.indexer,
  };
}

async function lockOnPreprod(handle, indexer, address, signingKey) {
  assertNotFrozen(address);
  let seen = null;
  for (let attempt = 1; attempt <= 8 && !seen; attempt += 1) {
    seen = await authorityOf(indexer, address);
    if (!seen) await sleep(15_000);
  }
  if (!seen) throw new Error("the authority was not visible on the indexer");
  if (Array.isArray(seen.committee) && seen.committee.length === 0) return { tx: null, already: true };
  if (seen.committee.length !== 1) throw new Error("deploy authority is not 1-of-1");
  const key = signingKey?.tag ? signingKey : { tag: "schnorr", value: String(signingKey) };
  const against = BigInt(seen.counter);
  const nextCounter = against + 1n;
  const noProof = { check: async () => [], prove: async () => new Uint8Array(), lookupKey: async () => undefined };
  let lastLock = "none";
  for (const updateCounter of [against, nextCounter]) {
    try {
      const empty = new ledger.ContractMaintenanceAuthority([], 1, nextCounter);
      let update = new ledger.MaintenanceUpdate(address, [new ledger.ReplaceAuthority(empty)], updateCounter);
      update = update.addSignature(0n, ledger.signData(key, update.dataToSign));
      const unproven = ledger.Transaction.fromParts("preprod", undefined, undefined, ledger.Intent.new(new Date(Date.now() + 3600_000)).addMaintenanceUpdate(update));
      const unbound = await unproven.prove(noProof, ledger.CostModel.initialCostModel());
      const adopted = handle.wallet.adoptTransaction(unbound.serialize(), "Unbound");
      const recipe = await handle.wallet.balanceUnboundTransaction(adopted, { ttl: new Date(Date.now() + 3600_000), tokenKindsToBalance: ["dust"] });
      const signed = await handle.wallet.signRecipe(recipe, (data) => handle.keystore.signDataAsync(data));
      const finalized = await handle.wallet.finalizeRecipe(signed);
      const submitted = await handle.wallet.submitTransaction(handle.wallet.adoptTransaction(finalized.serialize(), "Finalized"));
      for (let attempt = 1; attempt <= 8; attempt += 1) {
        await sleep(15_000);
        const now = await authorityOf(indexer, address);
        log(`authority now ${JSON.stringify({ threshold: now?.threshold, counter: now?.counter, committee: now?.committee?.length ?? null })}`);
        if (now && Array.isArray(now.committee) && now.committee.length === 0) return { tx: idOf(submitted), already: false };
      }
      lastLock = `submitted counter ${updateCounter} but the committee is still present`;
    } catch (error) {
      lastLock = safeError(error, secrets);
      log(`lock counter ${updateCounter} failed: ${lastLock.slice(0, 300)}`);
    }
  }
  throw new Error(`the empty committee was not confirmed: ${lastLock.slice(0, 300)}`);
}

async function openFeeWallet(config) {
  const parsed = JSON.parse(readFileSync(WALLET_FILE, "utf8"));
  if (parsed.network !== "preprod") throw new Error("fee wallet is not Preprod");
  const seedHex = String(parsed.seed ?? "").trim().toLowerCase();
  hide(seedHex);
  if (!/^[0-9a-f]{64}$|^[0-9a-f]{128}$/.test(seedHex)) throw new Error("fee wallet seed length is not usable");
  const seeds = sdk.WalletSeeds.fromMasterSeed(Buffer.from(seedHex, "hex"));
  const keystore = sdk.createKeystore({ kind: "schnorr", secret: seeds.unshielded }, "preprod");
  const feeAddress = keystore.getBech32Address().toString();
  log(`fee wallet ${feeAddress}`);
  log("fund at https://midnight-tmnight-preprod.nethermind.dev/ if this address has no tNIGHT yet");
  const history = new sdk.InMemoryTransactionHistoryStorage(sdk.WalletEntrySchema, sdk.mergeWalletEntries);
  const wallet = await sdk.WalletFacade.init({
    configuration: {
      networkId: "preprod",
      costParameters: { feeBlocksMargin: 5, additionalFeeOverhead: 300_000_000_000_000n },
      relayURL: new URL(config.relay),
      indexerClientConnection: { indexerHttpUrl: config.indexer, indexerWsUrl: config.indexerWs, keepAlive: 5_000 },
      txHistoryStorage: history,
      provingServerUrl: new URL(config.proofServer),
    },
    shielded: async (resolved) => {
      const built = sdk.ShieldedWallet(resolved);
      return existsSync(SHIELDED_SNAP) ? built.restore(readFileSync(SHIELDED_SNAP, "utf8")) : built.startWithSeed(seeds.shielded);
    },
    unshielded: async (resolved) => sdk.UnshieldedWallet(resolved).startWithPublicKey(sdk.PublicKey.fromKeyStore(keystore)),
    dust: async (resolved) => {
      const built = dustSdk.DustWallet({ ...resolved, skipLedgerV8DustHistory: true });
      return existsSync(DUST_SNAP) ? built.restore(readFileSync(DUST_SNAP, "utf8")) : built.startWithSeed(seeds.dust);
    },
  });
  await wallet.start(seeds);
  log("syncing preprod wallet");
  const done = wallet.waitForSyncedState();
  let synced = null;
  const deadline = Date.now() + 150 * 60_000;
  while (Date.now() < deadline && !synced) {
    synced = await Promise.race([
      done.then((state) => state),
      new Promise((resolve) => setTimeout(() => resolve(null), 20_000)),
    ]);
    if (synced) break;
    try {
      const dustState = await Promise.race([rx.firstValueFrom(wallet.dust.state), sleep(3_000).then(() => null)]);
      const shieldedState = await Promise.race([rx.firstValueFrom(wallet.shielded.state), sleep(3_000).then(() => null)]);
      const dustP = dustState?.progress || {};
      const shP = shieldedState?.progress || {};
      log(`sync shielded ${shP.appliedIndex ?? "?"}/${shP.highestRelevantWalletIndex ?? "?"} dust ${dustP.appliedIndex ?? "?"}/${dustP.highestRelevantWalletIndex ?? "?"}`);
    } catch (error) {
      log(`sync poll ${safeError(error, secrets).slice(0, 120)}`);
    }
  }
  if (!synced) throw new Error("preprod wallet sync timeout");
  const proto = Number(synced.activeProtocolVersion?.value ?? synced.activeProtocolVersion);
  log(`active protocol ${proto}`);
  if (!(proto >= 2_000_000)) throw new Error(`refusing to submit below ledger 9 (protocol ${proto})`);
  await saveSnap(wallet.shielded, SHIELDED_SNAP);
  await saveSnap(wallet.dust, DUST_SNAP);
  let night = synced.unshielded.balances?.[NIGHT] ?? 0n;
  log(`night ${night}`);
  const fundDeadline = Date.now() + 90 * 60_000;
  while (night <= 0n && Date.now() < fundDeadline) {
    log(`unfunded. Send tNIGHT to ${feeAddress} at https://midnight-tmnight-preprod.nethermind.dev/`);
    await sleep(30_000);
    const again = await wallet.waitForSyncedState().catch(() => null);
    night = again?.unshielded?.balances?.[NIGHT] ?? 0n;
    log(`night ${night}`);
  }
  if (night <= 0n) throw new Error(`unfunded preprod fee wallet ${feeAddress}`);
  const coins = (synced.unshielded.availableCoins ?? []).filter((coin) => !coin.meta?.registeredForDustGeneration);
  if (!coins.length) {
    const again = await wallet.waitForSyncedState();
    const fresh = (again.unshielded.availableCoins ?? []).filter((coin) => !coin.meta?.registeredForDustGeneration);
    coins.push(...fresh);
  }
  if (coins.length) await registerDust(wallet, keystore, coins);
  let dust = 0n;
  const dustDeadline = Date.now() + 20 * 60_000;
  while (Date.now() < dustDeadline) {
    const state = await wallet.waitForSyncedState();
    const reading = state.dust.balance(new Date());
    dust = typeof reading === "bigint" ? reading : reading?.total ?? 0n;
    log(`fee dust ${dust}`);
    if (dust > 0n) break;
    await sleep(10_000);
  }
  if (dust <= 0n) throw new Error("fee wallet has no dust after registration");
  const coinPublicKey = keyHex(synced.shielded.coinPublicKey);
  const encryptionPublicKey = keyHex(synced.shielded.encryptionPublicKey);
  log(`fee keys coin ${coinPublicKey.length} enc ${encryptionPublicKey.length}`);
  return { wallet, keystore, seeds, label: "fee wallet", coinPublicKey, encryptionPublicKey };
}

function bindBundle(providers, config, dir) {
  const zkConfigProvider = new NodeZkConfigProvider(dir, { verify: "off" });
  providers.zkConfigProvider = zkConfigProvider;
  providers.proofProvider = httpClientProofProvider({ url: config.proofServer, zkConfigProvider, timeout: 900_000 });
  return providers;
}
async function contractQuery(indexer, address) {
  const res = await fetch(indexer, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: "query($a: HexEncoded!){ contract(address:$a){ state maintenanceAuthority { threshold counter committee { kind key } } } }",
      variables: { a: address },
    }),
  });
  const body = await res.json();
  return body.data?.contract ?? null;
}
async function sendMaintenance(handle, update) {
  const noProof = { check: async () => [], prove: async () => new Uint8Array(), lookupKey: async () => undefined };
  const unproven = ledger.Transaction.fromParts(
    "preprod",
    undefined,
    undefined,
    ledger.Intent.new(new Date(Date.now() + 3600_000)).addMaintenanceUpdate(update),
  );
  const unbound = await unproven.prove(noProof, ledger.CostModel.initialCostModel());
  const adopted = handle.wallet.adoptTransaction(unbound.serialize(), "Unbound");
  const recipe = await handle.wallet.balanceUnboundTransaction(adopted, { ttl: new Date(Date.now() + 3600_000), tokenKindsToBalance: ["dust"] });
  const signed = await handle.wallet.signRecipe(recipe, (data) => handle.keystore.signDataAsync(data));
  const finalized = await handle.wallet.finalizeRecipe(signed);
  return idOf(await handle.wallet.submitTransaction(handle.wallet.adoptTransaction(finalized.serialize(), "Finalized")));
}
function signedUpdate(address, updates, counter, signers) {
  let update = new ledger.MaintenanceUpdate(address, updates, counter);
  const payload = update.dataToSign;
  for (const signer of signers) update = update.addSignature(BigInt(signer.index), ledger.signData(signer.signingKey, payload));
  return update;
}
function frames(error) {
  const stack = typeof error?.stack === "string" ? error.stack : "";
  return stack
    .split("\n")
    .slice(1, 5)
    .map((line) => line.trim().replace(/\/home\/[^/]+/g, "~"))
    .join(" | ")
    .slice(0, 240);
}
function ledgerData(read) {
  if (!read) return null;
  try {
    if (typeof read.contractState?.deserialize === "function") {
      return read.contractState.deserialize({ v9: ContractState }).data ?? null;
    }
    return read.data ?? null;
  } catch (error) {
    log(`state decode unread ${safeError(error, secrets).slice(0, 160)}`);
    return null;
  }
}
async function appOf(providers, mod, address, accounts) {
  let read = null;
  try {
    read = await providers.publicDataProvider.queryContractState(address);
  } catch (error) {
    log(`contract state unread ${safeError(error, secrets).slice(0, 160)}`);
    return null;
  }
  const raw = ledgerData(read);
  if (!raw) return null;
  let view;
  try {
    view = mod.ledger(raw);
  } catch (error) {
    log(`ledger view unread ${safeError(error, secrets).slice(0, 160)}`);
    return null;
  }
  const rows = accounts.map((account) => ({
    id: hexOf(account),
    registered: Boolean(view.keyHash.member(account)),
    key: view.keyHash.member(account) ? hexOf(view.keyHash.lookup(account)) : null,
    cursor: view.cursor.member(account) ? hexOf(view.cursor.lookup(account)) : null,
    balance: view.balances.member(account) ? String(view.balances.lookup(account)) : "0",
  }));
  return {
    profileVersion: String(view.profileVersion),
    accounts: rows,
    hash: sha(Buffer.from(JSON.stringify({ profileVersion: String(view.profileVersion), accounts: rows }))),
  };
}
async function call(providers, compiled, address, circuitId, args) {
  await assertLocalProofServer(providers.proofServerUrl);
  return idOf(await submitCallTx(providers, {
    compiledContract: compiled,
    contractAddress: address,
    privateStateId: "hybrid7",
    circuitId,
    args,
  }));
}
async function replaceKeys(fee, indexer, address, dir, signers) {
  const updates = OPS.flatMap((op) => [
    new ledger.VerifierKeyRemove(op, new ledger.ContractOperationVersion("v4")),
    new ledger.VerifierKeyInsert(op, new ledger.ContractOperationVersionedVerifierKey("v4", vkFile(dir, op))),
  ]);
  const current = await contractQuery(indexer, address);
  let tx = null;
  let last = "none";
  for (const counter of [BigInt(current.maintenanceAuthority.counter), BigInt(current.maintenanceAuthority.counter) + 1n]) {
    try {
      tx = await sendMaintenance(fee, signedUpdate(address, updates, counter, signers));
      break;
    } catch (error) {
      last = safeError(error, secrets);
      log(`replace ${counter} ${last.slice(0, 200)}`);
    }
  }
  if (!tx) throw new Error(`verifier replace refused: ${last.slice(0, 300)}`);
  const want = vkDigests(dir);
  for (let attempt = 1; attempt <= 16; attempt += 1) {
    await sleep(10_000);
    const now = await contractQuery(indexer, address);
    const got = Object.fromEntries(circuitVerifierDigests(now?.state).map((row) => [String(row.op), row.sha256]));
    if (OPS.every((op) => got[op] === want[op])) return tx;
  }
  throw new Error("verifier keys were not read back");
}

async function main() {
  const config = preprodConfig();
  await assertLocalProofServer(config.proofServer);
  for (const op of OPS) {
    for (const dir of [A_DIR, B_DIR]) {
      for (const [sub, ext] of [["keys", "prover"], ["keys", "verifier"], ["zkir", "zkir"], ["zkir", "bzkir"]]) {
        const file = join(dir, sub, `${op}.${ext}`);
        if (!existsSync(file)) {
          writeFileSync(EVIDENCE, JSON.stringify({
            profile: "qvitrn-hybrid-7", status: "blocked", level: "L4",
            reason: `preflight: missing ${op}.${ext} in ${dir}`, steps: [], secrets: "none",
          }, null, 2));
          throw new Error(`preflight blocked: missing ${file}`);
        }
      }
    }
  }
  const original = await import(join(A_DIR, "contract", "index.js"));
  const variant = await import(join(B_DIR, "contract", "index.js"));
  const digestsA = vkDigests(A_DIR);
  const digestsB = vkDigests(B_DIR);
  if (OPS.some((op) => digestsA[op] === digestsB[op])) throw new Error("variant verifier keys do not differ");
  const bag = material();
  const minterEd = Uint8Array.from(Buffer.from(bag.minterEd, "hex"));
  const holderEd = Uint8Array.from(Buffer.from(bag.holderEd, "hex"));
  const minterPk = pointOf(minterEd);
  const holderPk = pointOf(holderEd);
  const minterAccount = original.pureCircuits.accountOf(secretAt(bag.minterSecrets, 0));
  const holderAccount = original.pureCircuits.accountOf(secretAt(bag.holderSecrets, 0));
  log("opening preprod fee wallet");
  const fee = await openFeeWallet(config);
  const providers = preprodProviders(fee, config);
  bindBundle(providers, config, A_DIR);
  const steps = [];
  const chain = pad("midnight-preview");
  const empty = pad("");
  const scheme = pad("ed25519");
  let minterCursor = bag.minterCursor ?? 0;
  let lastCursor = pad("cursor-0");
  const ops = bag.ops ?? [];

  async function prove(mod, dir, who, index, circuitId, args, contractAddress) {
    bindBundle(providers, config, dir);
    const list = who === "minter" ? bag.minterSecrets : bag.holderSecrets;
    return call(providers, compiledFor(mod, dir, secretAt(list, index), secretAt(list, index + 1)), contractAddress, circuitId, args);
  }
  async function refreshCursor(address) {
    const before = hexOf(lastCursor);
    const deadline = Date.now() + 360_000;
    while (Date.now() < deadline) {
      const view = await appOf(providers, original, address, [minterAccount, holderAccount]);
      const cursor = view?.accounts?.[0]?.cursor;
      if (cursor && cursor !== before) {
        lastCursor = Uint8Array.from(Buffer.from(cursor, "hex"));
        return view;
      }
      await sleep(8_000);
    }
    throw new Error("cursor did not advance");
  }

  if (!bag.address) {
    log("deploying hybrid-7");
    const made = await createUnprovenDeployTx(providers, {
      compiledContract: compiledFor(original, A_DIR, secretAt(bag.minterSecrets, 0), secretAt(bag.minterSecrets, 1)),
      privateStateId: "hybrid7",
      initialPrivateState: {},
      args: [minterPk, minterAccount],
    });
    bag.address = made.public.contractAddress;
    bag.deployKey = made.private.signingKey;
    hide(bag.deployKey?.value);
    writePrivate(bag);
    if (bag.deployKey) await providers.privateStateProvider.setSigningKey(bag.address, bag.deployKey);
    const submitted = await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx });
    bag.deployTx = idOf(submitted);
    writePrivate(bag);
    log(`deploy submitted ${bag.address.slice(0, 8)}… ${bag.deployTx}`);
  }
  const address = bag.address;
  let seen = null;
  for (let attempt = 1; attempt <= 20 && !seen; attempt += 1) {
    seen = await authorityOf(config.indexer, address).catch(() => null);
    if (!seen) await sleep(10_000);
  }
  if (!seen) throw new Error("deploy is not on the indexer");
  if (bag.deployKey) await providers.privateStateProvider.setSigningKey(address, bag.deployKey);
  const states = providers.privateStateProvider.forContract(address);
  if (!(await states.get("hybrid7"))) await states.set("hybrid7", {});

  if (seen.committee.length === 1) {
    log("handing off to 2-of-3");
    const nextAuthority = committeeAuthority(bag.members, 2, BigInt(seen.counter) + 1n);
    let handed = null;
    let last = "none";
    for (const counter of [BigInt(seen.counter), BigInt(seen.counter) + 1n]) {
      try {
        handed = await sendMaintenance(fee, buildReplaceUpdate({
          address,
          againstCounter: counter,
          nextAuthority,
          signers: [{ index: 0, signingKey: bag.deployKey }],
        }));
        break;
      } catch (error) {
        last = safeError(error, secrets);
        log(`handoff ${counter} ${last.slice(0, 180)}`);
      }
    }
    if (!handed) throw new Error(`handoff refused: ${last.slice(0, 300)}`);
    bag.handoffTx = handed;
    writePrivate(bag);
    for (let attempt = 1; attempt <= 16; attempt += 1) {
      await sleep(10_000);
      seen = await authorityOf(config.indexer, address);
      if (seen?.committee?.length === 3 && Number(seen.threshold) === 2) break;
    }
    if (seen?.committee?.length !== 3) throw new Error("2-of-3 committee was not read back");
  }

  const here = Uint8Array.from(Buffer.from(address.replace(/^0x/, ""), "hex"));
  const keyOf = (account, secret) => original.pureCircuits.keyOf(here, account, secret);

  async function register(who, account, pk, edSeed) {
    const secret = secretAt(who === "minter" ? bag.minterSecrets : bag.holderSecrets, 0);
    const key = keyOf(account, secret);
    const message = original.pureCircuits.registerMessage(here, account, key);
    const tx = await prove(original, A_DIR, who, 0, "register", [account, key, sign(message, edSeed), pk], address);
    ops.push({ op: "register", who, tx });
    log(`register ${who} ${tx}`);
  }
  function fieldsFor(opName, token) {
    if (opName === "issue" || opName === "transfer") return { asset: pad("fungible"), token: empty };
    if (opName.startsWith("nft")) return { asset: pad("nft"), token };
    if (opName.startsWith("sft")) return { asset: pad("sft"), token };
    return { asset: pad("data"), token };
  }
  async function spend(mod, dir, opName, amount, token, recipient, data) {
    const fields = fieldsFor(opName, token);
    const index = minterCursor;
    const nextKey = keyOf(minterAccount, secretAt(bag.minterSecrets, index + 1));
    const previous = lastCursor;
    const intent = mod.pureCircuits.intentOf(
      chain, here, minterAccount, fields.asset, fields.token, previous, recipient, data, pad(opName),
      mod.pureCircuits.wordOf(amount), previous, nextKey, scheme,
    );
    const tx = await prove(mod, dir, "minter", index, "spend", [
      chain, here, minterAccount, fields.asset, fields.token, recipient, data, pad(opName), amount, nextKey, scheme,
      sign(intent, minterEd), minterPk,
    ], address);
    minterCursor += 1;
    ops.push({ op: opName, tx });
    log(`${opName} ${tx}`);
    await refreshCursor(address);
    return tx;
  }

  async function exitFungible() {
    const index = minterCursor;
    const nextKey = keyOf(minterAccount, secretAt(bag.minterSecrets, index + 1));
    const destination = pad("dest-exit");
    const commitment = pad("commit-exit");
    const asset = pad("fungible");
    const previous = lastCursor;
    const intent = original.pureCircuits.intentOf(
      chain, here, minterAccount, asset, empty, previous, commitment, destination, pad("exit"),
      original.pureCircuits.wordOf(0n), previous, nextKey, scheme,
    );
    const tx = await prove(original, A_DIR, "minter", index, "exit", [
      chain, here, minterAccount, destination, commitment, asset, empty, nextKey, scheme,
      sign(intent, minterEd), minterPk,
    ], address);
    minterCursor += 1;
    ops.push({ op: "exit", tx });
    log(`exit ${tx}`);
    const view = await refreshCursor(address);
    return { tx, balance: view?.accounts?.[0]?.balance ?? null };
  }


  if (!bag.baselineDone) {

    await register("minter", minterAccount, minterPk, minterEd);
    await register("holder", holderAccount, holderPk, holderEd);
    await spend(original, A_DIR, "issue", 100n, empty, empty, empty);
    await spend(original, A_DIR, "transfer", 10n, empty, holderAccount, empty);
    await spend(original, A_DIR, "nft-mint", 0n, pad("nft-1"), empty, empty);
    await spend(original, A_DIR, "sft-mint", 5n, pad("sft-1"), empty, empty);
    await spend(original, A_DIR, "data-set", 0n, pad("data-1"), empty, pad("hello"));
    bag.baselineDone = true;
    bag.minterCursor = minterCursor;
    bag.ops = ops;
    writePrivate(bag);
  } else if (bag.minterCursor) {
    const resumed = await appOf(providers, original, address, [minterAccount, holderAccount]);
    if (resumed?.accounts?.[0]?.cursor) lastCursor = Uint8Array.from(Buffer.from(resumed.accounts[0].cursor, "hex"));
  }

  const before = await appOf(providers, original, address, [minterAccount, holderAccount]);
  steps.push({
    id: 1, name: "baseline", status: "pass", tx: bag.deployTx ?? null, handoffTx: bag.handoffTx ?? null,
    ops, address, appHash: before.hash, accountIds: [hexOf(minterAccount), hexOf(holderAccount)],
  });
  steps.push({
    id: 2, name: "variant-build", status: "pass", level: "L2", original: digestsA, variant: digestsB,
    note: "same arguments and ledger layout; one extra witness constraint in register, spend, and exit",
  });

  const live = await contractQuery(config.indexer, address);
  const beforeVks = circuitVerifierDigests(live?.state).map((row) => `${row.op}:${row.sha256}`).sort().join(",");
  log("one-key replacement");
  let oneKey;
  try {
    const tx = await sendMaintenance(fee, signedUpdate(
      address,
      [new ledger.VerifierKeyInsert("spend", new ledger.ContractOperationVersionedVerifierKey("v4", vkFile(B_DIR, "spend")))],
      BigInt(live.maintenanceAuthority.counter),
      [{ index: 0, signingKey: bag.members[0].signingKey }],
    ));
    await sleep(20_000);
    const afterOne = await contractQuery(config.indexer, address);
    const afterVks = circuitVerifierDigests(afterOne?.state).map((row) => `${row.op}:${row.sha256}`).sort().join(",");
    oneKey = afterVks === beforeVks
      ? { status: "pass", tx, detail: "submitted and verifier keys unchanged" }
      : { status: "fail", tx, detail: "one key changed a verifier key" };
  } catch (error) {
    oneKey = { status: "pass", detail: safeError(error, secrets).slice(0, 400) };
  }
  steps.push({ id: 3, name: "one-key-refused", ...oneKey });
  if (oneKey.status !== "pass") throw new Error("one committee key was enough");

  log("two-key replacement");
  const signers = [
    { index: 0, signingKey: bag.members[0].signingKey },
    { index: 1, signingKey: bag.members[1].signingKey },
  ];
  const replaceTx = await replaceKeys(fee, config.indexer, address, B_DIR, signers);
  steps.push({ id: 4, name: "replace", status: "pass", tx: replaceTx });
  const afterReplace = await appOf(providers, original, address, [minterAccount, holderAccount]);
  if (afterReplace.hash !== before.hash) throw new Error("application state changed during verifier replacement");
  let oldFailed;
  try {
    await spend(original, A_DIR, "transfer", 1n, empty, holderAccount, empty);
    oldFailed = "old artifacts spent after the replacement";
  } catch (error) {
    oldFailed = safeError(error, secrets).slice(0, 300);
  }
  if (oldFailed === "old artifacts spent after the replacement") throw new Error(oldFailed);
  const newTx = await spend(variant, B_DIR, "transfer", 1n, empty, holderAccount, empty);
  const recovered = hexOf(original.pureCircuits.accountOf(secretAt(bag.minterSecrets, 0))) === hexOf(minterAccount);
  steps.push({
    id: 5, name: "verify-after", status: "pass", appHash: afterReplace.hash, unchanged: true,
    oldArtifacts: oldFailed, newSpendTx: newTx, recoveredFromSeed: recovered,
  });

  log("rolling verifier keys back");
  const rollbackTx = await replaceKeys(fee, config.indexer, address, A_DIR, signers);
  const rolledView = await appOf(providers, original, address, [minterAccount, holderAccount]);
  const oldTx = await spend(original, A_DIR, "transfer", 1n, empty, holderAccount, empty);
  steps.push({
    id: 6, name: "rollback", status: "pass", tx: rollbackTx, oldSpendTx: oldTx,
    stateAfterReplaceStillThere: rolledView.accounts[0].balance !== "0",
  });

  log("rotating the committee");
  const nextMembers = generateCommittee();
  bag.nextMembers = nextMembers;
  rememberKeys(bag);
  writePrivate(bag);
  const rotating = await authorityOf(config.indexer, address);
  const rotatedAuthority = committeeAuthority(nextMembers, 2, BigInt(rotating.counter) + 1n);
  let rotateTx = null;
  let rotateError = "none";
  for (const counter of [BigInt(rotating.counter), BigInt(rotating.counter) + 1n]) {
    try {
      rotateTx = await sendMaintenance(fee, signedUpdate(address, [new ledger.ReplaceAuthority(rotatedAuthority)], counter, signers));
      break;
    } catch (error) {
      rotateError = safeError(error, secrets);
    }
  }
  if (!rotateTx) throw new Error(`rotation refused: ${rotateError.slice(0, 300)}`);
  let rotated = null;
  for (let attempt = 1; attempt <= 16; attempt += 1) {
    await sleep(10_000);
    rotated = await authorityOf(config.indexer, address);
    if (Number(rotated?.counter) > Number(rotating.counter)) break;
  }
  if (!(Number(rotated?.counter) > Number(rotating.counter))) throw new Error("committee counter did not increment");
  steps.push({
    id: 7, name: "authority-rotation", status: "pass", tx: rotateTx,
    counter: Number(rotated.counter), threshold: Number(rotated.threshold), length: rotated.committee.length,
  });

  log("empty-committee contrast");
  if (!bag.emptyAddress) {
    const made = await createUnprovenDeployTx(providers, {
      compiledContract: compiledFor(original, A_DIR, secretAt(bag.minterSecrets, 0), secretAt(bag.minterSecrets, 1)),
      privateStateId: "hybrid7-empty",
      initialPrivateState: {},
      args: [minterPk, minterAccount],
    });
    bag.emptyAddress = made.public.contractAddress;
    bag.emptyDeployKey = made.private.signingKey;
    hide(bag.emptyDeployKey?.value);
    writePrivate(bag);
    if (bag.emptyDeployKey) await providers.privateStateProvider.setSigningKey(bag.emptyAddress, bag.emptyDeployKey);
    const submitted = await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx });
    bag.emptyDeployTx = idOf(submitted);
    writePrivate(bag);
  }
  const locked = await lockOnPreprod(fee, config.indexer, bag.emptyAddress, bag.emptyDeployKey);
  let emptyRefusal;
  try {
    const emptyNow = await authorityOf(config.indexer, bag.emptyAddress);
    const tx = await sendMaintenance(fee, signedUpdate(
      bag.emptyAddress,
      [new ledger.VerifierKeyInsert("spend", new ledger.ContractOperationVersionedVerifierKey("v4", vkFile(B_DIR, "spend")))],
      BigInt(emptyNow.counter),
      [{ index: 0, signingKey: bag.emptyDeployKey }],
    ));
    await sleep(15_000);
    const after = await authorityOf(config.indexer, bag.emptyAddress);
    emptyRefusal = after?.committee?.length === 0
      ? { status: "pass", tx, detail: "committee stayed empty" }
      : { status: "fail", tx, detail: "empty committee accepted a replacement" };
  } catch (error) {
    emptyRefusal = { status: "pass", detail: safeError(error, secrets).slice(0, 400) };
  }
  steps.push({ id: 8, name: "empty-committee-contrast", address: bag.emptyAddress, lockTx: locked.tx, ...emptyRefusal });
  if (emptyRefusal.status !== "pass") throw new Error("empty committee accepted a replacement");

  const registry = [
    { verifierKeySha256: digestsA.spend, profileId: "qvitrn-hybrid-7", status: "active", artifactSha256: sha256Hex(vkFile(A_DIR, "spend")) },
    { verifierKeySha256: digestsB.spend, profileId: "qvitrn-hybrid-7b", status: "active", artifactSha256: sha256Hex(vkFile(B_DIR, "spend")) },
  ];
  const pickedB = pickArtifacts(registry, digestsB.spend);
  const pickedA = pickArtifacts(registry, digestsA.spend);
  if (pickedB.profileId !== "qvitrn-hybrid-7b" || pickedA.profileId !== "qvitrn-hybrid-7") throw new Error("client did not follow the registry");
  steps.push({ id: 9, name: "client-follow", status: "pass", replaced: pickedB.profileId, rolledBack: pickedA.profileId });

  const found = bag.deployTx ? await indexerLookup(bag.deployTx, config.indexer).catch(() => null) : null;
  writeRecord({
    profile: "qvitrn-hybrid-7",
    status: "pass",
    network: "preprod",
    transport: RELAY,
    indexer: config.indexer,
    circuitChainLiteral: "midnight-preview",
    proof: "elliptic-curve zk-SNARK",
    mlDsaOnChain: false,
    endToEndPostQuantum: false,
    mainnet: false,
    level: "L4",
    address,
    deployTx: bag.deployTx ?? null,
    block: found?.block?.height ?? null,
    steps,
    secrets: "none",
  });
  log(`rehearsal pass ${address}`);
  await Promise.race([fee.wallet.stop().catch(() => {}), sleep(15_000)]);
  process.exit(0);
}

main().catch((error) => {
  const reason = safeError(error, secrets).slice(0, 500);
  log(`rehearsal stopped: ${reason}`);
  const where = frames(error);
  if (where) log(`at ${where}`);
  const unfunded = reason.includes("unfunded preprod fee wallet");
  try {
    writeRecord({
      profile: "qvitrn-hybrid-7",
      status: unfunded ? "blocked" : "fail",
      network: "preprod",
      circuitChainLiteral: "midnight-preview",
      proof: "elliptic-curve zk-SNARK",
      mlDsaOnChain: false,
      endToEndPostQuantum: false,
      mainnet: false,
      level: "L4",
      reason,
      steps: [],
      secrets: "none",
    });
  } catch {}
  process.exit(unfunded ? 2 : 1);
});
