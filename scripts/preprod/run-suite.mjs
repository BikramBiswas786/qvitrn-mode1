// One Preprod fee wallet deploys the remaining profiles.
// Hybrid-7 is already indexed and is not deployed again.
// Mode 1 and hybrid-6 source are not edited. The chain word inside each circuit stays the profile literal.
// Does not print a seed. Not ML-DSA. Not end-to-end post-quantum. Not mainnet.
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ed25519 } from "@noble/curves/ed25519.js";
import ws from "ws";
import * as sdk from "@midnightntwrk/wallet-sdk";
import * as dustSdk from "@midnightntwrk/wallet-sdk-dust-wallet";
import * as ledger from "@midnightntwrk/ledger-v9";
import * as rx from "rxjs";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenDeployTx, submitCallTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { NodeZkConfigProvider } from "@midnightntwrk/midnight-js-node-zk-config-provider";
import { httpClientProofProvider } from "@midnightntwrk/midnight-js-http-client-proof-provider";
import { indexerPublicDataProvider } from "@midnightntwrk/midnight-js-indexer-public-data-provider";
import { createLedger9MidnightProvider, createLedger9WalletProvider } from "@midnightntwrk/midnight-js-types";
import { levelPrivateStateProvider } from "@midnightntwrk/midnight-js-level-private-state-provider";
import { assertLocalProofServer } from "../tester/preview.mjs";
import { assertPreprodTarget } from "./qualify.mjs";
import { idOf, indexerLookup, log, sleep } from "../tester/midnight.mjs";
import { authorityOf } from "../tester/authority.mjs";
import { safeError } from "../committee/handoff.mjs";

globalThis.WebSocket = ws;

const INDEXER = "https://indexer.preprod.shielded.tools/api/v4/graphql";
const INDEXER_WS = "wss://indexer.preprod.shielded.tools/api/v4/graphql/ws";
const RELAY = "wss://rpc.preprod.shielded.tools";
const PROOF = "http://127.0.0.1:6300";
const HOME = join(homedir(), ".qvitrn");
const WALLET_FILE = join(HOME, "preprod-wallet.json");
const EVIDENCE = join(process.cwd(), "evidence", "preprod-suite.json");
const NIGHT = ledger.nativeToken().raw;
const secrets = new Set();
const hide = (value) => {
  if (typeof value === "string" && value.length >= 16) secrets.add(value);
};

const pad = (text) => {
  const out = new Uint8Array(32);
  out.set(new TextEncoder().encode(text));
  return out;
};
const hereOf = (address) => Uint8Array.from(Buffer.from(String(address).replace(/^0x/, ""), "hex"));
const pointOf = (seed) => {
  const point = ed25519.Point.fromHex(ed25519.getPublicKey(seed));
  return { x: point.x, y: point.y };
};
const sign = (message, seed) => {
  const raw = ed25519.sign(message instanceof Uint8Array ? message : Uint8Array.from(message), seed);
  const R = ed25519.Point.fromHex(raw.slice(0, 32));
  let s = 0n;
  for (let i = 0; i < 32; i += 1) s |= BigInt(raw[32 + i]) << (8n * BigInt(i));
  return { r: { x: R.x, y: R.y }, s };
};
const bytes = new runtime.CompactTypeBytes(32);
const fourteen = new runtime.CompactTypeVector(14, bytes);

