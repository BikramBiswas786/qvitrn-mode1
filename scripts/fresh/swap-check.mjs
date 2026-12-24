// Different-check verifier swap on a fresh Preview contract.
// Deploy an Ed25519 pay, hand it to a Schnorr 2-of-3, then insert the
// Keccak pay verifier under the same circuit name. Committee stays Schnorr.
// Does not print seeds, preimages, or signing keys. Does not touch hybrid-7
// 96da9258 or hybrid-9. Committee keys remain classical Schnorr. Not mainnet.
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { ed25519 } from "@noble/curves/ed25519.js";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenCallTx, createUnprovenDeployTx, submitCallTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { NodeZkConfigProvider } from "@midnightntwrk/midnight-js-node-zk-config-provider";
import { httpClientProofProvider } from "@midnightntwrk/midnight-js-http-client-proof-provider";
import * as ledger from "@midnightntwrk/ledger-v9";
import { LedgerTransaction } from "@midnightntwrk/midnight-js-types";
import { openWallet, contractProviders, indexerLookup, log, idOf, sleep, balances, registerForDust, waitForDust } from "../tester/midnight.mjs";
import { previewConfigFromEnv, assertLocalProofServer } from "../tester/preview.mjs";
import { authorityOf } from "../tester/authority.mjs";
import { buildReplaceUpdate, committeeAuthority, circuitVerifierDigests, safeError } from "../committee/handoff.mjs";
import { REPO_ROOT } from "../tester/wallet-file.mjs";

const HOME = join(homedir(), ".qvitrn");
const CASE = process.env.QVITRN_CASE === "refusal" ? "refusal" : "swap";
const PRIVATE = join(HOME, CASE === "refusal" ? "old-circuit-refusal.json" : "swap-check.json");
const EVIDENCE = join(REPO_ROOT, "evidence", CASE === "refusal" ? "old-circuit-node-refusal.json" : "different-check-swap.json");
const ED_DIR = process.env.QVITRN_ED_DIR || join(REPO_ROOT, "managed", "swap-ed");
const HASH_DIR = process.env.QVITRN_HASH_DIR || join(REPO_ROOT, "managed", "swap-hash");
const config = previewConfigFromEnv();
const PHASE = process.argv[2] || "run";
const ED_UNPROVEN = join(HOME, CASE === "refusal" ? "refusal-ed-unproven.bin" : "swap-ed-unproven.bin");
const ED_PROVEN = join(HOME, CASE === "refusal" ? "refusal-ed-proven.bin" : "swap-ed-proven.bin");
const OLD_UNPROVEN = join(HOME, CASE === "refusal" ? "refusal-second-unproven.bin" : "swap-old-unproven.bin");
const OLD_PROVEN = join(HOME, CASE === "refusal" ? "refusal-second-proven.bin" : "swap-old-proven.bin");
const HASH_UNPROVEN = join(HOME, CASE === "refusal" ? "refusal-hash-unproven.bin" : "swap-hash-unproven.bin");
const HASH_PROVEN = join(HOME, CASE === "refusal" ? "refusal-hash-proven.bin" : "swap-hash-proven.bin");

