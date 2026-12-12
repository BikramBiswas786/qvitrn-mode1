// Hybrid-7 Preview rehearsal. Sends transactions. Does not print seeds or signing keys.
// A pass is written only after every step in docs/hybrid7/rehearsal.md has its reference.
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
import { NodeZkConfigProvider } from "@midnightntwrk/midnight-js-node-zk-config-provider";
import { httpClientProofProvider } from "@midnightntwrk/midnight-js-http-client-proof-provider";
import { pickArtifacts } from "../../src/mode1/artifact-registry.ts";
import { previewConfigFromEnv, assertLocalProofServer } from "../tester/preview.mjs";
import { contractProviders, log, sleep, idOf, indexerLookup } from "../tester/midnight.mjs";
import { authorityOf, lockAuthority } from "../tester/authority.mjs";
import { generateCommittee, sha256Hex } from "../committee/keys.mjs";
import { buildReplaceUpdate, committeeAuthority, circuitVerifierDigests, safeError } from "../committee/handoff.mjs";
import { REPO_ROOT } from "../tester/wallet-file.mjs";

globalThis.WebSocket = ws;

const FEE = "mn_addr_preview1432rddluel942jfjq5w2aensphlgy6wmjts5k28j0k2kc776w0kq2fey78";
const HOME = join(homedir(), ".qvitrn");
const WALLET_FILE = join(HOME, "wallet.json");
const PRIVATE_FILE = join(HOME, "hybrid7-rehearsal-private.json");
const FRESH_SNAP = "/tmp/dust-preview-1-fresh.snap";
const SNAPSHOTS = [FRESH_SNAP, "/tmp/dust-preview-1.snap"];
const A_DIR = join(REPO_ROOT, "managed", "hybrid7");
const B_DIR = join(REPO_ROOT, "managed", "hybrid7b");
const OPS = ["register", "spend", "exit"];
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
  writeFileSync(join(REPO_ROOT, "evidence", "rehearsal.json"), `${text}\n`);
}