function redacted(error) {
  return safeError(error, secrets).replace(/[0-9a-f]{64,}/gi, "[redacted]").slice(0, 400);
}
function writeEvidence(record) {
  mkdirSync(join(process.cwd(), "evidence"), { recursive: true });
  writeFileSync(EVIDENCE, `${JSON.stringify(record, null, 2)}\n`);
}
function compiled(mod, dir, witnesses, label) {
  const wrapped = Object.fromEntries(
    Object.entries(witnesses).map(([name, secret]) => [name, () => [undefined, secret]]),
  );
  // Witness contract is (context) => [privateState, value]. The context form matches the hybrid-7 runner.
  const withContext = Object.fromEntries(
    Object.entries(witnesses).map(([name, secret]) => [name, (context) => [context.privateState, secret]]),
  );
  void wrapped;
  return CompiledContract.make(label, mod.Contract).pipe(
    CompiledContract.withWitnesses(withContext),
    CompiledContract.withCompiledFileAssets(dir),
  );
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
  return config;
}
async function openFeeWallet(config) {
  const parsed = JSON.parse(readFileSync(WALLET_FILE, "utf8"));
  if (parsed.network !== "preprod") throw new Error("fee wallet is not Preprod");
  const seedHex = String(parsed.seed ?? "").trim().toLowerCase();
  hide(seedHex);
  const seeds = sdk.WalletSeeds.fromMasterSeed(Buffer.from(seedHex, "hex"));
  const keystore = sdk.createKeystore({ kind: "schnorr", secret: seeds.unshielded }, "preprod");
  const feeAddress = keystore.getBech32Address().toString();
  log(`suite fee wallet ${feeAddress}`);
  log("one tNIGHT drop only, at https://midnight-tmnight-preprod.nethermind.dev/");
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
    shielded: async (resolved) => sdk.ShieldedWallet(resolved).startWithSeed(seeds.shielded),
    unshielded: async (resolved) => sdk.UnshieldedWallet(resolved).startWithPublicKey(sdk.PublicKey.fromKeyStore(keystore)),
    dust: async (resolved) => dustSdk.DustWallet({ ...resolved, skipLedgerV8DustHistory: true }).startWithSeed(seeds.dust),
  });
  await wallet.start(seeds);
  log("syncing preprod wallet");
  const done = wallet.waitForSyncedState();
  let synced = null;
  const deadline = Date.now() + 150 * 60_000;
  while (Date.now() < deadline && !synced) {
    synced = await Promise.race([done.then((state) => state), new Promise((resolve) => setTimeout(() => resolve(null), 20_000))]);
    if (synced) break;
    log("sync still running");
  }
  if (!synced) throw new Error("preprod wallet sync timeout");
  const proto = Number(synced.activeProtocolVersion?.value ?? synced.activeProtocolVersion);
  log(`active protocol ${proto}`);
  if (!(proto >= 2_000_000)) throw new Error(`refusing to submit below ledger 9 (protocol ${proto})`);
  let night = synced.unshielded.balances?.[NIGHT] ?? 0n;
  log(`night ${night}`);
  const fundDeadline = Date.now() + 180 * 60_000;
  while (night <= 0n && Date.now() < fundDeadline) {
    log(`unfunded. One drop to ${feeAddress}`);
    await sleep(20_000);
    let nightNow = 0n;
    try {
      const live = await Promise.race([
        rx.firstValueFrom(wallet.unshielded.state),
        sleep(8_000).then(() => null),
      ]);
      const direct = live?.balances?.[NIGHT];
      if (typeof direct === "bigint") nightNow = direct;
    } catch {
      nightNow = 0n;
    }
    if (nightNow <= 0n) {
      const again = await wallet.waitForSyncedState().catch(() => null);
      const fallback = again?.unshielded?.balances?.[NIGHT];
      if (typeof fallback === "bigint") nightNow = fallback;
    }
    night = nightNow;
    log(`night ${night}`);
  }
  if (night <= 0n) throw new Error(`unfunded preprod fee wallet ${feeAddress}`);
  let state = await wallet.waitForSyncedState();
  let coins = (state.unshielded.availableCoins ?? []).filter((coin) => !coin.meta?.registeredForDustGeneration);
  if (coins.length) {
    const verifyingKey = keystore.getPublicKey();
    const register = () => wallet.registerNightUtxosForDustGeneration(coins, verifyingKey, (data) => keystore.signDataAsync(data));
    const recipe = await register().catch(async (error) => {
      if (!sdk.isInsufficientDustForFeeError?.(error) || error.estimate?._tag !== "Reachable") throw error;
      const timeoutMs = Math.min(1_800_000, Number(error.estimate.seconds) * 1000 + 60_000);
      log(`dust short; waiting up to ${timeoutMs}ms`);
      await wallet.waitForGeneratedDust(coins, error.fee, { timeoutMs });
      return register();
    });
    const finalized = await wallet.finalizeRecipe(recipe);
    const id = await wallet.submitTransaction(finalized);
    log(`dust registration ${String(id).slice(0, 18)}`);
  }
  const dustDeadline = Date.now() + 20 * 60_000;
  let dust = 0n;
  while (Date.now() < dustDeadline) {
    const state = await wallet.waitForSyncedState();
    const reading = state.dust.balance(new Date());
    dust = typeof reading === "bigint" ? reading : reading?.total ?? 0n;
    log(`fee dust ${dust}`);
    if (dust > 0n) break;
    await sleep(10_000);
  }
  if (dust <= 0n) throw new Error("fee wallet has no dust after registration");
  const keyHex = (value) => {
    if (typeof value === "string") return value;
    if (value && typeof value.toHexString === "function") return value.toHexString();
    if (value?.data instanceof Uint8Array) return Buffer.from(value.data).toString("hex");
    return String(value);
  };
  return {
    wallet,
    keystore,
    coinPublicKey: keyHex(synced.shielded.coinPublicKey),
    encryptionPublicKey: keyHex(synced.shielded.encryptionPublicKey),
    feeAddress,
  };
}
function providersFor(handle, config) {
  const zkConfigProvider = new NodeZkConfigProvider(join(process.cwd(), "managed", "mode1"));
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
      midnightDbName: join(HOME, "preprod-suite-db"),
      privateStateStoreName: "suite",
      signingKeyStoreName: "suite-keys",
      privateStoragePasswordProvider: () => "Qvitrn-Suite-Preprod",
      accountId: handle.coinPublicKey,
    }),
    publicDataProvider: indexerPublicDataProvider(config.indexer, config.indexerWs),
    zkConfigProvider,
    proofProvider: httpClientProofProvider({ url: config.proofServer, zkConfigProvider, timeout: 600_000 }),
    walletProvider,
    midnightProvider,
    config: { networkId: "preprod", ttlSeconds: 3600 },
    proofServerUrl: config.proofServer,
    indexerUrl: config.indexer,
  };
}
function bind(providers, config, dir) {
  const zkConfigProvider = new NodeZkConfigProvider(dir, { verify: "off" });
  providers.zkConfigProvider = zkConfigProvider;
  providers.proofProvider = httpClientProofProvider({ url: config.proofServer, zkConfigProvider, timeout: 600_000 });
}

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)),
  ]);
}
const PROOF_MS = 12 * 60_000;
async function untilIndexed(indexer, tx) {
  const deadline = Date.now() + 8 * 60_000;
  while (Date.now() < deadline) {
    const row = await indexerLookup(tx, indexer).catch(() => null);
    if (row?.hash) return true;
    await sleep(8_000);
  }
  return false;
}
async function waitAuthority(indexer, address) {
  for (let attempt = 1; attempt <= 24; attempt += 1) {
    const seen = await authorityOf(indexer, address).catch(() => null);
    if (seen) return seen;
    await sleep(10_000);
  }
  throw new Error("deploy is not on the indexer");
}
async function deploy(providers, config, built, args, stateId) {
  const made = await withTimeout(createUnprovenDeployTx(providers, {
    compiledContract: built,
    privateStateId: stateId,
    initialPrivateState: {},
    args,
  }), PROOF_MS, "deploy proof");
  const address = made.public.contractAddress;
  if (made.private.signingKey) await providers.privateStateProvider.setSigningKey(address, made.private.signingKey);
  const tx = idOf(await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx }));
  await waitAuthority(config.indexer, address);
  const states = providers.privateStateProvider.forContract(address);
  if (!(await states.get(stateId))) await states.set(stateId, {});
  const indexed = await untilIndexed(config.indexer, tx);
  return { address, tx, indexed };
}
async function call(providers, config, built, address, stateId, circuitId, args) {
  await assertLocalProofServer(config.proofServer);
  const tx = idOf(await withTimeout(submitCallTx(providers, {
    compiledContract: built,
    contractAddress: address,
    privateStateId: stateId,
    circuitId,
    args,
  }), PROOF_MS, `${circuitId} proof`));
  const indexed = await untilIndexed(config.indexer, tx);
  return { tx, indexed };
}