function hexOf(bytes) {
  return Buffer.from(bytes).toString("hex");
}
function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}
function load() {
  if (!existsSync(PRIVATE)) return { network: "preview" };
  const body = JSON.parse(readFileSync(PRIVATE, "utf8"));
  if (body.network !== "preview") throw new Error("REFUSED: swap file is not preview");
  return body;
}
function save(body) {
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  writeFileSync(PRIVATE, JSON.stringify(body), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
}
function writeEvidence(patch) {
  const prior = existsSync(EVIDENCE) ? JSON.parse(readFileSync(EVIDENCE, "utf8")) : {};
  const next = {
    ...prior,
    ...patch,
    kind: CASE === "refusal" ? "old-circuit-node-refusal" : "different-check-verifier-swap",
    not: [
      "committee keys remain classical Schnorr",
      "committee keys remain classical Schnorr",
      "not end-to-end post-quantum",
      "not an edit of hybrid-7 96da9258",
      "not mainnet",
    ],
    updated: new Date().toISOString(),
  };
  writeFileSync(EVIDENCE, JSON.stringify(next, null, 2));
}
function signCommit(message, seed) {
  const raw = ed25519.sign(message, seed);
  const R = ed25519.Point.fromHex(raw.slice(0, 32));
  let s = 0n;
  for (let i = 0; i < 32; i += 1) s |= BigInt(raw[32 + i]) << (8n * BigInt(i));
  return { r: { x: R.x, y: R.y }, s };
}
function pointOf(seed) {
  const point = ed25519.Point.fromHex(ed25519.getPublicKey(seed));
  return { x: point.x, y: point.y };
}
function hold(value) {
  return (context) => [context.privateState, value];
}
function members() {
  return [0, 1, 2].map((seat) => JSON.parse(readFileSync(join(HOME, "fresh-committee", `member-${seat}.json`), "utf8")));
}
function bind(providers, dir) {
  const zkConfigProvider = new NodeZkConfigProvider(dir);
  providers.zkConfigProvider = zkConfigProvider;
  providers.proofProvider = httpClientProofProvider({
    url: config.proofServer,
    zkConfigProvider,
    timeout: 900_000,
  });
}
function compiled(mod, dir, witnesses) {
  return CompiledContract.make(dir.endsWith("swap-ed") ? "QvitrnSwapEd" : "QvitrnSwapHash", mod.Contract).pipe(
    CompiledContract.withWitnesses(witnesses),
    CompiledContract.withCompiledFileAssets(dir),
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
async function balanceOf(mod, address) {
  const body = await fetch(config.indexer, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: "query($a: HexEncoded!){ contract(address:$a){ state } }",
      variables: { a: address },
    }),
  }).then((res) => res.json());
  const encoded = String(body.data?.contract?.state ?? "").replace(/^0x/, "");
  if (!encoded) return null;
  const state = runtime.ContractState.deserialize(Uint8Array.from(Buffer.from(encoded, "hex")));
  return String(mod.ledger(state.data).bal);
}
async function sendUpdate(fee, update) {
  const noProof = { check: async () => [], prove: async () => new Uint8Array(), lookupKey: async () => undefined };
  const unproven = ledger.Transaction.fromParts(
    "preview",
    undefined,
    undefined,
    ledger.Intent.new(new Date(Date.now() + 3600_000)).addMaintenanceUpdate(update),
  );
  const unbound = await unproven.prove(noProof, ledger.CostModel.initialCostModel());
  const adopted = fee.wallet.adoptTransaction(unbound.serialize(), "Unbound");
  const recipe = await fee.wallet.balanceUnboundTransaction(adopted, { ttl: new Date(Date.now() + 3600_000) });
  const signed = await fee.wallet.signRecipe(recipe, (data) => fee.keystore.signDataAsync(data));
  const finalized = await fee.wallet.finalizeRecipe(signed);
  return idOf(await fee.wallet.submitTransaction(fee.wallet.adoptTransaction(finalized.serialize(), "Finalized")));
}

const PROOF_PHASES = new Set(["run"]);
if (PROOF_PHASES.has(PHASE)) await assertLocalProofServer(config.proofServer);
const feeBody = JSON.parse(readFileSync(join(HOME, "hybrid9-preview.json"), "utf8"));
const bag = load();
if (!bag.preimage) {
  bag.preimage = hexOf(randomBytes(32));
  bag.commit = hexOf(keccak_256(Buffer.from(bag.preimage, "hex")));
  bag.edSeed = hexOf(randomBytes(32));
  save(bag);
}
const commit = Uint8Array.from(Buffer.from(bag.commit, "hex"));
const preimage = Uint8Array.from(Buffer.from(bag.preimage, "hex"));
const edSeed = Uint8Array.from(Buffer.from(bag.edSeed, "hex"));
const edMod = await import(join(ED_DIR, "contract", "index.js"));
const hashMod = await import(join(HASH_DIR, "contract", "index.js"));
log("opening swap-check");
let fee;
for (let attempt = 1; attempt <= 5; attempt++) {
  try {
    fee = await openWallet(feeBody.seed, config, "swap-check");
    break;
  } catch (e) {
    log(`open attempt ${attempt} failed: ${e.message?.slice(0, 120)}`);
    if (attempt === 5) throw e;
    await sleep(5000);
  }
}
const bal = await balances(fee);
log(`NIGHT ${bal.night} Dust ${bal.dust}`);
if (bal.night === 0n) throw new Error("fee wallet has no NIGHT. Nothing was deployed.");
if (bal.dust === 0n) {
  log("registering NIGHT for Dust");
  await registerForDust(fee);
  if (!(await waitForDust(fee, 1n, 25 * 60_000))) throw new Error("Dust was not generated. Nothing was deployed.");
  log("Dust is available");
}
const providers = contractProviders(fee, config, ED_DIR, CASE === "refusal" ? "qvitrn-refusal" : "qvitrn-swap-check");
if (bag.address) {
  if (bag.deployKey) await providers.privateStateProvider.setSigningKey(bag.address, bag.deployKey);
  const stored = providers.privateStateProvider.forContract(bag.address);
  if (!(await stored.get("swap"))) await stored.set("swap", {});
}

