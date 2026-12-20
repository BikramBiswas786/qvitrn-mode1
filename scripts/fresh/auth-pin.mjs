import "../tester/use-ws.mjs";
// Deploys qvitrn-auth-pin on Preview.
// Does not edit reader-7, continuity-pin, hybrid-7, or token-1.
// Seeds stay in ~/.qvitrn. Nothing secret is printed.
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ed25519 } from "@noble/curves/ed25519.js";
import { keccak_256 } from "@noble/hashes/sha3.js";
import * as ledger from "@midnightntwrk/ledger-v9";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenCallTx, createUnprovenDeployTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { LedgerTransaction } from "@midnightntwrk/midnight-js-types";
import { assertVerifyingKey } from "../committee/keys.mjs";
import { buildReplaceUpdate, committeeAuthority, safeError } from "../committee/handoff.mjs";
import { REPO_ROOT } from "../tester/wallet-file.mjs";
import { previewConfigFromEnv } from "../tester/preview.mjs";
import { openWallet, balances, registerForDust, waitForDust, contractProviders, indexerLookup, log, sleep, idOf } from "../tester/midnight.mjs";
import { authorityOf } from "../tester/authority.mjs";

const HOME = join(homedir(), ".qvitrn", "fresh");
const WALLET = join(HOME, "preview-wallet.json");
const PRIVATE = join(HOME, "auth-pin-private.json");
const ZK = join(REPO_ROOT, "managed", "auth-pin");
const PUBLIC = join(REPO_ROOT, "evidence", "auth-pin-preview.json");
const KEEL_DIGEST = "faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f";
const KEEL_BOUND = "08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4";
const KEEL_SPENT = "d35a603da1c8e888cdc60aac4001fd2070bc1bac20e7b0a6d6fb68f3fdf735cb";
const FIREWALL = "6a952eb45a1c2ed0fccabaf78b1cd9fbbf77f6c07c3cd2101eb3e201";
const hidden = [];

function hide(value) {
  if (typeof value === "string" && value.length >= 16) hidden.push(value);
}
const redact = (error) => safeError(error, hidden);
const pad = (text) => {
  const out = new Uint8Array(32);
  out.set(new TextEncoder().encode(text));
  return out;
};
const wordFromHex = (hex) => {
  const out = new Uint8Array(32);
  out.set(Buffer.from(hex, "hex"));
  return out;
};

function loadWalletSeed() {
  const body = JSON.parse(readFileSync(WALLET, "utf8"));
  if (body.network !== "preview") throw new Error("REFUSED: fresh wallet is not preview");
  const seed = String(body.seed ?? "").trim().toLowerCase();
  hide(seed);
  return seed;
}

function loadCommittee() {
  const body = JSON.parse(readFileSync(join(REPO_ROOT, "evidence", "fresh-committee-public.json"), "utf8"));
  const members = body.members ?? [];
  if (members.length !== 3) throw new Error("REFUSED: fresh committee file is not three verifying keys");
  for (const member of members) {
    if (member.signingKey) throw new Error("REFUSED: committee file contains a signing key");
    assertVerifyingKey(member.verifyingKey);
  }
  return members;
}