const fresh = () => randomBytes(32);
const edPair = () => {
  const seed = fresh();
  hide(Buffer.from(seed).toString("hex"));
  return { seed, pk: pointOf(seed) };
};

async function runNamed(providers, config, spec) {
  const dir = join(process.cwd(), "managed", spec.dir);
  const mod = await import(join(dir, "contract", "index.js"));
  const open = fresh();
  const next = fresh();
  hide(Buffer.from(open).toString("hex"));
  hide(Buffer.from(next).toString("hex"));
  const ed = edPair();
  const account = pad(spec.account);
  const built = compiled(mod, dir, { pqSecret: open, nextSecret: next }, spec.label);
  bind(providers, config, dir);
  const args = spec.constructor === "account-first" ? [account, ed.pk] : [ed.pk, account];
  const deployed = await deploy(providers, config, built, args, spec.id);
  const here = hereOf(deployed.address);
  const key = mod.pureCircuits.keyOf(here, account, open);
  const message = mod.pureCircuits.registerMessage(here, account, key);
  const registered = await call(providers, config, built, deployed.address, spec.id, "register", [
    account, key, sign(message, ed.seed), ed.pk,
  ]);
  const previous = pad(spec.previous);
  const nonce = pad(spec.nonce);
  const asset = pad(spec.asset);
  const token = pad(spec.token);
  const recipient = pad("");
  const data = pad("");
  const op = pad("issue");
  const amount = 1n;
  const nextKey = mod.pureCircuits.keyOf(here, account, next);
  const intentArgs = [pad("midnight-preview"), here, account, asset, token, previous, recipient, data, op, mod.pureCircuits.wordOf(amount), nonce, nextKey];
  if (spec.scheme) intentArgs.push(pad("ed25519"));
  const intent = mod.pureCircuits.intentOf(...intentArgs);
  const spendArgs = [pad("midnight-preview"), here, account, asset, token, recipient, data, op, amount, nextKey];
  if (spec.scheme) spendArgs.push(pad("ed25519"));
  spendArgs.push(sign(intent, ed.seed), ed.pk);
  const issued = await call(providers, config, compiled(mod, dir, { pqSecret: open, nextSecret: next }, spec.label), deployed.address, spec.id, "spend", spendArgs);
  return { address: deployed.address, deployTx: deployed.tx, registerTx: registered.tx, issueTx: issued.tx, indexed: Boolean(deployed.indexed && registered.indexed && issued.indexed) };
}