if (!bag.address) {
  bind(providers, ED_DIR);
  const made = await createUnprovenDeployTx(providers, {
    compiledContract: compiled(edMod, ED_DIR, { sig: hold(signCommit(commit, edSeed)), pk: hold(pointOf(edSeed)) }),
    privateStateId: "swap",
    initialPrivateState: {},
    args: [],
  });
  bag.address = made.public.contractAddress;
  bag.deployKey = made.private.signingKey;
  save(bag);
  await providers.privateStateProvider.setSigningKey(bag.address, bag.deployKey);
  log(`submitting deploy ${String(bag.address).slice(0, 8)}`);
  const sent = await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx });
  bag.deployTx = idOf(sent);
  save(bag);
  const found = await waitIndexed(bag.deployTx);
  bag.deployBlock = found.block.height;
  save(bag);
  writeEvidence({ address: bag.address, deployTx: bag.deployTx, deployBlock: found.block.height, status: "deployed" });
  log(`deploy indexed at block ${found.block.height}`);
  const storedAfter = providers.privateStateProvider.forContract(bag.address);
  if (!(await storedAfter.get("swap"))) await storedAfter.set("swap", {});
}

let seen = await authorityOf(config.indexer, bag.address);
log(`committee ${seen.committee.length} threshold ${seen.threshold} counter ${seen.counter}`);
  if (!(seen.committee.length === 3 && Number(seen.threshold) === 2)) {
  const nextAuthority = committeeAuthority(members(), 2, BigInt(seen.counter) + 1n);
  let tx = null;
  let last = "none";
  for (let round = 1; round <= 8 && !tx; round += 1) {
    for (const counter of [BigInt(seen.counter), BigInt(seen.counter) + 1n]) {
      try {
        tx = await sendUpdate(fee, buildReplaceUpdate({
          address: bag.address,
          againstCounter: counter,
          nextAuthority,
          signers: [{ index: 0, signingKey: bag.deployKey }],
        }));
        break;
      } catch (error) {
        last = safeError(error);
        log(`handoff ${counter} ${last.slice(0, 180)}`);
      }
    }
    if (!tx && /dust|Insufficient/i.test(last)) {
      log(`dust wait ${round}`);
      await sleep(45_000);
      seen = await authorityOf(config.indexer, bag.address);
    }
  }
  if (!tx) throw new Error(`handoff refused: ${last.slice(0, 300)}`);
  bag.handoffTx = tx;
  save(bag);
  for (let attempt = 1; attempt <= 18; attempt += 1) {
    await sleep(10_000);
    seen = await authorityOf(config.indexer, bag.address);
    if (seen.committee.length === 3 && Number(seen.threshold) === 2) break;
    log(`handoff read ${attempt}`);
  }
  if (!(seen.committee.length === 3 && Number(seen.threshold) === 2)) throw new Error("2-of-3 was not read back");
  writeEvidence({ handoffTx: tx, committee: { length: 3, threshold: 2, counter: Number(seen.counter), kinds: "SCHNORR" } });
  log(`handoff indexed counter ${seen.counter}`);
}

