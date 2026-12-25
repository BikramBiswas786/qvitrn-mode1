// One indexed standard call per process. Resumes from ~/.qvitrn/standard-private.json.
// Does not print seeds, secrets, or signing keys.
import { existsSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { ed25519 } from "@noble/curves/ed25519.js";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenCallTx } from "@midnightntwrk/midnight-js-contracts";
import { ContractState } from "@midnightntwrk/ledger-v9";
import * as ocrt from "@midnightntwrk/onchain-runtime-v4";
import { REPO_ROOT } from "./tester/wallet-file.mjs";
import { previewConfigFromEnv } from "./tester/preview.mjs";
import { openWallet, contractProviders, indexerLookup, log, idOf, balances, sleep } from "./tester/midnight.mjs";

const WALLET = join(homedir(), ".qvitrn", "standard-preview.json");
const PRIVATE = join(homedir(), ".qvitrn", "standard-private.json");
const ZK = join(REPO_ROOT, "managed", "standard");
const EVIDENCE = process.env.QVITRN_EVIDENCE || join(REPO_ROOT, "evidence", "standard-exercise.json");
const UNPROVEN = join(homedir(), ".qvitrn", "standard-unproven.bin");
const UNBOUND = join(homedir(), ".qvitrn", "standard-unbound.bin");
const PHASE = process.argv[2] || "build";
const STEP = process.argv[3];
const STEPS = ["register-minter", "register-holder", "issue", "transfer", "exit", "nft-mint", "sft-mint", "data-set"];

function loadSeed() {
  const body = JSON.parse(readFileSync(WALLET, "utf8"));
  if (body.network !== "preview") throw new Error("REFUSED: wallet is not preview");
  return String(body.seed).trim().toLowerCase();
}

function loadPrivate() {
  return JSON.parse(readFileSync(PRIVATE, "utf8"));
}

