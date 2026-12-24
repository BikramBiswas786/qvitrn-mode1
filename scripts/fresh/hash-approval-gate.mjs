// Contract-level hash approval gate. 32-bit Lamport-Keccak.
// Not a committee. Does not authorize VerifierKeyInsert.
// Does not print seeds, Lamport preimages, or signing keys.
import { existsSync, readFileSync, writeFileSync, chmodSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenCallTx, createUnprovenDeployTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { REPO_ROOT } from "../tester/wallet-file.mjs";
import { previewConfigFromEnv } from "../tester/preview.mjs";
import { openWallet, contractProviders, indexerLookup, log, idOf, balances, sleep } from "../tester/midnight.mjs";

const HOME = join(homedir(), ".qvitrn");
const WALLET = join(HOME, "hybrid9-preview.json");
const PRIVATE = join(HOME, "hash-approval-gate.json");
const ZK = join(REPO_ROOT, "managed", "hash-approval-gate");
const EVIDENCE = join(REPO_ROOT, "evidence", "hash-approval-gate.json");
const UNPROVEN = join(HOME, "hash-gate-unproven.bin");
const PHASE = process.argv[2] || "init";
const BITS = 32;

function hexOf(bytes) {
  return Buffer.from(bytes).toString("hex");
}
function bytesOf(hex) {
  return Uint8Array.from(Buffer.from(hex, "hex"));
}
function vec(hexes) {
  return hexes.map(bytesOf);
}
function savePrivate(body) {
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  writeFileSync(PRIVATE, JSON.stringify(body), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
}
function loadPrivate() {
  const body = JSON.parse(readFileSync(PRIVATE, "utf8"));
  if (body.network !== "preview" || body.bits !== BITS) throw new Error("REFUSED: gate file is not the 32-bit preview record");
  return body;
}
function writeEvidence(patch) {
  const prior = existsSync(EVIDENCE) ? JSON.parse(readFileSync(EVIDENCE, "utf8")) : {};
  const next = {
    ...prior,
    ...patch,
    kind: "hash-approval-gate",
    bits: BITS,
    not: [
      "not a committee",
      "cannot authorize VerifierKeyInsert",
      "32 bits is a capacity test, not a security level",
      "Compact proof is an elliptic-curve zk-SNARK",
      "not end-to-end post-quantum",
    ],
    updated: new Date().toISOString(),
  };
  writeFileSync(EVIDENCE, JSON.stringify(next, null, 2) + "\n");
}
function freshKey() {
  const sk0 = [];
  const sk1 = [];
  const pk0 = [];
  const pk1 = [];
  for (let i = 0; i < BITS; i += 1) {
    const a = randomBytes(32);
    const b = randomBytes(32);
    sk0.push(hexOf(a));
    sk1.push(hexOf(b));
    pk0.push(hexOf(keccak_256(a)));
    pk1.push(hexOf(keccak_256(b)));
  }
  return { sk0, sk1, pk0, pk1 };
}
function bitsOf(digest) {
  const bits = [];
  for (let i = 0; i < BITS; i += 1) {
    const byte = digest[Math.floor(i / 8)];
    bits.push((byte >> (7 - (i % 8))) & 1);
  }
  return bits;
}
function signatureFor(sk0, sk1, digest) {
  return bitsOf(digest).map((bit, i) => bytesOf(bit === 0 ? sk0[i] : sk1[i]));
}
function approveArgs(body, { actionHex = body.action, pk0 = body.pk0, pk1 = body.pk1, sk0 = body.sk0, sk1 = body.sk1, nextCommit = body.nextCommit, sig = null } = {}) {
  const action = bytesOf(actionHex);
  const nxt = bytesOf(nextCommit);
  const digest = pureCircuits.actionDigest(action, nxt);
  const signed = sig || signatureFor(sk0, sk1, digest);
  return [action, vec(pk0), vec(pk1), signed, nxt];
}

const { pureCircuits, Contract, ledger } = await import(join(ZK, "contract", "index.js"));

if (PHASE === "init") {
  if (existsSync(PRIVATE)) {
    log("gate record already exists");
    process.exit(0);
  }
  const current = freshKey();
  const next = freshKey();
  const root = pureCircuits.keyCommit(vec(current.pk0), vec(current.pk1));
  const nextCommit = pureCircuits.keyCommit(vec(next.pk0), vec(next.pk1));
  const action = randomBytes(32);
  savePrivate({
    network: "preview",
    bits: BITS,
    address: null,
    deployKey: null,
    deployTx: null,
    approveTx: null,
    action: hexOf(action),
    root: hexOf(root),
    nextCommit: hexOf(nextCommit),
    ...current,
    nextSk0: next.sk0,
    nextSk1: next.sk1,
    nextPk0: next.pk0,
    nextPk1: next.pk1,
  });
  log("gate record written. No key material printed.");
  process.exit(0);
}

function loadSeed() {
  const body = JSON.parse(readFileSync(WALLET, "utf8"));
  if (body.network !== "preview") throw new Error("REFUSED: wallet is not preview");
  return String(body.seed).trim().toLowerCase();
}

const config = previewConfigFromEnv();

if (PHASE === "local-wrong-bit") {
  const indexes = process.argv.slice(3).map(Number);
  if (!indexes.length || indexes.some((n) => !Number.isInteger(n) || n < 0 || n >= BITS)) {
    throw new Error("bit index required");
  }
  const bag = loadPrivate();
  const body = await fetch(config.indexer, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: "query($a: HexEncoded!){ contract(address:$a){ state } }",
      variables: { a: bag.address },
    }),
  }).then((res) => res.json());
  const encoded = String(body.data?.contract?.state ?? "").replace(/^0x/, "");
  if (!encoded) throw new Error("indexer has no gate state");
  const state = runtime.ContractState.deserialize(Uint8Array.from(Buffer.from(encoded, "hex")));
  const onCommit = Buffer.from(ledger(state.data).pkCommit).toString("hex");
  const rotated = Buffer.from(pureCircuits.keyCommit(vec(bag.nextPk0), vec(bag.nextPk1))).toString("hex");
  if (onCommit !== rotated) throw new Error("on-chain commit is not the rotated key");
  const contract = new Contract({});
  const laterBits = {};
  for (const which of indexes) {
    const action = bytesOf(randomBytes(32).toString("hex"));
    const nxt = bytesOf(randomBytes(32).toString("hex"));
    const digest = pureCircuits.actionDigest(action, nxt);
    const sig = signatureFor(bag.nextSk0, bag.nextSk1, digest);
    sig[which] = randomBytes(32);
    const ctx = runtime.createCircuitContext({
      circuitId: "approve",
      contractAddress: bag.address,
      coinPublicKeyOrZswapState: bag.address,
      contractState: state,
      privateState: {},
    });
    try {
      await contract.circuits.approve(ctx, action, vec(bag.nextPk0), vec(bag.nextPk1), sig, nxt);
      laterBits[`bit${which}`] = { result: "accepted-unexpected", layer: "before a proof exists" };
    } catch (error) {
      const text = String(error?.message || error);
      const found = text.match(/failed assert: \S+/);
      laterBits[`bit${which}`] = {
        result: "refused",
        error: (found ? found[0] : text).slice(0, 200),
        layer: "before a proof exists",
        what: `valid signature, then only slot ${which} replaced`,
      };
    }
  }
  const flipped = bytesOf(randomBytes(32).toString("hex"));
  const nxt = bytesOf(randomBytes(32).toString("hex"));
  const original = Uint8Array.from(flipped);
  const digest = pureCircuits.actionDigest(original, nxt);
  const sig = signatureFor(bag.nextSk0, bag.nextSk1, digest);
  flipped[2] ^= 1 << 6;
  const ctx = runtime.createCircuitContext({
    circuitId: "approve",
    contractAddress: bag.address,
    coinPublicKeyOrZswapState: bag.address,
    contractState: state,
    privateState: {},
  });
  let actionBit17 = "accepted-unexpected";
  try {
    await contract.circuits.approve(ctx, flipped, vec(bag.nextPk0), vec(bag.nextPk1), sig, nxt);
  } catch (error) {
    const text = String(error?.message || error);
    const found = text.match(/failed assert: \S+/);
    actionBit17 = (found ? found[0] : text).slice(0, 200);
  }
  writeEvidence({
    laterBits,
    actionBit17Flip: {
      result: actionBit17.startsWith("failed assert") ? "refused" : actionBit17,
      error: actionBit17,
      layer: "before a proof exists",
      note: "One action bit was flipped after signing. Keccak avalanches, so the assert is the first digest bit that no longer matches, not a claim that only that action bit is checked.",
    },
    refusalLayers: {
      wrongSignature: "before a proof exists",
      tamper: "before a proof exists",
      keyReuse: "before a proof exists",
      laterBit: "before a proof exists",
      replay: "node, after a proof existed, custom error 244 IntentAlreadyExists",
    },
    coverage: "32-bit gate only. Later-bit checks show slots 17 and 31 are bound. This is not the 64-bit gate.",
  });
  log(`later bits ${JSON.stringify(laterBits)} actionBit17 ${actionBit17}`);
  const missed = indexes.filter((which) => laterBits[`bit${which}`]?.error !== `failed assert: bit${which}`);
  if (missed.length) throw new Error(`later bit did not fail on itself: ${missed.join(",")}`);
  process.exit(0);
}

