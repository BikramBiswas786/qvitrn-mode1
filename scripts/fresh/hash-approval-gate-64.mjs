// 64-bit hash-approval-gate. Contract-level capacity test. Not a committee.
// Does not print seeds, Lamport preimages, or signing keys.
// Proving the approve circuit is done on a runner. This host is 4 GiB.
import { existsSync, readFileSync, writeFileSync, chmodSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenCallTx, createUnprovenDeployTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { REPO_ROOT } from "../tester/wallet-file.mjs";
import { previewConfigFromEnv } from "../tester/preview.mjs";
import { openWallet, contractProviders, indexerLookup, log, idOf, sleep, balances, registerForDust, waitForDust } from "../tester/midnight.mjs";

const HOME = join(homedir(), ".qvitrn");
const WALLET = join(HOME, "hybrid9-preview.json");
const PRIVATE = join(HOME, "hash-approval-gate-64.json");
const ZK = join(REPO_ROOT, "managed", "hash-approval-gate-64");
const EVIDENCE = join(REPO_ROOT, "evidence", "hash-approval-gate-64.json");
const PHASE = process.argv[2] || "init";
const BITS = 64;

function hexOf(bytes) { return Buffer.from(bytes).toString("hex"); }
function bytesOf(hex) { return Uint8Array.from(Buffer.from(hex, "hex")); }
function vec(hexes) { return hexes.map(bytesOf); }
function savePrivate(body) {
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  writeFileSync(PRIVATE, JSON.stringify(body), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
}
function loadPrivate() {
  const body = JSON.parse(readFileSync(PRIVATE, "utf8"));
  if (body.network !== "preview" || body.bits !== BITS) throw new Error("REFUSED: gate file is not the 64-bit preview record");
  return body;
}
function writeEvidence(patch) {
  const prior = existsSync(EVIDENCE) ? JSON.parse(readFileSync(EVIDENCE, "utf8")) : {};
  writeFileSync(EVIDENCE, JSON.stringify({
    ...prior,
    ...patch,
    kind: "hash-approval-gate",
    bits: BITS,
    not_claimed: [
      "not a committee",
      "cannot authorize VerifierKeyInsert",
      "64 bits is a capacity test, not a security level",
      "Compact proof is an elliptic-curve zk-SNARK",
      "not end-to-end post-quantum",
      "not audited",
      "not mainnet",
    ],
    updated: new Date().toISOString(),
  }, null, 2) + "\n");
}
function freshKey() {
  const sk0 = [], sk1 = [], pk0 = [], pk1 = [];
  for (let i = 0; i < BITS; i += 1) {
    const a = randomBytes(32), b = randomBytes(32);
    sk0.push(hexOf(a)); sk1.push(hexOf(b));
    pk0.push(hexOf(keccak_256(a))); pk1.push(hexOf(keccak_256(b)));
  }
  return { sk0, sk1, pk0, pk1 };
}
function bitsOf(digest) {
  const bits = [];
  for (let i = 0; i < BITS; i += 1) bits.push((digest[Math.floor(i / 8)] >> (7 - (i % 8))) & 1);
  return bits;
}
function signatureFor(sk0, sk1, digest) {
  return bitsOf(digest).map((bit, i) => bytesOf(bit === 0 ? sk0[i] : sk1[i]));
}

const { pureCircuits, Contract } = await import(join(ZK, "contract", "index.js"));
const config = previewConfigFromEnv();

if (PHASE === "init") {
  if (existsSync(PRIVATE)) { log("64-bit gate record already exists"); process.exit(0); }
  const current = freshKey();
  const next = freshKey();
  const root = pureCircuits.keyCommit(vec(current.pk0), vec(current.pk1));
  const nextCommit = pureCircuits.keyCommit(vec(next.pk0), vec(next.pk1));
  savePrivate({
    network: "preview", bits: BITS, address: null, deployKey: null,
    action: hexOf(randomBytes(32)), root: hexOf(root), nextCommit: hexOf(nextCommit),
    ...current, nextSk0: next.sk0, nextSk1: next.sk1, nextPk0: next.pk0, nextPk1: next.pk1,
  });
  writeEvidence({ status: "keys-local" });
  log("64-bit gate record written. No key material printed.");
  process.exit(0);
}

function loadSeed() {
  const body = JSON.parse(readFileSync(WALLET, "utf8"));
  if (body.network !== "preview") throw new Error("REFUSED: wallet is not preview");
  return String(body.seed).trim().toLowerCase();
}
const fee = await openWallet(loadSeed(), config, "hash-gate-64");
const bal = await balances(fee);
log(`NIGHT ${bal.night} Dust ${bal.dust}`);
if (bal.night === 0n) throw new Error("fee wallet has no NIGHT. Nothing was deployed.");
if (bal.dust === 0n) {
  log("registering NIGHT for Dust");
  await registerForDust(fee);
  if (!(await waitForDust(fee, 1n, 25 * 60_000))) throw new Error("Dust was not generated. Nothing was deployed.");
  log("Dust is available");
}
const bag = loadPrivate();
const providers = contractProviders(fee, config, ZK, "qvitrn-hash-gate-64");
function compiled() {
  return CompiledContract.make("QvitrnHashApprovalGate64", Contract).pipe(
    CompiledContract.withWitnesses({}),
    CompiledContract.withCompiledFileAssets(ZK),
  );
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
if (PHASE === "deploy") {
  if (bag.address) { log(`already deployed ${bag.address.slice(0, 8)}`); process.exit(0); }
  const made = await createUnprovenDeployTx(providers, {
    compiledContract: compiled(), privateStateId: "gate64", initialPrivateState: {}, args: [bytesOf(bag.root)],
  });
  bag.address = made.public.contractAddress;
  bag.deployKey = made.private.signingKey;
  savePrivate(bag);
  await providers.privateStateProvider.setSigningKey(bag.address, bag.deployKey);
  const sent = await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx });
  bag.deployTx = idOf(sent);
  savePrivate(bag);
  const found = await waitIndexed(bag.deployTx);
  writeEvidence({ address: bag.address, deployTx: bag.deployTx, deployBlock: found.block.height, status: "deployed" });
  log(`deploy indexed at block ${found.block.height}`);
  process.exit(0);
}
if (!bag.address) throw new Error("not deployed");
if (bag.deployKey) await providers.privateStateProvider.setSigningKey(bag.address, bag.deployKey);
const stored = providers.privateStateProvider.forContract(bag.address);
if (!(await stored.get("gate64"))) await stored.set("gate64", {});
async function unprovenCall(args, path) {
  const made = await createUnprovenCallTx(providers, {
    compiledContract: compiled(), contractAddress: bag.address, privateStateId: "gate64", circuitId: "approve", args,
  });
  writeFileSync(path, Buffer.from(made.private.unprovenTx.serialize()), { mode: 0o600 });
  chmodSync(path, 0o600);
  log(`unproven ${made.private.unprovenTx.serialize().length} bytes`);
}
if (PHASE === "build-approve") {
  const action = bytesOf(bag.action);
  const nxt = bytesOf(bag.nextCommit);
  const digest = pureCircuits.actionDigest(action, nxt);
  const sig = signatureFor(bag.sk0, bag.sk1, digest);
  await unprovenCall([action, vec(bag.pk0), vec(bag.pk1), sig, nxt], join(HOME, "gate64-approve-unproven.bin"));
  process.exit(0);
}

async function expectRefuse(label, args) {
  try {
    await unprovenCall(args, join(HOME, `gate64-${label}-unproven.bin`));
    writeEvidence({ [label]: "unexpected-built", [`${label}Layer`]: "a proof input was written" });
    throw new Error(`${label} built an unproven call`);
  } catch (error) {
    const text = String(error?.message || error);
    if (text.includes("unexpected-built") || text.includes("built an unproven")) throw error;
    writeEvidence({
      [label]: "refused",
      [`${label}Error`]: text.slice(0, 400),
      [`${label}Layer`]: "before a proof exists",
    });
    log(`${label} refused before a proof`);
  }
}

if (PHASE === "build-wrong") {
  const action = bytesOf(randomBytes(32).toString("hex"));
  const nxt = bytesOf(randomBytes(32).toString("hex"));
  const digest = pureCircuits.actionDigest(action, nxt);
  const sig = signatureFor(bag.nextSk0, bag.nextSk1, digest);
  sig[0] = randomBytes(32);
  await expectRefuse("wrongSignature", [action, vec(bag.nextPk0), vec(bag.nextPk1), sig, nxt]);
  process.exit(0);
}
if (PHASE === "build-tamper") {
  const action = bytesOf(bag.action);
  const nxt = bytesOf(bag.nextCommit);
  const digest = pureCircuits.actionDigest(action, nxt);
  const sig = signatureFor(bag.sk0, bag.sk1, digest);
  const flipped = Uint8Array.from(action);
  flipped[0] ^= 0x80;
  await expectRefuse("tamperBit0", [flipped, vec(bag.pk0), vec(bag.pk1), sig, nxt]);
  process.exit(0);
}
if (PHASE === "build-late") {
  const action = bytesOf(randomBytes(32).toString("hex"));
  const nxt = bytesOf(randomBytes(32).toString("hex"));
  const digest = pureCircuits.actionDigest(action, nxt);
  const sig = signatureFor(bag.nextSk0, bag.nextSk1, digest);
  sig[63] = randomBytes(32);
  await expectRefuse("tamperLateBit", [action, vec(bag.nextPk0), vec(bag.nextPk1), sig, nxt]);
  process.exit(0);
}
if (PHASE === "build-reuse") {
  const action = bytesOf(randomBytes(32).toString("hex"));
  const nxt = bytesOf(bag.root);
  await expectRefuse("keyReuse", [action, vec(bag.pk0), vec(bag.pk1), signatureFor(bag.sk0, bag.sk1, pureCircuits.actionDigest(action, nxt)), nxt]);
  process.exit(0);
}

if (PHASE === "submit-approve" || PHASE === "submit-replay") {
  const { LedgerTransaction } = await import("@midnightntwrk/midnight-js-types");
  const provenPath = process.argv[3] || join(HOME, "gate64-approve-proven.bin");
  if (!existsSync(provenPath)) throw new Error("no proved transaction");
  const proven = LedgerTransaction.fromBytes("v9", "Unbound", new Uint8Array(readFileSync(provenPath)));
  try {
    const finalized = await providers.walletProvider.balanceTx(proven, new Date(Date.now() + 3_600_000));
    const tx = idOf(await providers.midnightProvider.submitTx(finalized));
    if (PHASE === "submit-replay") {
      writeEvidence({ replayTx: tx, replayResult: "accepted-unexpected" });
      throw new Error(`replay was accepted ${tx}`);
    }
    const found = await waitIndexed(tx);
    bag.approveTx = tx;
    savePrivate(bag);
    writeEvidence({
      approveTx: tx,
      approveBlock: found.block.height,
      nextCommit: bag.nextCommit,
      status: "approve-indexed",
    });
    log(`approve indexed at block ${found.block.height}`);
    process.exit(0);
  } catch (error) {
    const parts = [];
    let cur = error;
    for (let i = 0; i < 6 && cur; i += 1) {
      parts.push(cur instanceof Error ? cur.message : String(cur));
      cur = cur.cause;
    }
    const text = parts.join(" | ");
    if (PHASE === "submit-replay" && (text.includes("244") || text.includes("IntentAlreadyExists") || text.includes("Replay"))) {
      writeEvidence({ replay: "refused", replayResult: "refused", replayError: text.slice(0, 400), replayCode: text.includes("244") ? "244" : "UNKNOWN", replayLayer: "node" });
      log("replay refused");
      process.exit(0);
    }
    throw error;
  }
}

throw new Error(`unknown phase ${PHASE}`);