async function runGrade2(providers, config) {
  const dir = join(process.cwd(), "managed", "grade2");
  const mod = await import(join(dir, "contract", "index.js"));
  const a0 = fresh();
  const a1 = fresh();
  const b0 = fresh();
  const b1 = fresh();
  for (const item of [a0, a1, b0, b1]) hide(Buffer.from(item).toString("hex"));
  const edA = edPair();
  const edB = edPair();
  const edC = edPair();
  const nameA = pad("officer-a");
  const nameB = pad("officer-b");
  const nameC = pad("compliance");
  const witnesses = { pqSecret: a0, nextSecret: a1, officerBSecret: b0, officerBNext: b1 };
  const built = compiled(mod, dir, witnesses, "QvitrnGrade2");
  bind(providers, config, dir);
  const deployed = await deploy(providers, config, built, [nameA, edA.pk, nameB, edB.pk, nameC, edC.pk, 1000n], "grade2");
  const here = hereOf(deployed.address);
  const reg = async (name, secret, ed) => {
    const key = mod.pureCircuits.keyOf(here, name, secret);
    const message = mod.pureCircuits.registerMessage(here, name, key);
    return call(providers, config, compiled(mod, dir, { ...witnesses, pqSecret: secret }, "QvitrnGrade2"), deployed.address, "grade2", "register", [
      name, key, sign(message, ed.seed), ed.pk,
    ]);
  };
  const regA = await reg(nameA, a0, edA);
  const regB = await reg(nameB, b0, edB);
  const nextA = mod.pureCircuits.keyOf(here, nameA, a1);
  const nextB = mod.pureCircuits.keyOf(here, nameB, b1);
  const chain = pad("midnight-preview");
  const asset = pad("fungible");
  const token = pad("");
  const op = pad("issue");
  const intent = runtime.keccak256(fourteen, [
    pad("qvitrn-g2-mint"), chain, here, nameA, nameB, nameA, asset, token, op,
    mod.pureCircuits.wordOf(1n), pad("nonce-0"), pad("nonce-0"), nextA, nextB,
  ]);
  const minted = await call(providers, config, compiled(mod, dir, witnesses, "QvitrnGrade2"), deployed.address, "grade2", "mint", [
    chain, asset, token, nameA, op, 1n, nextA, sign(intent, edA.seed), edA.pk, nextB, sign(intent, edB.seed), edB.pk,
  ]);
  return { address: deployed.address, deployTx: deployed.tx, registerTx: regA.tx, registerBTx: regB.tx, issueTx: minted.tx, indexed: Boolean(minted.indexed) };
}