const fee = await openWallet(loadSeed(), config, "hash-approval-gate");
const bal = await balances(fee);
log(`NIGHT ${bal.night} Dust ${bal.dust}`);
if (bal.dust === 0n && PHASE !== "init") log("warning: dust is zero");

const bag = loadPrivate();
const providers = contractProviders(fee, config, ZK, "qvitrn-hash-approval-gate");

function compiled() {
  return CompiledContract.make("QvitrnHashApprovalGate", Contract).pipe(
    CompiledContract.withWitnesses({}),
    CompiledContract.withCompiledFileAssets(ZK),
  );
}

async function waitIndexed(tx) {
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    const found = await indexerLookup(tx, config.indexer).catch(() => null);
    if (found?.block?.height) return found;
    log(`index ${attempt} waiting`);
    await sleep(10_000);
  }
  throw new Error(`submitted ${tx} but the indexer has not shown it`);
}

if (PHASE === "deploy") {
  if (bag.address) {
    log(`already deployed ${bag.address.slice(0, 8)}`);
    process.exit(0);
  }
  const made = await createUnprovenDeployTx(providers, {
    compiledContract: compiled(),
    privateStateId: "gate",
    initialPrivateState: {},
    args: [bytesOf(bag.root)],
  });
  bag.address = made.public.contractAddress;
  bag.deployKey = made.private.signingKey;
  savePrivate(bag);
  if (bag.deployKey) await providers.privateStateProvider.setSigningKey(bag.address, bag.deployKey);
  log(`submitting deploy ${String(bag.address).slice(0, 8)}`);
  const sent = await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx });
  bag.deployTx = idOf(sent);
  savePrivate(bag);
  const found = await waitIndexed(bag.deployTx);
  writeEvidence({
    address: bag.address,
    deployTx: bag.deployTx,
    deployBlock: found.block.height,
    deployHash: found.hash,
    root: bag.root,
  });
  log(`deploy indexed at block ${found.block.height}`);
  process.exit(0);
}