function loadOrCreate() {
  if (existsSync(PRIVATE)) {
    const body = JSON.parse(readFileSync(PRIVATE, "utf8"));
    for (const seat of body.seats ?? []) hide(seat.seed);
    if (body.deployKey?.value) hide(body.deployKey.value);
    return body;
  }
  const body = {
    network: "preview",
    seats: [0, 1, 2].map((index) => ({ index, seed: randomBytes(32).toString("hex") })),
    address: null,
    deployKey: null,
    deployTx: null,
    handoffTx: null,
    replaceTx: null,
    recordTx: null,
    bindTx: null,
  };
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  writeFileSync(PRIVATE, JSON.stringify(body), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
  for (const seat of body.seats) hide(seat.seed);
  return body;
}

function save(body) {
  writeFileSync(PRIVATE, JSON.stringify(body), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
}

function sign(message, seedHex) {
  const raw = ed25519.sign(message, Buffer.from(seedHex, "hex"));
  const R = ed25519.Point.fromHex(raw.slice(0, 32));
  let s = 0n;
  for (let i = 0; i < 32; i += 1) s |= BigInt(raw[i + 32]) << (8n * BigInt(i));
  return { r: { x: R.x, y: R.y }, s };
}

function pointOf(seedHex) {
  const P = ed25519.Point.fromHex(ed25519.getPublicKey(Buffer.from(seedHex, "hex")));
  return { x: P.x, y: P.y };
}

function publicKeyHex(seedHex) {
  return Buffer.from(ed25519.getPublicKey(Buffer.from(seedHex, "hex"))).toString("hex");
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

async function waitIndexed(tx, label) {
  let found = null;
  for (let attempt = 1; attempt <= 24 && !found?.block?.height; attempt += 1) {
    found = await indexerLookup(tx, config.indexer).catch(() => null);
    if (!found?.block?.height) {
      log(`${label} index read ${attempt} not visible`);
      await sleep(10_000);
    }
  }
  if (!found?.block?.height) throw new Error(`${label} ${tx} was submitted but the indexer has not shown it`);
  return found;
}

const config = previewConfigFromEnv();
const seed = loadWalletSeed();
const members = loadCommittee();
const saved = loadOrCreate();
const seats = saved.seats;
if (seats?.length !== 3) throw new Error("REFUSED: auth-pin private file is not three seats");
const points = seats.map((seat) => pointOf(seat.seed));
const pin = await import(join(ZK, "contract", "index.js"));
const compiled = CompiledContract.make("QvitrnAuthPin", pin.Contract).pipe(
  CompiledContract.withWitnesses({}),
  CompiledContract.withCompiledFileAssets(ZK),
);

log("opening fresh preview wallet");
let fee = null;
for (let attempt = 1; attempt <= 4 && !fee; attempt += 1) {
  const killer = setTimeout(() => process.exit(75), 8 * 60_000);
  try {
    fee = await openWallet(seed, config, "fresh preview");
  } catch (error) {
    log(`wallet open ${attempt} ${redact(error).slice(0, 220)}`);
    await sleep(5_000);
  } finally {
    clearTimeout(killer);
  }
}
if (!fee) {
  log("wallet open failed");
  process.exit(75);
}
const bal = await balances(fee);
log(`fresh preview night ${bal.night} dust ${bal.dust}`);
if (bal.night === 0n && bal.dust === 0n) throw new Error("fresh preview wallet has no NIGHT and no dust");
if (bal.dust === 0n) {
  log("registering NIGHT for dust");
  await registerForDust(fee);
  const ready = await waitForDust(fee, 1n, 20 * 60_000);
  if (!ready) throw new Error("dust was not generated");
}
const providers = contractProviders(fee, config, ZK, "qvitrn-auth-pin");

if (!saved.address) {
  log("creating auth-pin deploy");
  const made = await createUnprovenDeployTx(providers, {
    compiledContract: compiled,
    privateStateId: "auth-pin",
    initialPrivateState: {},
    args: points,
  });
  saved.address = made.public.contractAddress;
  saved.deployKey = made.private.signingKey;
  hide(saved.deployKey?.value);
  save(saved);
  log(`submitting auth-pin ${saved.address.slice(0, 8)}…`);
  saved.deployTx = idOf(await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx }));
  save(saved);
}

let seen = null;
for (let attempt = 1; attempt <= 24 && !seen; attempt += 1) {
  seen = await authorityOf(config.indexer, saved.address).catch(() => null);
  if (!seen) {
    log(`authority read ${attempt} not visible`);
    await sleep(10_000);
  }
}
if (!seen) throw new Error("indexer has not shown the contract");
if (saved.deployKey) await providers.privateStateProvider.setSigningKey(saved.address, saved.deployKey);
const state = providers.privateStateProvider.forContract(saved.address);
if (!(await state.get("auth-pin"))) await state.set("auth-pin", {});

if (seen.committee.length === 1 && !saved.handoffTx) {
  log("handing auth-pin to 2-of-3");
  let last = "none";
  for (let round = 1; round <= 6 && !saved.handoffTx; round += 1) {
    seen = await authorityOf(config.indexer, saved.address);
    const nextAuthority = committeeAuthority(members, 2, BigInt(seen.counter) + 1n);
    try {
      saved.handoffTx = await sendMaintenance(fee, buildReplaceUpdate({
        address: saved.address,
        againstCounter: BigInt(seen.counter),
        nextAuthority,
        signers: [{ index: 0, signingKey: saved.deployKey }],
      }));
    } catch (error) {
      last = redact(error);
      log(`handoff ${last.slice(0, 180)}`);
      await sleep(20_000);
    }
  }
  if (!saved.handoffTx) throw new Error(`handoff refused: ${last.slice(0, 300)}`);
  save(saved);
  for (let attempt = 1; attempt <= 18; attempt += 1) {
    await sleep(10_000);
    seen = await authorityOf(config.indexer, saved.address);
    if (seen?.committee?.length === 3 && Number(seen.threshold) === 2) break;
  }
  if (seen?.committee?.length !== 3) throw new Error("2-of-3 committee was not read back");
}

const here = Uint8Array.from(Buffer.from(saved.address, "hex"));
const unprovenPath = (id) => join(HOME, `auth-pin-${id}-unproven.bin`);
const unboundPath = (id) => join(HOME, `auth-pin-${id}-unbound.bin`);

async function storeUnproven(circuitId, args) {
  const made = await createUnprovenCallTx(providers, {
    compiledContract: compiled,
    contractAddress: saved.address,
    privateStateId: "auth-pin",
    circuitId,
    args,
  });
  writeFileSync(unprovenPath(circuitId), Buffer.from(made.private.unprovenTx.serialize()), { mode: 0o600 });
  chmodSync(unprovenPath(circuitId), 0o600);
  log(`unproven ${circuitId} stored; prove it with the wallet closed`);
  process.exit(80);
}

async function submitUnbound(circuitId) {
  const proven = LedgerTransaction.fromBytes("v9", "Unbound", new Uint8Array(readFileSync(unboundPath(circuitId))));
  let tx = null;
  let last = "none";
  for (let round = 1; round <= 4 && !tx; round += 1) {
    try {
      const finalized = await providers.walletProvider.balanceTx(proven, new Date(Date.now() + 3_600_000));
      tx = idOf(await providers.midnightProvider.submitTx(finalized));
    } catch (error) {
      last = redact(error);
      log(`submit ${circuitId} ${round} ${last.slice(0, 180)}`);
      await sleep(20_000);
    }
  }
  if (!tx) throw new Error(`submit ${circuitId} refused: ${last.slice(0, 300)}`);
  return tx;
}

if (!saved.replaceTx) {
  if (existsSync(unboundPath("replace"))) {
    log("submitting replace");
    saved.replaceTx = await submitUnbound("replace");
    save(saved);
  } else {
    const next = pad("ed25519-2");
    const message = pin.pureCircuits.actionMessage(pad("replace"), here, pad("ed25519"), next, pin.pureCircuits.wordOf(0n));
    log("building replace with seats 0 and 1");
    await storeUnproven("replace", [
      next,
      0n, sign(message, seats[0].seed), points[0],
      1n, sign(message, seats[1].seed), points[1],
    ]);
  }
}
const replaceFound = await waitIndexed(saved.replaceTx, "replace");

if (!saved.recordTx) {
  if (existsSync(unboundPath("record"))) {
    log("submitting record");
    saved.recordTx = await submitUnbound("record");
    saved.receipt = Buffer.from(keccak_256(Buffer.concat([pad("qvitrn-auth-pin-receipt"), here]))).toString("hex");
    save(saved);
  } else {
    const receipt = keccak_256(Buffer.concat([pad("qvitrn-auth-pin-receipt"), here]));
    const message = pin.pureCircuits.actionMessage(pad("record"), here, receipt, pad("ed25519-2"), pin.pureCircuits.wordOf(1n));
    log("building record with seats 1 and 2");
    await storeUnproven("record", [
      receipt,
      1n, sign(message, seats[1].seed), points[1],
      2n, sign(message, seats[2].seed), points[2],
    ]);
  }
}
const recordFound = await waitIndexed(saved.recordTx, "record");

if (!saved.bindTx) {
  const firewall = wordFromHex(FIREWALL);
  const digest = wordFromHex(KEEL_DIGEST);
  const spent = wordFromHex(KEEL_SPENT);
  const bound = Buffer.from(keccak_256(Buffer.concat([firewall, digest]))).toString("hex");
  if (bound !== KEEL_BOUND) throw new Error("REFUSED: continuity bind does not match the published hash");
  if (existsSync(unboundPath("bind"))) {
    log("submitting bind");
    saved.bindTx = await submitUnbound("bind");
    save(saved);
  } else {
    const message = pin.pureCircuits.actionMessage(pad("bind"), here, firewall, digest, pin.pureCircuits.wordOf(1n));
    log("building bind with seats 0 and 2");
    await storeUnproven("bind", [
      firewall, digest, spent,
      0n, sign(message, seats[0].seed), points[0],
      2n, sign(message, seats[2].seed), points[2],
    ]);
  }
}
const bindFound = await waitIndexed(saved.bindTx, "bind");
const deployFound = await indexerLookup(saved.deployTx, config.indexer).catch(() => null);
seen = await authorityOf(config.indexer, saved.address);

const evidence = {
  profile: "auth-pin",
  network: "preview",
  notEdited: {
    reader7: "91c9370fe6b65e7ddcbeafebad6e399879f6f9ce8a18b513c707e80c5cc1d8ff",
    continuityPin: "ac46d9329068d45b67796b50d09008302c86ce5455837f1dfb1ea8b3f34351c6",
    token1: "af84a5e83ee804e6d8c78bb1aa0f7ed7c8a7ac395c39ec014ba6ad620c6533ef",
  },
  contract: saved.address,
  deployTx: saved.deployTx,
  deployBlock: deployFound?.block?.height ?? null,
  handoffTx: saved.handoffTx,
  committee: { length: seen?.committee?.length ?? null, threshold: seen ? Number(seen.threshold) : null },
  replace: { tx: saved.replaceTx, block: replaceFound.block.height, hash: replaceFound.hash, seats: [0, 1] },
  record: { tx: saved.recordTx, block: recordFound.block.height, hash: recordFound.hash, seats: [1, 2], receipt: saved.receipt },
  bind: { tx: saved.bindTx, block: bindFound.block.height, hash: bindFound.hash, seats: [0, 2], digest: KEEL_DIGEST, spentTx: KEEL_SPENT, bound: KEEL_BOUND },
  publicKeys: seats.map((seat) => publicKeyHex(seat.seed)),
  claims: "New contract. 2-of-3 maintenance handoff, then a circuit replace signed by two distinct seats, then record and bind signed after that replace. reader-7 and continuity-pin were not edited and remain mechanism proofs. Not ML-DSA. Not an external audit. Not mainnet.",
};
writeFileSync(PUBLIC, `${JSON.stringify(evidence, null, 2)}\n`);
log(`recorded auth-pin ${saved.address.slice(0, 8)}…`);
process.exit(0);