async function pay(mod, dir, witnesses, amount) {
  bind(providers, dir);
  return idOf(await submitCallTx(providers, {
    compiledContract: compiled(mod, dir, witnesses),
    contractAddress: bag.address,
    privateStateId: "swap",
    circuitId: "pay",
    args: [amount, commit],
  }));
}
async function writeUnproven(mod, dir, witnesses, amount, path) {
  bind(providers, dir);
  const made = await createUnprovenCallTx(providers, {
    compiledContract: compiled(mod, dir, witnesses),
    contractAddress: bag.address,
    privateStateId: "swap",
    circuitId: "pay",
    args: [amount, commit],
  });
  const bytes = Buffer.from(made.private.unprovenTx.serialize());
  writeFileSync(path, bytes, { mode: 0o600 });
  chmodSync(path, 0o600);
  log(`unproven ${bytes.length} bytes`);
}
async function submitProven(path) {
  const proven = LedgerTransaction.fromBytes("v9", "Unbound", new Uint8Array(readFileSync(path)));
  const finalized = await providers.walletProvider.balanceTx(proven, new Date(Date.now() + 3_600_000));
  return idOf(await providers.midnightProvider.submitTx(finalized));
}
const edWitnesses = { sig: hold(signCommit(commit, edSeed)), pk: hold(pointOf(edSeed)) };
const hashWitnesses = { preimage: hold(preimage) };

if (PHASE === "build-ed") {
  await writeUnproven(edMod, ED_DIR, edWitnesses, 5n, ED_UNPROVEN);
  process.exit(0);
}
if (PHASE === "build-old") {
  await writeUnproven(edMod, ED_DIR, edWitnesses, 1n, OLD_UNPROVEN);
  process.exit(0);
}
if (PHASE === "build-hash") {
  await writeUnproven(hashMod, HASH_DIR, hashWitnesses, 1n, HASH_UNPROVEN);
  process.exit(0);
}
if (PHASE === "submit-ed") {
  if (!bag.edPayTx) {
    const before = await balanceOf(edMod, bag.address);
    log(`balance before ed pay ${before}`);
    const tx = await submitProven(ED_PROVEN);
    const found = await waitIndexed(tx);
    bag.edPayTx = tx;
    bag.edPayBlock = found.block.height;
    bag.balanceAfterEd = await balanceOf(edMod, bag.address);
    save(bag);
    writeEvidence({
      edPayTx: tx,
      edPayBlock: found.block.height,
      balanceBeforeSwap: bag.balanceAfterEd,
      balanceBeforeEdPay: before,
    });
    log(`ed pay indexed at block ${found.block.height} balance ${bag.balanceAfterEd}`);
  }
  if (CASE === "refusal") {
    await writeUnproven(edMod, ED_DIR, edWitnesses, 1n, OLD_UNPROVEN);
    log("second ed unproven written before the swap");
    process.exit(0);
  }
}

if (!bag.edPayTx) throw new Error("ed pay is not indexed. Prove the unproven pay away from the wallet, then submit-ed.");

if (!bag.swapTx) {
  const vk = readFileSync(join(HASH_DIR, "keys", "pay.verifier"));
  const want = sha256(vk);
  const signers = [0, 1].map((index) => ({ index, signingKey: members()[index].signingKey }));
  const updates = [
    new ledger.VerifierKeyRemove("pay", new ledger.ContractOperationVersion("v4")),
    new ledger.VerifierKeyInsert("pay", new ledger.ContractOperationVersionedVerifierKey("v4", vk)),
  ];
  seen = await authorityOf(config.indexer, bag.address);
  log("resync before verifier insert");
  try { await fee.wallet.waitForSyncedState(); } catch (error) { log(`resync ${safeError(error).slice(0, 120)}`); }
  await sleep(20_000);
  let tx = null;
  let last = "none";
  for (let round = 1; round <= 8 && !tx; round += 1) {
    for (const counter of [BigInt(seen.counter), BigInt(seen.counter) + 1n]) {
      let update = new ledger.MaintenanceUpdate(bag.address, updates, counter);
      for (const signer of signers) {
        update = update.addSignature(BigInt(signer.index), ledger.signData(signer.signingKey, update.dataToSign));
      }
      try {
        tx = await sendUpdate(fee, update);
        break;
      } catch (error) {
        last = safeError(error);
        log(`swap ${counter} ${last.slice(0, 200)}`);
      }
    }
    if (!tx) {
      log(`dust wait ${round}`);
      await sleep(30_000);
      try { await fee.wallet.waitForSyncedState(); } catch (error) { log(`resync ${safeError(error).slice(0, 120)}`); }
      seen = await authorityOf(config.indexer, bag.address);
    }
  }
  if (!tx) throw new Error(`verifier insert refused: ${last.slice(0, 400)}`);
  bag.swapTx = tx;
  save(bag);
  let got = null;
  for (let attempt = 1; attempt <= 18; attempt += 1) {
    await sleep(10_000);
    const now = await fetch(config.indexer, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query: "query($a: HexEncoded!){ contract(address:$a){ state maintenanceAuthority { threshold counter } } }",
        variables: { a: bag.address },
      }),
    }).then((res) => res.json());
    const rows = circuitVerifierDigests(now.data?.contract?.state);
    got = rows.find((row) => row.op === "pay");
    if (got?.sha256 === want) {
      bag.swapBlock = null;
      const found = await indexerLookup(tx, config.indexer).catch(() => null);
      bag.swapBlock = found?.block?.height ?? null;
      break;
    }
    log(`swap read ${attempt} ${got?.sha256?.slice(0, 12) ?? "none"}`);
  }
  if (got?.sha256 !== want) throw new Error("hash verifier was not read back");
  bag.balanceAfterSwap = await balanceOf(edMod, bag.address);
  save(bag);
  writeEvidence({
    swapTx: tx,
    swapBlock: bag.swapBlock,
    payVerifierBefore: sha256(readFileSync(join(ED_DIR, "keys", "pay.verifier"))),
    payVerifierAfter: want,
    balanceAfterEd: bag.balanceAfterEd,
    balanceAfterSwap: bag.balanceAfterSwap,
    balancesUnchanged: bag.balanceAfterEd === bag.balanceAfterSwap,
    status: "verifier-swapped",
  });
  log(`swap read back balance ${bag.balanceAfterSwap}`);
}