async function runToken(providers, config) {
  const dir = join(process.cwd(), "managed", "token1");
  const mod = await import(join(dir, "contract", "index.js"));
  const open = fresh();
  const next = fresh();
  hide(Buffer.from(open).toString("hex"));
  const ed = edPair();
  const account = pad("minter-a");
  const issuer = pad("issuer-a");
  const built = compiled(mod, dir, { pqSecret: open, nextSecret: next }, "QvitrnToken1");
  bind(providers, config, dir);
  const deployed = await deploy(providers, config, built, [pad("qvitrn-token-1"), 1n, issuer, ed.pk, account, pad("preprod")], "token1");
  const here = hereOf(deployed.address);
  const key = mod.pureCircuits.keyOf(here, account, open);
  const message = mod.pureCircuits.registerMessage(here, account, key);
  const registered = await call(providers, config, built, deployed.address, "token1", "register", [
    account, key, sign(message, ed.seed), ed.pk,
  ]);
  const issued = await call(providers, config, built, deployed.address, "token1", "issue", [
    pad("alpha"), 1n, 10n, issuer, pad("preprod"), here, pad("ed25519"), pad("fungible"), 1n, pad("state-0"), 0n,
  ]);
  const asset = mod.pureCircuits.assetId(pad("qvitrn-token-1"), pad("alpha"));
  const nextNonceWord = mod.pureCircuits.wordOf(1n);
  const nextState = runtime.keccak256(new runtime.CompactTypeVector(5, bytes), [
    pad("qvitrn-token-1-state"), pad("state-0"), asset, mod.pureCircuits.wordOf(1n), nextNonceWord,
  ]);
  const burned = await call(providers, config, built, deployed.address, "token1", "burn", [
    account, pad("alpha"), 1n, issuer, pad("preprod"), here, pad("ed25519"), pad("fungible"), 1n, nextState, 1n,
  ]);
  if (!burned.indexed) throw new Error("token-1 burn is not indexed");
  return { address: deployed.address, deployTx: deployed.tx, registerTx: registered.tx, issueTx: issued.tx, burnTx: burned.tx, indexed: true, chainLiteral: "preprod" };
}

async function runNft(providers, config) {
  const dir = join(process.cwd(), "managed", "nft1");
  const mod = await import(join(dir, "contract", "index.js"));
  const open = fresh();
  hide(Buffer.from(open).toString("hex"));
  const ed = edPair();
  const account = pad("minter-a");
  const built = compiled(mod, dir, { minterSecret: open }, "QvitrnNft1");
  bind(providers, config, dir);
  const deployed = await deploy(providers, config, built, [account, ed.pk, pad("preprod")], "nft1");
  const here = hereOf(deployed.address);
  const key = mod.pureCircuits.keyOf(here, account, open);
  const message = mod.pureCircuits.registerMessage(here, account, key);
  const registered = await call(providers, config, built, deployed.address, "nft1", "register", [
    account, key, sign(message, ed.seed), ed.pk,
  ]);
  const created = await call(providers, config, built, deployed.address, "nft1", "createCollection", [
    pad("collection-a"), 10n, pad("state-0"), 0n, pad("qvitrn"), account, pad("preprod"), here, pad("ed25519"), pad("nft"), 1n,
  ]);
  if (!created.indexed) throw new Error("nft-1 createCollection is not indexed");
  return { address: deployed.address, deployTx: deployed.tx, registerTx: registered.tx, createTx: created.tx, indexed: true, chainLiteral: "preprod" };
}