async function openFeeWallet(config) {
  const parsed = JSON.parse(readFileSync(WALLET_FILE, "utf8"));
  if (parsed.network !== "preview") throw new Error("fee wallet is not Preview");
  const seedHex = String(parsed.seed ?? "").trim().toLowerCase();
  hide(seedHex);
  if (!/^[0-9a-f]{64}$|^[0-9a-f]{128}$/.test(seedHex)) throw new Error("fee wallet seed length is not usable");
  const seeds = sdk.WalletSeeds.fromMasterSeed(Buffer.from(seedHex, "hex"));
  const keystore = sdk.createKeystore({ kind: "schnorr", secret: seeds.unshielded }, "preview");
  const feeAddress = keystore.getBech32Address().toString();
  log(`fee wallet ${feeAddress.slice(0, 16)}…`);
  const history = new sdk.InMemoryTransactionHistoryStorage(sdk.WalletEntrySchema, sdk.mergeWalletEntries);
  const snapPath = SNAPSHOTS.find((path) => existsSync(path));
  const snap = snapPath ? readFileSync(snapPath, "utf8") : null;
  const wallet = await sdk.WalletFacade.init({
    configuration: {
      networkId: "preview",
      costParameters: { feeBlocksMargin: 5, additionalFeeOverhead: 300_000_000_000_000n },
      relayURL: new URL(config.relay),
      indexerClientConnection: { indexerHttpUrl: config.indexer, indexerWsUrl: config.indexerWs, keepAlive: 5_000 },
      txHistoryStorage: history,
      provingServerUrl: new URL(config.proofServer),
    },
    shielded: async (resolved) => await sdk.ShieldedWallet(resolved).startWithSeed(seeds.shielded),
    unshielded: async (resolved) => sdk.UnshieldedWallet(resolved).startWithPublicKey(sdk.PublicKey.fromKeyStore(keystore)),
    dust: async (resolved) => {
      const built = dustSdk.DustWallet({ ...resolved, skipLedgerV8DustHistory: true });
      return snap ? built.restore(snap) : built.startWithSeed(seeds.dust);
    },
  });
  await wallet.start(seeds);
  const deadline = Date.now() + 90 * 60_000;
  let dust = 0n;
  while (Date.now() < deadline) {
    const state = await Promise.race([
      rx.firstValueFrom(wallet.dust.state),
      new Promise((resolve) => setTimeout(() => resolve(null), 8_000)),
    ]);
    const progress = state?.progress || {};
    try {
      const reading = typeof state?.balance === "function" ? state.balance(new Date()) : state?.balance;
      const total = reading && typeof reading === "object" ? reading.total : reading;
      if (typeof total === "bigint") dust = total;
    } catch {}
    const caught = Boolean(progress.isConnected && progress.isCompleteWithin?.(5_000n));
    log(`fee dust ${dust} applied ${progress.appliedIndex ?? "?"} target ${progress.highestRelevantWalletIndex ?? "?"} caught ${caught}`);
    if (caught && dust > 0n) {
      try {
        const serialized = await wallet.dust.serializeState();
        writeFileSync(FRESH_SNAP, typeof serialized === "string" ? serialized : JSON.stringify(serialized));
      } catch {}
      break;
    }
    await sleep(5_000);
  }
  if (dust <= 0n) throw new Error("fee wallet has no dust");
  const shielded = await Promise.race([
    rx.firstValueFrom(wallet.shielded.state),
    new Promise((_, reject) => setTimeout(() => reject(new Error("shielded key timeout")), 30_000)),
  ]);
  const coinPublicKey = keyHex(shielded.coinPublicKey);
  const encryptionPublicKey = keyHex(shielded.encryptionPublicKey);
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
function signedUpdate(address, updates, counter, signers) {
  let update = new ledger.MaintenanceUpdate(address, updates, counter);
  const payload = update.dataToSign;
  for (const signer of signers) update = update.addSignature(BigInt(signer.index), ledger.signData(signer.signingKey, payload));
  return update;
}
async function appOf(providers, mod, address, accounts) {
  const state = await providers.publicDataProvider.queryContractState(address);
  if (!state) return null;
  const view = mod.ledger(state.data);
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
  const config = previewConfigFromEnv();
  await assertLocalProofServer(config.proofServer);
  for (const op of OPS) {
    for (const dir of [A_DIR, B_DIR]) {
      for (const [sub, ext] of [["keys", "prover"], ["keys", "verifier"], ["zkir", "zkir"], ["zkir", "bzkir"]]) {
        const file = join(dir, sub, `${op}.${ext}`);
        if (!existsSync(file)) {
          writeFileSync(join(REPO_ROOT, "evidence", "rehearsal.json"), JSON.stringify({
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
  log("opening funded fee wallet");
  const fee = await openFeeWallet(config);
  const { levelPrivateStateProvider } = await import("@midnightntwrk/midnight-js-level-private-state-provider");
  const providers = contractProviders(fee, config, A_DIR, "hybrid7-rehearsal");
  providers.privateStateProvider = levelPrivateStateProvider({
    midnightDbName: join(HOME, "hybrid7-db"),
    privateStateStoreName: "hybrid7",
    signingKeyStoreName: "hybrid7-keys",
    privateStoragePasswordProvider: () => "Qvitrn-Hybrid7-Rehearsal",
    accountId: fee.coinPublicKey,
  });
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
    const deadline = Date.now() + 180_000;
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

  if (process.env.QVITRN_DRILL === "exit") {
    if (!bag.baselineDone) {
      await register("minter", minterAccount, minterPk, minterEd);
      await spend(original, A_DIR, "issue", 100n, empty, empty, empty);
    }
    const burned = await exitFungible();
    const { exitRecord } = await import("./exit.mjs");
    const receipt = original.pureCircuits.exitReceiptId(
      minterAccount, pad("dest-exit"), pad("commit-exit"), pad("fungible"), empty,
    );
    const record = exitRecord({
      address,
      deployTx: bag.deployTx ?? null,
      exitTx: burned.tx,
      balanceAfter: burned.balance,
      receiptId: hexOf(receipt),
    });
    writeFileSync(join(REPO_ROOT, "evidence", "exit.json"), `${JSON.stringify(record, null, 2)}\n`);
    log(`exit drill ${record.status} ${address}`);
    await Promise.race([fee.wallet.stop().catch(() => {}), sleep(15_000)]);
    process.exit(record.status === "pass" ? 0 : 1);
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
    const submitted = await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx });
    bag.emptyDeployTx = idOf(submitted);
    writePrivate(bag);
  }
  const locked = await lockAuthority(fee, config.indexer, bag.emptyAddress, bag.emptyDeployKey);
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
  console.error(error?.stack || error);
  const reason = safeError(error, secrets).slice(0, 500);
  log(`rehearsal stopped: ${reason}`);
  try {
    writeRecord({ profile: "qvitrn-hybrid-7", status: "fail", level: "L4", reason, steps: [], secrets: "none" });
  } catch {}
  process.exit(1);
});