if (CASE === "refusal" && PHASE === "submit-saved") {
  try {
    const tx = await submitProven(OLD_PROVEN);
    bag.savedOldTx = tx;
    save(bag);
    writeEvidence({ savedOldResult: "accepted-unexpected", savedOldTx: tx });
    throw new Error(`saved old circuit was accepted ${tx}`);
  } catch (error) {
    const text = safeError(error);
    if (text.includes("accepted-unexpected")) throw error;
    bag.savedOldError = text.slice(0, 500);
    save(bag);
    writeEvidence({
      savedOldResult: "node refused",
      savedOldError: bag.savedOldError,
      savedOldLayer: "node, after a proof of the old circuit existed",
      status: "node-refusal-recorded",
    });
    log(`node refused saved old circuit: ${text.slice(0, 200)}`);
    process.exit(0);
  }
}

if (CASE === "refusal" && (PHASE === "swap" || PHASE === "submit-ed")) process.exit(0);

if (PHASE === "submit-ed" || PHASE === "swap") {
  await writeUnproven(edMod, ED_DIR, edWitnesses, 1n, OLD_UNPROVEN);
  await writeUnproven(hashMod, HASH_DIR, hashWitnesses, 1n, HASH_UNPROVEN);
  log("old and hash unproven written");
  process.exit(0);
}

if (PHASE !== "finish") throw new Error(`phase ${PHASE} does not prove locally`);

if (!bag.oldRefused) {
  try {
    const tx = await submitProven(OLD_PROVEN);
    bag.oldRefused = `accepted-unexpected ${tx}`;
    save(bag);
    throw new Error(bag.oldRefused);
  } catch (error) {
    const text = safeError(error);
    if (text.includes("accepted-unexpected")) throw error;
    bag.oldRefused = text.slice(0, 400);
    save(bag);
    writeEvidence({ oldCircuitResult: "refused", oldCircuitError: bag.oldRefused, oldCircuitLayer: "node, after a proof of the old circuit existed" });
    log(`old ed pay refused: ${bag.oldRefused.slice(0, 160)}`);
  }
}

if (!bag.hashPayTx) {
  const tx = await submitProven(HASH_PROVEN);
  const found = await waitIndexed(tx);
  bag.hashPayTx = tx;
  bag.hashPayBlock = found.block.height;
  bag.balanceAfterHash = await balanceOf(hashMod, bag.address);
  save(bag);
  writeEvidence({
    hashPayTx: tx,
    hashPayBlock: found.block.height,
    balanceAfterHash: bag.balanceAfterHash,
    status: "passed",
  });
  log(`hash pay indexed at block ${found.block.height} balance ${bag.balanceAfterHash}`);
}

log("swap-check done");
process.exit(0);