async function runSft(providers, config) {
  const dir = join(process.cwd(), "managed", "sftet1");
  const mod = await import(join(dir, "contract", "index.js"));
  const open = fresh();
  hide(Buffer.from(open).toString("hex"));
  const ed = edPair();
  const account = pad("registrar-a");
  const built = compiled(mod, dir, { holderSecret: open }, "QvitrnSftEt1");
  bind(providers, config, dir);
  const deployed = await deploy(providers, config, built, [account, ed.pk, pad("preprod")], "sftet1");
  const here = hereOf(deployed.address);
  const key = mod.pureCircuits.keyOf(here, account, open);
  const message = mod.pureCircuits.registerMessage(here, account, key);
  const registered = await call(providers, config, built, deployed.address, "sftet1", "register", [
    account, key, sign(message, ed.seed), ed.pk,
  ]);
  const holder = pad("holder-a");
  const holderKey = mod.pureCircuits.keyOf(here, holder, open);
  const holderMessage = mod.pureCircuits.registerMessage(here, holder, holderKey);
  await call(providers, config, built, deployed.address, "sftet1", "register", [
    holder, holderKey, sign(holderMessage, ed.seed), ed.pk,
  ]);
  const minted = await call(providers, config, built, deployed.address, "sftet1", "mintLot", [
    pad("collection-a"), 1n, holder, 1n, pad("state-0"), 0n,
    pad("qvitrn"), account, pad("preprod"), here, pad("ed25519"), pad("sft"), 1n,
  ]);
  if (!minted.indexed) throw new Error("sft-et-1 mint is not indexed");
  return { address: deployed.address, deployTx: deployed.tx, registerTx: registered.tx, mintTx: minted.tx, indexed: true, chainLiteral: "preprod" };
}


async function runFungible(providers, config) {
  const dir = join(process.cwd(), "managed", "fungible1");
  const mod = await import(join(dir, "contract", "index.js"));
  const open = fresh();
  hide(Buffer.from(open).toString("hex"));
  const account = pad("minter-a");
  const ed = edPair();
  const built = compiled(mod, dir, { minterSecret: open, holderSecret: open }, "QvitrnFungible1");
  bind(providers, config, dir);
  const deployed = await deploy(providers, config, built, [pad("qvitrn-fungible-1"), 1n, pad("issuer-a"), account, ed.pk, pad("preprod")], "fungible1");
  const here = hereOf(deployed.address);
  const key = mod.pureCircuits.keyOf(here, account, open);
  const message = mod.pureCircuits.registerMessage(here, account, key);
  const registered = await call(providers, config, built, deployed.address, "fungible1", "register", [
    account, key, sign(message, ed.seed), ed.pk,
  ]);
  const issued = await call(providers, config, built, deployed.address, "fungible1", "issue", [
    pad("alpha"), 1n, 10n, pad("state-0"), 0n, pad("preprod"),
  ]);
  const asset = mod.pureCircuits.assetId(pad("alpha"));
  const nextState = runtime.keccak256(new runtime.CompactTypeVector(5, bytes), [
    pad("qvitrn-fungible-1-state"), pad("state-0"), asset, mod.pureCircuits.wordOf(1n), mod.pureCircuits.wordOf(1n),
  ]);
  const burned = await call(providers, config, built, deployed.address, "fungible1", "burn", [
    account, pad("alpha"), 1n, nextState, 1n,
  ]);
  if (!burned.indexed) throw new Error("fungible-1 burn is not indexed");
  return { address: deployed.address, deployTx: deployed.tx, registerTx: registered.tx, issueTx: issued.tx, burnTx: burned.tx, indexed: true };
}