function savePrivate(body) {
  writeFileSync(PRIVATE, JSON.stringify(body, null, 2), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
}

function pad(text) {
  const out = new Uint8Array(32);
  const raw = new TextEncoder().encode(text);
  if (raw.length > 32) throw new Error("pad overflow");
  out.set(raw);
  return out;
}

function hexOf(bytes) {
  return Buffer.from(bytes).toString("hex");
}

function bytesOf(hex) {
  return Uint8Array.from(Buffer.from(hex, "hex"));
}

function pointOf(seed) {
  const point = ed25519.Point.fromHex(ed25519.getPublicKey(seed));
  return { x: point.x, y: point.y };
}

function sign(message, seed) {
  const raw = ed25519.sign(message, seed);
  const R = ed25519.Point.fromHex(raw.slice(0, 32));
  let s = 0n;
  for (let i = 0; i < 32; i += 1) s |= BigInt(raw[32 + i]) << (8n * BigInt(i));
  return { r: { x: R.x, y: R.y }, s };
}

function ensureHolder(bag) {
  if (bag.holderSecret && bag.holderEd) return bag;
  bag.holderSecret = randomBytes(32).toString("hex");
  bag.holderEd = randomBytes(32).toString("hex");
  savePrivate(bag);
  return bag;
}

function writeEvidence(patch) {
  const prior = existsSync(EVIDENCE) ? JSON.parse(readFileSync(EVIDENCE, "utf8")) : {
    profile: "standard",
    network: "preview",
    steps: {},
  };
  prior.steps = { ...prior.steps, ...patch.steps };
  if (patch.reads) prior.reads = patch.reads;
  prior.updated = new Date().toISOString();
  writeFileSync(EVIDENCE, JSON.stringify(prior, null, 2) + "\n");
}

const { Contract, pureCircuits, ledger } = await import(join(ZK, "contract", "index.js"));
const config = previewConfigFromEnv();
const fee = await openWallet(loadSeed(), config, "standard exercise");
const bal = await balances(fee);
log(`NIGHT ${bal.night} Dust ${bal.dust}`);
if (bal.dust === 0n) throw new Error("no Dust. Nothing was sent.");

const bag = ensureHolder(loadPrivate());
if (!bag.address || !bag.pqSecret || !bag.edSeed) throw new Error("standard private file has no deployed account");
if (!bag.minterCurrent) bag.minterCurrent = bag.pqSecret;
const address = bag.address;
const here = bytesOf(address);
const providers = contractProviders(fee, config, ZK, "qvitrn-standard");
if (bag.deployKey) await providers.privateStateProvider.setSigningKey(address, bag.deployKey);
const stored = providers.privateStateProvider.forContract(address);
if (!(await stored.get("standard"))) await stored.set("standard", {});

async function readAccount(account) {
  const read = await providers.publicDataProvider.queryContractState(address);
  if (!read?.contractState?.deserialize) return null;
  const decoded = read.contractState.deserialize({ v9: ContractState });
  const charged = new ocrt.ChargedState(ocrt.StateValue.decode(decoded.data.state.encode()));
  const view = ledger(charged);
  return {
    registered: Boolean(view.keyHash.member(account)),
    key: view.keyHash.member(account) ? hexOf(view.keyHash.lookup(account)) : null,
    cursor: view.cursor.member(account) ? hexOf(view.cursor.lookup(account)) : null,
    balance: view.balances.member(account) ? String(view.balances.lookup(account)) : "0",
    nft: view.nfts.member(pad("std-nft-1")) ? hexOf(view.nfts.lookup(pad("std-nft-1"))) : null,
  };
}

function compiledFor(currentHex, nextHex) {
  const current = bytesOf(currentHex);
  const next = bytesOf(nextHex);
  return CompiledContract.make("QvitrnStandard", Contract).pipe(
    CompiledContract.withWitnesses({
      pqSecret: (context) => [context.privateState, current],
      nextSecret: (context) => [context.privateState, next],
    }),
    CompiledContract.withCompiledFileAssets(ZK),
  );
}

async function unprovenCall(circuitId, args, currentHex, nextHex) {
  const compiled = compiledFor(currentHex, nextHex);
  const made = await createUnprovenCallTx(providers, {
    compiledContract: compiled,
    contractAddress: address,
    privateStateId: "standard",
    circuitId,
    args,
  });
  writeFileSync(UNPROVEN, Buffer.from(made.private.unprovenTx.serialize()), { mode: 0o600 });
  chmodSync(UNPROVEN, 0o600);
}

async function waitIndexed(tx) {
  for (let attempt = 1; attempt <= 24; attempt += 1) {
    const found = await indexerLookup(tx, config.indexer).catch(() => null);
    if (found?.block?.height) return found;
    log(`index ${attempt} waiting`);
    await sleep(10_000);
  }
  throw new Error(`submitted ${tx} but the indexer has not shown it`);
}

const minterAccount = pureCircuits.accountOf(bytesOf(bag.pqSecret));
const holderAccount = pureCircuits.accountOf(bytesOf(bag.holderSecret));
const wanted = STEP || STEPS.find((step) => !bag.exercise?.[step]) || "status";

if (wanted === "status" || PHASE === "status") {
  const minter = await readAccount(minterAccount);
  const holder = await readAccount(holderAccount);
  log(`minter registered ${Boolean(minter?.registered)} balance ${minter?.balance ?? "none"}`);
  log(`holder registered ${Boolean(holder?.registered)} balance ${holder?.balance ?? "none"}`);
  log(`done ${Object.keys(bag.exercise ?? {}).join(",") || "none"}`);
  process.exit(0);
}
if (!STEPS.includes(wanted)) throw new Error(`unknown step ${wanted}`);
if (bag.exercise?.[wanted]) {
  log(`${wanted} already ${bag.exercise[wanted]}`);
  process.exit(0);
}
if (PHASE !== "build" && PHASE !== "submit") throw new Error("phase must be build or submit");

if (PHASE === "submit") {
  const { LedgerTransaction } = await import("@midnightntwrk/midnight-js-types");
  if (!existsSync(UNBOUND)) throw new Error("no proved transaction. Nothing was submitted.");
  const proven = LedgerTransaction.fromBytes("v9", "Unbound", new Uint8Array(readFileSync(UNBOUND)));
  log(`submitting ${wanted}`);
  const finalized = await providers.walletProvider.balanceTx(proven, new Date(Date.now() + 3_600_000));
  const tx = idOf(await providers.midnightProvider.submitTx(finalized));
  log(`submitted ${wanted} ${tx}`);
  const found = await waitIndexed(tx);
  if (wanted !== "register-minter" && wanted !== "register-holder") {
    const after = await readAccount(minterAccount);
    const expectNext = hexOf(pureCircuits.keyOf(here, minterAccount, bytesOf(bag.pendingNext)));
    if (after?.key !== expectNext) throw new Error(`${wanted} indexed but the commitment did not rotate.`);
    if (wanted === "exit" && after?.balance !== "0") {
      throw new Error("exit indexed but the fungible balance was not zero");
    }
    bag.minterCurrent = bag.pendingNext;
    bag.pendingNext = null;
    bag.pendingStep = null;
  }
  bag.exercise = { ...(bag.exercise ?? {}), [wanted]: tx };
  savePrivate(bag);
  writeEvidence({
    steps: { [wanted]: { tx, block: found.block.height, hash: found.hash } },
    reads: {
      minterBalance: (await readAccount(minterAccount))?.balance ?? null,
      holderBalance: (await readAccount(holderAccount))?.balance ?? null,
    },
  });
  log(`${wanted} indexed at block ${found.block.height}`);
  process.exit(0);
}

if (wanted === "register-minter" || wanted === "register-holder") {
  const secretHex = wanted === "register-minter" ? bag.pqSecret : bag.holderSecret;
  const edHex = wanted === "register-minter" ? bag.edSeed : bag.holderEd;
  const account = wanted === "register-minter" ? minterAccount : holderAccount;
  const secret = bytesOf(secretHex);
  const ed = bytesOf(edHex);
  const key = pureCircuits.keyOf(here, account, secret);
  const message = pureCircuits.registerMessage(here, account, key);
  log(`building ${wanted}`);
  await unprovenCall("register", [account, key, sign(message, ed), pointOf(ed)], secretHex, secretHex);
} else {
  const currentHex = bag.minterCurrent;
  const nextHex = bag.pendingStep === wanted && bag.pendingNext ? bag.pendingNext : randomBytes(32).toString("hex");
  const next = bytesOf(nextHex);
  const ed = bytesOf(bag.edSeed);
  const account = minterAccount;
  const chain = pad("midnight-preview");
  const empty = pad("");
  const scheme = pad("ed25519");
  const before = await readAccount(account);
  if (!before?.registered) throw new Error("minter is not registered. Nothing was spent.");
  const expect = hexOf(pureCircuits.keyOf(here, account, bytesOf(currentHex)));
  if (before.key !== expect) throw new Error("chain commitment does not match the current secret. Nothing was spent.");
  const cursor = bytesOf(before.cursor);
  if (wanted === "exit") {
    const held = BigInt(before.balance ?? "0");
    if (held <= 0n) throw new Error("fungible balance is already zero. Nothing was exited.");
    const destination = pad("std-exit-dest");
    const commitment = pad("std-exit-cmt");
    const asset = pad("fungible");
    const token = pad("");
    const scheme = pad("ed25519");
    const chain = pad("midnight-preview");
    const nextKey = pureCircuits.keyOf(here, account, next);
    const intent = pureCircuits.intentOf(
      chain, here, account, asset, token, cursor, commitment, destination,
      pad("exit"), pureCircuits.wordOf(0n), cursor, nextKey, scheme,
    );
    bag.pendingNext = nextHex;
    bag.pendingStep = wanted;
    savePrivate(bag);
    log("building exit");
    await unprovenCall(
      "exit",
      [chain, here, account, destination, commitment, asset, token, nextKey, scheme, sign(intent, ed), pointOf(ed)],
      currentHex,
      nextHex,
    );
    log("exit unproven stored. Wallet is exiting so the prover can use the memory.");
    process.exit(80);
  }
  const ops = {
    issue: { asset: pad("fungible"), token: empty, recipient: empty, data: empty, op: pad("issue"), amount: 25n },
    transfer: { asset: pad("fungible"), token: empty, recipient: holderAccount, data: empty, op: pad("transfer"), amount: 10n },
    "nft-mint": { asset: pad("nft"), token: pad("std-nft-1"), recipient: empty, data: empty, op: pad("nft-mint"), amount: 0n },
    "sft-mint": { asset: pad("sft"), token: pad("std-lot-1"), recipient: empty, data: empty, op: pad("sft-mint"), amount: 4n },
    "data-set": { asset: pad("data"), token: pad("std-record-1"), recipient: empty, data: pad("std-row"), op: pad("data-set"), amount: 0n },
  };
  const row = ops[wanted];
  const nextKey = pureCircuits.keyOf(here, account, next);
  const intent = pureCircuits.intentOf(
    chain, here, account, row.asset, row.token, cursor, row.recipient, row.data, row.op,
    pureCircuits.wordOf(row.amount), cursor, nextKey, scheme,
  );
  bag.pendingNext = nextHex;
  bag.pendingStep = wanted;
  savePrivate(bag);
  log(`building ${wanted}`);
  await unprovenCall(
    "spend",
    [chain, here, account, row.asset, row.token, row.recipient, row.data, row.op, row.amount, nextKey, scheme, sign(intent, ed), pointOf(ed)],
    currentHex,
    nextHex,
  );
}
log(`${wanted} unproven stored. Wallet is exiting so the prover can use the memory.`);
process.exit(80);