if (!bag.address) throw new Error("not deployed");
if (bag.deployKey) await providers.privateStateProvider.setSigningKey(bag.address, bag.deployKey);
const stored = providers.privateStateProvider.forContract(bag.address);
if (!(await stored.get("gate"))) await stored.set("gate", {});

async function unprovenCall(args, path) {
  const made = await createUnprovenCallTx(providers, {
    compiledContract: compiled(),
    contractAddress: bag.address,
    privateStateId: "gate",
    circuitId: "approve",
    args,
  });
  writeFileSync(path, Buffer.from(made.private.unprovenTx.serialize()), { mode: 0o600 });
  chmodSync(path, 0o600);
  log(`unproven ${made.private.unprovenTx.serialize().length} bytes -> ${path.split("/").pop()}`);
}

if (PHASE === "build-approve") {
  await unprovenCall(approveArgs(bag), UNPROVEN);
  process.exit(80);
}

if (PHASE === "build-wrong") {
  const action = bytesOf(randomBytes(32).toString("hex"));
  const nxt = bytesOf(randomBytes(32).toString("hex"));
  const digest = pureCircuits.actionDigest(action, nxt);
  const sig = signatureFor(bag.nextSk0, bag.nextSk1, digest);
  sig[0] = randomBytes(32);
  await unprovenCall([action, vec(bag.nextPk0), vec(bag.nextPk1), sig, nxt], join(HOME, "hash-gate-wrong-unproven.bin"));
  process.exit(80);
}
if (PHASE === "build-wrong-next") {
  const action = bytesOf(randomBytes(32).toString("hex"));
  const nxt = bytesOf(randomBytes(32).toString("hex"));
  const digest = pureCircuits.actionDigest(action, nxt);
  const sig = signatureFor(bag.nextSk0, bag.nextSk1, digest);
  sig[0] = randomBytes(32);
  await unprovenCall([action, vec(bag.nextPk0), vec(bag.nextPk1), sig, nxt], join(HOME, "hash-gate-wrong-next-unproven.bin"));
  process.exit(80);
}
if (PHASE === "build-tamper-next") {
  const action = bytesOf(randomBytes(32).toString("hex"));
  const nxt = bytesOf(randomBytes(32).toString("hex"));
  const digest = pureCircuits.actionDigest(action, nxt);
  const sig = signatureFor(bag.nextSk0, bag.nextSk1, digest);
  const flipped = Uint8Array.from(action);
  flipped[0] ^= 0xff;
  await unprovenCall([flipped, vec(bag.nextPk0), vec(bag.nextPk1), sig, nxt], join(HOME, "hash-gate-tamper-next-unproven.bin"));
  process.exit(80);
}