async function runNftAuth(providers, config) {
  const dir = join(process.cwd(), "managed", "nftauth1");
  const mod = await import(join(dir, "contract", "index.js"));
  const open = fresh();
  const next = fresh();
  hide(Buffer.from(open).toString("hex"));
  hide(Buffer.from(next).toString("hex"));
  const minterEd = edPair();
  const ownerEd = edPair();
  const minter = pad("minter-a");
  const owner = pad("owner-a");
  const built = compiled(mod, dir, { holderSecret: open, nextSecret: next }, "QvitrnNftAuth1");
  bind(providers, config, dir);
  const deployed = await deploy(providers, config, built, [minter, minterEd.pk, pad("preprod")], "nftauth1");
  const here = hereOf(deployed.address);
  const minterKey = mod.pureCircuits.keyOf(here, minter, open);
  const ownerKey = mod.pureCircuits.keyOf(here, owner, open);
  const minterMessage = mod.pureCircuits.registerMessage(here, minter, minterKey);
  const ownerMessage = mod.pureCircuits.registerMessage(here, owner, ownerKey);
  const registered = await call(providers, config, built, deployed.address, "nftauth1", "register", [
    minter, minterKey, sign(minterMessage, minterEd.seed), minterEd.pk,
  ]);
  await call(providers, config, built, deployed.address, "nftauth1", "register", [
    owner, ownerKey, sign(ownerMessage, ownerEd.seed), ownerEd.pk,
  ]);
  const granted = await call(providers, config, built, deployed.address, "nftauth1", "grant", [
    pad("collection-a"), 1n, owner, pad("preprod"),
  ]);
  if (!granted.indexed) throw new Error("nft-auth-1 grant is not indexed");
  return { address: deployed.address, deployTx: deployed.tx, registerTx: registered.tx, grantTx: granted.tx, indexed: true };
}

async function runGovernance(providers, config) {
  const dir = join(process.cwd(), "managed", "gov1");
  const mod = await import(join(dir, "contract", "index.js"));
  const secretA = fresh();
  const secretB = fresh();
  hide(Buffer.from(secretA).toString("hex"));
  hide(Buffer.from(secretB).toString("hex"));
  const nameA = pad("officer-a");
  const nameB = pad("officer-b");
  const edA = edPair();
  const edB = edPair();
  const built = compiled(mod, dir, { officerASecret: secretA, officerBSecret: secretB }, "QvitrnGovernance1");
  bind(providers, config, dir);
  const deployed = await deploy(providers, config, built, [nameA, nameB, pad("asset-a"), 1n, edA.pk, edB.pk, pad("preprod")], "gov1");
  const here = hereOf(deployed.address);
  const keyA = mod.pureCircuits.keyOf(here, nameA, secretA);
  const keyB = mod.pureCircuits.keyOf(here, nameB, secretB);
  const message = mod.pureCircuits.enrollMessage(here, keyA, keyB);
  const enrolled = await call(providers, config, built, deployed.address, "gov1", "enroll", [
    keyA, keyB, sign(message, edA.seed), sign(message, edB.seed), edA.pk, edB.pk,
  ]);
  const locked = await call(providers, config, built, deployed.address, "gov1", "lock", [0n, pad("preprod")]);
  if (!locked.indexed) throw new Error("governance-1 lock is not indexed");
  return { address: deployed.address, deployTx: deployed.tx, enrollTx: enrolled.tx, lockTx: locked.tx, indexed: true };
}

const NAMED = [
  { id: "mode1", profile: "qvitrn-hybrid-3", dir: "mode1", label: "QvitrnHybrid", account: "minter", constructor: "account-first", previous: "state-0", nonce: "nonce-0", asset: "qvitrn", token: "fungible", scheme: false },
  { id: "mode2", profile: "qvitrn-rev-3", dir: "mode2", label: "QvitrnRev", account: "minter", constructor: "account-first", previous: "state-0", nonce: "nonce-0", asset: "qvitrn", token: "fungible", scheme: false },
  { id: "hybrid4s", profile: "qvitrn-hybrid-4s", dir: "hybrid4s", label: "QvitrnHybrid4s", account: "unused", constructor: "key-first", previous: "cursor-0", nonce: "cursor-0", asset: "fungible", token: "", scheme: false },
  { id: "hybrid5", profile: "qvitrn-hybrid-5", dir: "hybrid5", label: "QvitrnHybrid5", account: "unused", constructor: "key-first", previous: "cursor-0", nonce: "cursor-0", asset: "fungible", token: "", scheme: true },
  { id: "hybrid6", profile: "qvitrn-hybrid-6", dir: "hybrid6", label: "QvitrnHybrid6", account: "unused", constructor: "key-first", previous: "cursor-0", nonce: "cursor-0", asset: "fungible", token: "", scheme: true },
];

