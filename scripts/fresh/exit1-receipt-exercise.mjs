// One indexed exit-1 receipt-keyed call per process.
// Resumes from ~/.qvitrn/exit1-receipt-private.json. Fee wallet is the hybrid-9 Preview wallet.
// Does not print seeds, secrets, or signing keys.
import { existsSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenCallTx } from "@midnightntwrk/midnight-js-contracts";
import { REPO_ROOT } from "../tester/wallet-file.mjs";
import { previewConfigFromEnv } from "../tester/preview.mjs";
import { openWallet, contractProviders, indexerLookup, log, idOf, balances, sleep } from "../tester/midnight.mjs";

const HOME = join(homedir(), ".qvitrn");
const WALLET = join(HOME, "hybrid9-preview.json");
const PRIVATE = join(HOME, "exit1-receipt-private.json");
const ZK = join(REPO_ROOT, "managed", "exit1");
const EVIDENCE = join(REPO_ROOT, "evidence", "exit1-receipt-preview.json");
const UNPROVEN = join(HOME, "exit1-receipt-unproven.bin");
const UNBOUND = join(HOME, "exit1-receipt-unbound.bin");
const KEEL = "faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f";
const PHASE = process.argv[2] || "build";
const STEP = process.argv[3] || "register";
const STEPS = ["register", "bindKeel", "admit"];

function loadSeed() {
  const body = JSON.parse(readFileSync(WALLET, "utf8"));
  if (body.network !== "preview") throw new Error("REFUSED: wallet is not preview");
  return String(body.seed).trim().toLowerCase();
}

function loadPrivate() {
  const body = JSON.parse(readFileSync(PRIVATE, "utf8"));
  if (body.network !== "preview") throw new Error("REFUSED: exit-1 private is not preview");
  if (!body.address || !body.minterSecret || !body.nextSecret) throw new Error("exit-1 private file is incomplete");
  return body;
}

function savePrivate(body) {
  writeFileSync(PRIVATE, JSON.stringify(body, null, 2), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
}

function hexOf(bytes) {
  return Buffer.from(bytes).toString("hex");
}

function bytesOf(hex) {
  return Uint8Array.from(Buffer.from(hex, "hex"));
}

function writeEvidence(patch) {
  const prior = existsSync(EVIDENCE) ? JSON.parse(readFileSync(EVIDENCE, "utf8")) : {};
  const next = { ...prior, ...patch };
  next.updated = new Date().toISOString();
  writeFileSync(EVIDENCE, JSON.stringify(next, null, 2) + "\n");
}

const { Contract, pureCircuits } = await import(join(ZK, "contract", "index.js"));
const config = previewConfigFromEnv();
const fee = await openWallet(loadSeed(), config, "exit-1 receipt exercise");
const bal = await balances(fee);
log(`NIGHT ${bal.night} Dust ${bal.dust}`);
if (bal.dust === 0n) throw new Error("no Dust. Nothing was sent.");

const bag = loadPrivate();
const address = bag.address;
const minterSecret = bytesOf(bag.minterSecret);
const nextSecret = bytesOf(bag.nextSecret);
const minterAccount = pureCircuits.accountOf(minterSecret);
const providers = contractProviders(fee, config, ZK, "qvitrn-exit1-receipt");
if (bag.deployKey) await providers.privateStateProvider.setSigningKey(address, bag.deployKey);
const stored = providers.privateStateProvider.forContract(address);
if (!(await stored.get("exit1"))) await stored.set("exit1", {});

function compiledFor() {
  return CompiledContract.make("QvitrnExit1", Contract).pipe(
    CompiledContract.withWitnesses({
      pqSecret: (context) => [context.privateState, minterSecret],
      nextSecret: (context) => [context.privateState, nextSecret],
    }),
    CompiledContract.withCompiledFileAssets(ZK),
  );
}

async function unprovenCall(circuitId, args) {
  const made = await createUnprovenCallTx(providers, {
    compiledContract: compiledFor(),
    contractAddress: address,
    privateStateId: "exit1",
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

if (!STEPS.includes(STEP)) throw new Error(`unknown step ${STEP}`);
if (PHASE !== "build" && PHASE !== "submit") throw new Error("phase must be build or submit");

if (PHASE === "submit") {
  const { LedgerTransaction } = await import("@midnightntwrk/midnight-js-types");
  if (!existsSync(UNBOUND)) throw new Error("no proved transaction. Nothing was submitted.");
  const proven = LedgerTransaction.fromBytes("v9", "Unbound", new Uint8Array(readFileSync(UNBOUND)));
  log(`submitting ${STEP}`);
  const finalized = await providers.walletProvider.balanceTx(proven, new Date(Date.now() + 3_600_000));
  const tx = idOf(await providers.midnightProvider.submitTx(finalized));
  log(`submitted ${STEP} ${tx}`);
  const found = await waitIndexed(tx);
  const patch = STEP === "register"
    ? { registerTx: tx, registerBlock: found.block.height, registerHash: found.hash }
    : STEP === "bindKeel"
      ? { bindTx: tx, bindBlock: found.block.height, bindHash: found.hash, keelDigest: KEEL }
      : { admitTx: tx, admitBlock: found.block.height, admitHash: found.hash, admitReceipt: admitReceiptOf() };
  writeEvidence(patch);
  log(`${STEP} indexed at block ${found.block.height}`);
  process.exit(0);
}

function admitArgs() {
  // Public receipt fields. Not a hybrid-7 exit. The circuit stores the id and moves no value.
  const destination = bytesOf("11".repeat(32));
  const commitment = bytesOf("22".repeat(32));
  const asset = bytesOf("33".repeat(32));
  const tokenId = bytesOf("44".repeat(32));
  return { destination, commitment, asset, tokenId };
}
function admitReceiptOf() {
  const a = admitArgs();
  return hexOf(pureCircuits.admitId(minterAccount, a.destination, a.commitment, a.asset, a.tokenId));
}
if (STEP === "register") {
  const key = pureCircuits.keyOf(bytesOf(address), minterAccount, minterSecret);
  log("building register");
  await unprovenCall("register", [minterAccount, key]);
} else if (STEP === "bindKeel") {
  log("building bindKeel");
  await unprovenCall("bindKeel", [bytesOf(KEEL)]);
} else {
  const a = admitArgs();
  log("building admit");
  log(`receipt ${admitReceiptOf()}`);
  await unprovenCall("admit", [minterAccount, a.destination, a.commitment, a.asset, a.tokenId]);
}
log(`${STEP} unproven stored. Wallet is exiting so the prover can use the memory.`);
process.exit(80);