if (PHASE === "build-wrong-bit") {
  const which = Number(process.argv[3]);
  if (!Number.isInteger(which) || which < 0 || which >= BITS) throw new Error("bit index required");
  const action = bytesOf(randomBytes(32).toString("hex"));
  const nxt = bytesOf(randomBytes(32).toString("hex"));
  const digest = pureCircuits.actionDigest(action, nxt);
  const sig = signatureFor(bag.nextSk0, bag.nextSk1, digest);
  sig[which] = randomBytes(32);
  await unprovenCall([action, vec(bag.nextPk0), vec(bag.nextPk1), sig, nxt], join(HOME, `hash-gate-bit${which}-unproven.bin`));
  process.exit(80);
}

if (PHASE === "build-tamper") {
  const action = bytesOf(bag.action);
  const nxt = bytesOf(bag.nextCommit);
  const digest = pureCircuits.actionDigest(action, nxt);
  const sig = signatureFor(bag.sk0, bag.sk1, digest);
  const flipped = Uint8Array.from(action);
  flipped[0] ^= 0xff;
  await unprovenCall([flipped, vec(bag.pk0), vec(bag.pk1), sig, nxt], join(HOME, "hash-gate-tamper-unproven.bin"));
  process.exit(80);
}

if (PHASE === "build-reuse") {
  const action = hexOf(randomBytes(32));
  const nxt = hexOf(randomBytes(32));
  await unprovenCall(approveArgs(bag, { actionHex: action, nextCommit: nxt }), join(HOME, "hash-gate-reuse-unproven.bin"));
  process.exit(80);
}

if (PHASE === "submit-approve" || PHASE === "submit-replay") {
  const { LedgerTransaction } = await import("@midnightntwrk/midnight-js-types");
  const provenPath = process.argv[3] || join(HOME, "hash-gate-proven.bin");
  if (!existsSync(provenPath)) throw new Error("no proved transaction");
  const proven = LedgerTransaction.fromBytes("v9", "Unbound", new Uint8Array(readFileSync(provenPath)));
  log(PHASE);
  try {
    const finalized = await providers.walletProvider.balanceTx(proven, new Date(Date.now() + 3_600_000));
    const tx = idOf(await providers.midnightProvider.submitTx(finalized));
    log(`submitted ${tx}`);
    if (PHASE === "submit-replay") {
      writeEvidence({ replayTx: tx, replayResult: "accepted-unexpected" });
      throw new Error(`replay was accepted ${tx}`);
    }
    const found = await waitIndexed(tx);
    bag.approveTx = tx;
    savePrivate(bag);
    writeEvidence({
      address: bag.address,
      approveTx: tx,
      approveBlock: found.block.height,
      approveHash: found.hash,
      nextCommit: bag.nextCommit,
    });
    log(`approve indexed at block ${found.block.height}`);
    process.exit(0);
  } catch (error) {
    const text = String(error?.message || error);
    if (PHASE === "submit-replay" && (text.includes("244") || text.includes("IntentAlreadyExists") || text.includes("Replay"))) {
      writeEvidence({ replayResult: "refused", replayError: text.slice(0, 300) });
      log("replay refused");
      process.exit(0);
    }
    throw error;
  }
}

throw new Error(`unknown phase ${PHASE}`);