async function main() {
  const config = preprodConfig();
  await assertLocalProofServer(config.proofServer);
  const record = {
    network: "preprod",
    proof: "elliptic-curve zk-SNARK",
    mlDsaOnChain: false,
    endToEndPostQuantum: false,
    mainnet: false,
    hybrid7: "4118b4ae33b7092e817143d19490154e5f6f893f31ba1b0fc2c0dcdc0a446d4d",
    publicClaim: "Hybrid asset standard and a verifier-replacement shield on Midnight Preprod. Not ML-DSA. Not end-to-end post-quantum. Not mainnet.",
    profiles: [],
    secrets: "none",
  };
  writeEvidence(record);
  const fee = await openFeeWallet(config);
  record.feeAddress = fee.feeAddress;
  const providers = providersFor(fee, config);
  const jobs = [
    ...NAMED.map((spec) => async () => {
      if (spec.id === "hybrid4s" || spec.id === "hybrid5" || spec.id === "hybrid6") {
        const dir = join(process.cwd(), "managed", spec.dir);
        const mod = await import(join(dir, "contract", "index.js"));
        const open = fresh();
        hide(Buffer.from(open).toString("hex"));
        const ed = edPair();
        const account = mod.pureCircuits.accountOf(open);
        const local = { ...spec, accountBytes: account, open, ed, mod, dir };
        const next = fresh();
        hide(Buffer.from(next).toString("hex"));
        const built = compiled(mod, dir, { pqSecret: open, nextSecret: next }, spec.label);
        bind(providers, config, dir);
        const deployed = await deploy(providers, config, built, [ed.pk, account], spec.id);
        const here = hereOf(deployed.address);
        const key = mod.pureCircuits.keyOf(here, account, open);
        const message = mod.pureCircuits.registerMessage(here, account, key);
        const registered = await call(providers, config, built, deployed.address, spec.id, "register", [account, key, sign(message, ed.seed), ed.pk]);
        const nextKey = mod.pureCircuits.keyOf(here, account, next);
        const cursor = pad("cursor-0");
        const intentArgs = [pad("midnight-preview"), here, account, pad("fungible"), pad(""), cursor, pad(""), pad(""), pad("issue"), mod.pureCircuits.wordOf(1n), cursor, nextKey];
        if (spec.scheme) intentArgs.push(pad("ed25519"));
        const intent = mod.pureCircuits.intentOf(...intentArgs);
        const spendArgs = [pad("midnight-preview"), here, account, pad("fungible"), pad(""), pad(""), pad(""), pad("issue"), 1n, nextKey];
        if (spec.scheme) spendArgs.push(pad("ed25519"));
        spendArgs.push(sign(intent, ed.seed), ed.pk);
        const issued = await call(providers, config, compiled(mod, dir, { pqSecret: open, nextSecret: next }, spec.label), deployed.address, spec.id, "spend", spendArgs);
        void local;
        return { address: deployed.address, deployTx: deployed.tx, registerTx: registered.tx, issueTx: issued.tx, indexed: Boolean(issued.indexed) };
      }
      return runNamed(providers, config, spec);
    }),
    async () => runGrade2(providers, config),
    async () => runToken(providers, config),
    async () => runNft(providers, config),
    async () => runSft(providers, config),
    async () => runFungible(providers, config),
    async () => runNftAuth(providers, config),
    async () => runGovernance(providers, config),
  ];
  const names = ["mode1", "mode2", "hybrid-4s", "hybrid-5", "hybrid-6", "grade2", "token-1", "nft-1", "sft-et-1", "fungible-1", "nft-auth-1", "governance-1"];
  const only = new Set(String(process.env.SUITE_ONLY || "").split(",").map((s) => s.trim()).filter(Boolean));
  for (let i = 0; i < jobs.length; i += 1) {
    const name = names[i];
    if (only.size && !only.has(name)) continue;
    log(`profile ${name}`);
    try {
      const result = await jobs[i]();
      record.profiles.push({ profile: name, status: "pass", ...result });
      log(`${name} pass ${String(result.address).slice(0, 8)}`);
    } catch (error) {
      const detail = redacted(error);
      record.profiles.push({ profile: name, status: "fail", detail });
      log(`${name} fail ${detail.slice(0, 220)}`);
    }
    writeEvidence(record);
    await sleep(3_000);
  }
  const failed = record.profiles.filter((row) => row.status !== "pass");
  record.status = failed.length ? "partial" : "pass";
  writeEvidence(record);
  process.exit(failed.length ? 1 : 0);
}

main().catch((error) => {
  log(redacted(error));
  process.exit(1);
});
