import "../tester/use-ws.mjs";
// Builds unproven calls for the new gap contracts and submits proofs from the GitHub runner.
// Does not edit Mode 1, Mode 2, hybrid-4s, hybrid-5, hybrid-6, hybrid-7, or token-1.
// Seeds stay in ~/.qvitrn. Nothing secret is printed.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { inspect } from "node:util";
import { homedir } from "node:os";
import { join } from "node:path";
import { ed25519 } from "@noble/curves/ed25519.js";
import { keccak_256 } from "@noble/hashes/sha3.js";
import * as ledger from "@midnightntwrk/ledger-v9";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenCallTx, createUnprovenDeployTx } from "@midnightntwrk/midnight-js-contracts";
import { buildReplaceUpdate, committeeAuthority, circuitVerifierDigests, safeError } from "../committee/handoff.mjs";
import { assertNotFrozen } from "../committee/deploy-final.mjs";
import { committeeKeySha256FromIndexerHex, committeeKeySha256FromVerifyingKey } from "../committee/keys.mjs";
import { REPO_ROOT } from "../tester/wallet-file.mjs";
import { previewConfigFromEnv } from "../tester/preview.mjs";
import { openWallet, balances, registerForDust, waitForDust, contractProviders, indexerLookup, log, sleep, idOf } from "../tester/midnight.mjs";
import { authorityOf } from "../tester/authority.mjs";

const HOME = join(homedir(), ".qvitrn", "fresh");
const GAPS = join(HOME, "gaps");
const PRIVATE = join(HOME, "gaps-private.json");
const WALLET = join(HOME, "preview-wallet.json");
const INDEXER = "https://indexer.preview.midnight.network/api/v4/graphql";
const SPEND_PIN = "f06f745fcf290aa8f980ad13a848278d15672b90b10e4e9779894a27587b0d84";
const hidden = [];
let sharedFee = null;
const stop = (code) => (sharedFee ? code : process.exit(code));
const hide = (value) => {
  if (typeof value === "string" && value.length >= 16) hidden.push(value);
};
const redact = (error) => safeError(error, hidden);
const pad = (text) => {
  const out = new Uint8Array(32);
  out.set(new TextEncoder().encode(text));
  return out;
};

const SPECS = {
  "exit-book": { title: "QvitrnExitBook", witness: false },
  "exit-link": { title: "QvitrnExitLink", witness: false },
  "move-pin": { title: "QvitrnMovePin", witness: true },
  "intent-pin": { title: "QvitrnIntentPin", witness: false },
  "holder-exit": { title: "QvitrnHolderExit", witness: true },
  "reader-7": { title: "QvitrnReader7", witness: false },
  "reader-link": { title: "QvitrnReaderLink", witness: false },
  "continuity-pin": { title: "QvitrnContinuityPin", witness: false },
};

function loadSeed() {
  const body = JSON.parse(readFileSync(WALLET, "utf8"));
  if (body.network !== "preview") throw new Error("REFUSED: fresh wallet is not preview");
  const seed = String(body.seed ?? "").trim().toLowerCase();
  hide(seed);
  return seed;
}

function loadPrivate() {
  if (!existsSync(PRIVATE)) {
    const body = {
      network: "preview",
      alicePq: randomBytes(32).toString("hex"),
      bobPq: randomBytes(32).toString("hex"),
      edSeed: randomBytes(32).toString("hex"),
      which: "alice",
      contracts: {},
    };
    mkdirSync(HOME, { recursive: true, mode: 0o700 });
    writeFileSync(PRIVATE, JSON.stringify(body), { mode: 0o600 });
    chmodSync(PRIVATE, 0o600);
  }
  const body = JSON.parse(readFileSync(PRIVATE, "utf8"));
  for (const key of ["alicePq", "bobPq", "edSeed"]) hide(body[key]);
  for (const row of Object.values(body.contracts ?? {})) {
    if (row?.deployKey?.value) hide(row.deployKey.value);
  }
  return body;
}

function savePrivate(body) {
  writeFileSync(PRIVATE, JSON.stringify(body), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
}

function sign(message, edSeedHex) {
  const raw = ed25519.sign(message, Buffer.from(edSeedHex, "hex"));
  const R = ed25519.Point.fromHex(raw.slice(0, 32));
  let s = 0n;
  for (let i = 0; i < 32; i += 1) s |= BigInt(raw[i + 32]) << (8n * BigInt(i));
  return { r: { x: R.x, y: R.y }, s };
}

function point(edSeedHex) {
  const P = ed25519.Point.fromHex(ed25519.getPublicKey(Buffer.from(edSeedHex, "hex")));
  return { x: P.x, y: P.y };
}

function writeBin(name, bytes) {
  mkdirSync(GAPS, { recursive: true, mode: 0o700 });
  const path = join(GAPS, name);
  writeFileSync(path, Buffer.from(bytes), { mode: 0o600 });
  chmodSync(path, 0o600);
  log(`${name} ${Buffer.from(bytes).length} bytes`);
  return path;
}

function publicWrite(name, value) {
  const text = JSON.stringify(value, null, 2);
  if (/pqSecret|edSeed|signingKey|deployKey/.test(text)) throw new Error("REFUSED: public file would contain a key");
  const path = join(REPO_ROOT, "evidence", name);
  writeFileSync(path, `${text}\n`);
  chmodSync(path, 0o644);
}

async function contractQuery(address) {
  const res = await fetch(INDEXER, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: "query($a: HexEncoded!){ contract(address:$a){ state maintenanceAuthority { threshold counter committee { kind key } } } }",
      variables: { a: address },
    }),
  });
  const body = await res.json();
  if (body.errors) throw new Error(body.errors.map((error) => error.message).join("; "));
  return body.data?.contract ?? null;
}

async function readCommittee() {
  const contract = await contractQuery(SPEND_PIN);
  const authority = contract?.maintenanceAuthority;
  const length = authority?.committee?.length ?? null;
  const digests = circuitVerifierDigests(contract?.state);
  const members = JSON.parse(readFileSync(join(REPO_ROOT, "evidence", "fresh-committee-public.json"), "utf8")).members;
  const want = members.map((member) => committeeKeySha256FromVerifyingKey(member.verifyingKey)).sort();
  const got = (authority?.committee ?? []).map((member) => committeeKeySha256FromIndexerHex(member.key)).sort();
  const evidence = {
    profile: "spend-pin-committee",
    network: "preview",
    contract: SPEND_PIN,
    readAt: new Date().toISOString(),
    length,
    threshold: authority ? Number(authority.threshold) : null,
    counter: authority ? Number(authority.counter) : null,
    committeeSha256Match: got.join(",") === want.join(","),
    verifierKeys: digests.map((row) => ({ op: row.op, sha256: row.sha256 })),
    claims: "Independent indexer re-read after the 2-of-3 handoff. Not an edit of a frozen contract.",
  };
  publicWrite("spend-pin-committee.json", evidence);
  log(`spend-pin committee length ${length} threshold ${evidence.threshold} match ${evidence.committeeSha256Match}`);
  if (length !== 3 || evidence.threshold !== 2) process.exit(2);
}

function compiledFor(name, saved) {
  const spec = SPECS[name];
  const dir = join(REPO_ROOT, "managed", name);
  if (!existsSync(join(dir, "contract", "index.js"))) throw new Error(`missing compiled ${name}`);
  const secret = Buffer.from(saved.which === "bob" ? saved.bobPq : saved.alicePq, "hex");
  return import(join(dir, "contract", "index.js")).then((mod) => ({
    mod,
    dir,
    compiled: CompiledContract.make(spec.title, mod.Contract).pipe(
      CompiledContract.withWitnesses(spec.witness ? { pqSecret: (context) => [context.privateState, secret] } : {}),
      CompiledContract.withCompiledFileAssets(dir),
    ),
  }));
}

async function openFee() {
  if (sharedFee) return sharedFee;
  const config = previewConfigFromEnv();
  const fee = await openWallet(loadSeed(), config, "fresh preview");
  const bal = await balances(fee);
  log(`preview night ${bal.night} dust ${bal.dust}`);
  if (bal.night === 0n && bal.dust === 0n) throw new Error("fresh preview wallet has no NIGHT and no dust");
  if (bal.dust === 0n) {
    log("registering dust");
    await registerForDust(fee);
    if (!(await waitForDust(fee, 1n, 20 * 60_000))) throw new Error("dust was not generated");
  }
  return { fee, config };
}

function rowOf(saved, name) {
  saved.contracts[name] ??= { address: null, deployKey: null, txs: {} };
  return saved.contracts[name];
}

async function providersFor(fee, config, name) {
  return contractProviders(fee, config, join(REPO_ROOT, "managed", name), `qvitrn-gap-${name}`);
}

async function buildDeploy(name) {
  const saved = loadPrivate();
  const current = rowOf(saved, name);
  if (current.deployTx) {
    log(`${name} deploy already indexed`);
    return stop(0);
  }
  const { compiled } = await compiledFor(name, saved);
  const { fee, config } = await openFee();
  const providers = await providersFor(fee, config, name);
  log(`creating ${name} deploy`);
  const made = await createUnprovenDeployTx(providers, {
    compiledContract: compiled,
    privateStateId: name,
    initialPrivateState: {},
    args: [],
  });
  current.address = made.public.contractAddress;
  current.deployKey = made.private.signingKey;
  hide(current.deployKey?.value);
  savePrivate(saved);
  const store = providers.privateStateProvider.forContract(current.address);
  if (!(await store.get(name))) await store.set(name, {});
  if (current.deployKey) await providers.privateStateProvider.setSigningKey(current.address, current.deployKey);
  writeBin(`${name}-deploy-unproven.bin`, made.private.unprovenTx.serialize());
  log(`${name} address ${String(current.address).slice(0, 8)}…`);
  return stop(80);
}

function intentWords() {
  const receipt = JSON.parse(readFileSync(join(REPO_ROOT, "evidence", "unified-crosschain-receipt.json"), "utf8"));
  return receipt.targetChain.words.map((word) => Uint8Array.from(Buffer.from(word.hex, "hex")));
}

function readerFields() {
  return [pad("gap-holder"), pad("reader-link"), pad("next-key"), pad("fungible"), pad("")];
}

function readerReceipt() {
  return keccak_256(Buffer.concat([pad("qvitrn-hybrid-exit7"), ...readerFields()]));
}

const KEEL_DIGEST = "faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f";
const KEEL_BOUND = "08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4";
const KEEL_SPENT = "d35a603da1c8e888cdc60aac4001fd2070bc1bac20e7b0a6d6fb68f3fdf735cb";
const FIREWALL = "6a952eb45a1c2ed0fccabaf78b1cd9fbbf77f6c07c3cd2101eb3e201";

function wordFromHex(hex) {
  const out = new Uint8Array(32);
  out.set(Buffer.from(hex, "hex"));
  return out;
}

function continuityWords() {
  const firewall = wordFromHex(FIREWALL);
  const digest = wordFromHex(KEEL_DIGEST);
  const spent = wordFromHex(KEEL_SPENT);
  const bound = Buffer.from(keccak_256(Buffer.concat([firewall, digest]))).toString("hex");
  if (bound !== KEEL_BOUND) throw new Error("REFUSED: continuity bind does not match the published hash");
  return [firewall, digest, spent];
}

async function buildCall(name, circuit) {
  const saved = loadPrivate();
  const current = rowOf(saved, name);
  if (!current.address) throw new Error(`${name} has no address`);
  if (current.txs?.[circuit]) {
    log(`${name} ${circuit} already submitted`);
    return stop(0);
  }
  const { mod, compiled } = await compiledFor(name, saved);
  const { fee, config } = await openFee();
  const providers = await providersFor(fee, config, name);
  if (current.deployKey) await providers.privateStateProvider.setSigningKey(current.address, current.deployKey);
  const store = providers.privateStateProvider.forContract(current.address);
  if (!(await store.get(name))) await store.set(name, {});
  const here = Uint8Array.from(Buffer.from(current.address, "hex"));
  const alice = pad("gap-alice");
  const bob = pad("gap-bob");
  const holder = pad("gap-holder");
  const pk = point(saved.edSeed);
  const aliceSecret = Buffer.from(saved.alicePq, "hex");
  const bobSecret = Buffer.from(saved.bobPq, "hex");
  const argsOf = async () => {
    if (name === "exit-book" && circuit === "record") {
      const fields = [holder, pad("exit-link"), pad("next-key"), pad("fungible"), pad("")];
      const link = await import(join(REPO_ROOT, "managed", "exit-link", "contract", "index.js"));
      const receiptId = link.pureCircuits.admitId(...fields);
      return [receiptId, receiptId];
    }
    if (name === "holder-exit" && circuit === "register") {
      return [holder, mod.pureCircuits.keyOf(here, holder, aliceSecret)];
    }
    if (name === "holder-exit" && circuit === "exit") {
      const fields = [holder, pad("exit-link"), pad("next-key"), pad("fungible"), pad("")];
      const receipt = mod.pureCircuits.exitReceiptId(...fields);
      const message = mod.pureCircuits.exitMessage(here, receipt);
      return [holder, fields[1], fields[2], fields[3], fields[4], sign(message, saved.edSeed), pk];
    }
    if (name === "exit-link" && circuit === "admitFrom") {
      const book = saved.contracts["holder-exit"]?.address;
      if (!book) throw new Error("holder-exit is not deployed");
      const fields = [holder, pad("exit-link"), pad("next-key"), pad("fungible"), pad("")];
      return [{ bytes: runtime.encodeContractAddress(book) }, ...fields];
    }
    if (name === "move-pin" && circuit === "register-alice") {
      return [alice, mod.pureCircuits.keyOf(here, alice, aliceSecret)];
    }
    if (name === "move-pin" && circuit === "register-bob") {
      return [bob, mod.pureCircuits.keyOf(here, bob, bobSecret)];
    }
    if (name === "move-pin" && circuit === "issue") {
      const message = mod.pureCircuits.moveMessage(pad("issue"), here, alice, pad(""), 5n);
      return [alice, 5n, sign(message, saved.edSeed), pk];
    }
    if (name === "move-pin" && circuit === "transfer") {
      const message = mod.pureCircuits.moveMessage(pad("transfer"), here, alice, bob, 2n);
      return [alice, bob, 2n, sign(message, saved.edSeed), pk];
    }
    if (name === "move-pin" && circuit === "burn") {
      const message = mod.pureCircuits.moveMessage(pad("burn"), here, alice, pad(""), 1n);
      return [alice, 1n, sign(message, saved.edSeed), pk];
    }
    if (name === "intent-pin" && circuit === "submit") return intentWords();
    if (name === "reader-7" && circuit === "record") {
      const receipt = readerReceipt();
      return [receipt, receipt];
    }
    if (name === "reader-link" && circuit === "admitFrom") {
      const book = saved.contracts["reader-7"]?.address;
      if (!book) throw new Error("reader-7 is not deployed");
      return [{ bytes: runtime.encodeContractAddress(book) }, ...readerFields()];
    }
    if (name === "continuity-pin" && circuit === "bind") return continuityWords();
    throw new Error(`no args for ${name} ${circuit}`);
  };
  const circuitId = circuit.startsWith("register") ? "register" : circuit;
  const args = await argsOf();
  if (name === "exit-link" && circuit === "admitFrom") {
    const book = String(saved.contracts["holder-exit"].address).toLowerCase();
    const holder = await import(join(REPO_ROOT, "managed", "holder-exit", "contract", "index.js"));
    providers.contractModuleProvider = {
      resolve(callee) {
        const hex = String(callee).replace(/^0x/, "").toLowerCase();
        return hex === book ? async () => holder : undefined;
      },
    };
  }
  if (name === "reader-link" && circuit === "admitFrom") {
    const book = String(saved.contracts["reader-7"].address).toLowerCase();
    const reader = await import(join(REPO_ROOT, "managed", "reader-7", "contract", "index.js"));
    providers.contractModuleProvider = {
      resolve(callee) {
        const hex = String(callee).replace(/^0x/, "").toLowerCase();
        return hex === book ? async () => reader : undefined;
      },
    };
  }
  log(`building ${name} ${circuitId}`);
  const made = await createUnprovenCallTx(providers, {
    compiledContract: compiled,
    contractAddress: current.address,
    privateStateId: name,
    circuitId,
    args,
  });
  writeBin(`${name}-${circuit}-unproven.bin`, made.private.unprovenTx.serialize());
  return stop(80);
}

function maintenanceUnbound(update) {
  const noProof = { check: async () => [], prove: async () => new Uint8Array(), lookupKey: async () => undefined };
  const unproven = ledger.Transaction.fromParts(
    "preview",
    undefined,
    undefined,
    ledger.Intent.new(new Date(Date.now() + 3600_000)).addMaintenanceUpdate(update),
  );
  return unproven.prove(noProof, ledger.CostModel.initialCostModel());
}

async function buildHandoff(name) {
  const saved = loadPrivate();
  const current = rowOf(saved, name);
  if (!current.address || !current.deployKey) throw new Error(`${name} has no deploy key`);
  if (current.txs?.handoff) {
    log(`${name} handoff already submitted`);
    return stop(0);
  }
  const seen = await authorityOf(INDEXER, current.address);
  if (seen?.committee?.length === 3 && Number(seen.threshold) === 2) {
    current.txs.handoff = current.txs.handoff ?? "already";
    savePrivate(saved);
    log(`${name} already 2-of-3`);
    return stop(0);
  }
  const members = JSON.parse(readFileSync(join(REPO_ROOT, "evidence", "fresh-committee-public.json"), "utf8")).members;
  const nextAuthority = committeeAuthority(members, 2, BigInt(seen.counter) + 1n);
  const update = buildReplaceUpdate({
    address: current.address,
    againstCounter: BigInt(seen.counter),
    nextAuthority,
    signers: [{ index: 0, signingKey: current.deployKey }],
  });
  const unbound = await maintenanceUnbound(update);
  writeBin(`${name}-handoff-unbound.bin`, unbound.serialize());
  log(`${name} handoff unbound`);
  return stop(82);
}

async function buildReplace(name, op) {
  const saved = loadPrivate();
  const current = rowOf(saved, name);
  if (!current.address) throw new Error(`${name} has no address`);
  if (current.txs?.replace) {
    log(`${name} verifier replace already submitted`);
    return stop(0);
  }
  const seen = await contractQuery(current.address);
  assertNotFrozen(current.address);
  const circuit = op || (name === "reader-7" ? "stored" : "submit");
  const vk = readFileSync(join(REPO_ROOT, "managed", name, "keys", `${circuit}.verifier`));
  const updates = [
    new ledger.VerifierKeyRemove(circuit, new ledger.ContractOperationVersion("v4")),
    new ledger.VerifierKeyInsert(circuit, new ledger.ContractOperationVersionedVerifierKey("v4", new Uint8Array(vk))),
  ];
  const members = ["member-0.json", "member-1.json"].map((file, index) => {
    const body = JSON.parse(readFileSync(join(HOME, "committee", file), "utf8"));
    hide(typeof body.signingKey === "string" ? body.signingKey : body.signingKey?.value);
    return { index, signingKey: body.signingKey };
  });
  let update = new ledger.MaintenanceUpdate(current.address, updates, BigInt(seen.maintenanceAuthority.counter));
  const payload = update.dataToSign;
  for (const signer of members) update = update.addSignature(BigInt(signer.index), ledger.signData(signer.signingKey, payload));
  const unbound = await maintenanceUnbound(update);
  writeBin(`${name}-replace-unbound.bin`, unbound.serialize());
  log(`${name} verifier replace unbound`);
  return stop(82);
}

async function balance(inPath, outPath) {
  const { fee } = await openFee();
  try {
    await fee.wallet.waitForSyncedState();
  } catch (error) {
    log(`sync before balance ${redact(error).slice(0, 140)}`);
  }
  const adopted = fee.wallet.adoptTransaction(new Uint8Array(readFileSync(inPath)), "Unbound");
  const recipe = await fee.wallet.balanceUnboundTransaction(adopted, { ttl: new Date(Date.now() + 3600_000) });
  const signed = await fee.wallet.signRecipe(recipe, (data) => fee.keystore.signDataAsync(data));
  if (!signed.balancingTransaction) {
    log("no balancing transaction");
    return stop(0);
  }
  const bytes = signed.balancingTransaction.serialize();
  mkdirSync(outPath.slice(0, outPath.lastIndexOf("/")) || ".", { recursive: true, mode: 0o700 });
  writeFileSync(outPath, Buffer.from(bytes), { mode: 0o600 });
  chmodSync(outPath, 0o600);
  log(`fee unproven ${Buffer.from(bytes).length}`);
  return stop(81);
}

function idsOf(wallet, tx) {
  const raw = wallet.accept(tx).identifiers?.() ?? [];
  return [...raw].map((item) => (typeof item === "string" ? item : Buffer.from(item).toString("hex")));
}

function errorText(error) {
  return redact(`${safeError(error, hidden)}\n${inspect(error, { depth: 5 })}`);
}

async function land(name, unbound, feeUnproven, feeUnbound, label) {
  for (let submitAttempt = 1; submitAttempt <= 3; submitAttempt += 1) {
    try {
      await finish(unbound, feeUnbound, label);
      return;
    } catch (error) {
      const text = errorText(error);
      log(`submit ${submitAttempt} ${text.slice(0, 240)}`);
      if (!/196|DustDoubleSpend|dust/i.test(text) || submitAttempt === 3) throw error;
      rmSync(feeUnbound, { force: true });
      rmSync(feeUnproven, { force: true });
      const { fee } = await openFee();
      try {
        await fee.wallet.waitForSyncedState();
      } catch (syncError) {
        log(`resync ${redact(syncError).slice(0, 140)}`);
      }
      await sleep(20_000);
      const feeCode = await balance(unbound, feeUnproven);
      if (feeCode === 81) proveFile(name, feeUnproven, feeUnbound);
    }
  }
}

async function finish(basePath, feePath, label) {
  const { fee } = await openFee();
  const base = fee.wallet.adoptTransaction(new Uint8Array(readFileSync(basePath)), "Unbound");
  const provedFee = fee.wallet.adoptTransaction(new Uint8Array(readFileSync(feePath)), "Unbound");
  const merged = fee.wallet.accept(base).merge(fee.wallet.accept(provedFee)).bind();
  const finalized = fee.wallet.seal("Finalized", merged, base.protocolVersion ?? fee.wallet.currentVersion());
  const candidates = idsOf(fee.wallet, finalized);
  const submitted = await fee.wallet.submitTransaction(finalized);
  const fallback = idOf(submitted);
  if (fallback && !candidates.includes(fallback)) candidates.push(fallback);
  log(`submitted ${label} identifiers ${candidates.length}`);
  let found = null;
  let tx = null;
  for (const item of candidates) {
    for (let attempt = 1; attempt <= 24 && !found?.block?.height; attempt += 1) {
      found = await indexerLookup(item, INDEXER).catch(() => null);
      if (!found?.block?.height) await sleep(10_000);
    }
    if (found?.block?.height) {
      tx = item;
      break;
    }
  }
  if (!found?.block?.height) throw new Error(`${label} submitted but not indexed`);
  const [name, circuit] = label.split(":");
  const saved = loadPrivate();
  const current = rowOf(saved, name);
  if (circuit === "deploy") current.deployTx = tx;
  else current.txs[circuit] = tx;
  current.last = { tx, hash: found.hash, block: found.block.height, circuit };
  savePrivate(saved);
  log(`indexed ${label} block ${found.block.height}`);
  publish();
}

function publish() {
  const saved = loadPrivate();
  const contracts = {};
  for (const [name, row] of Object.entries(saved.contracts ?? {})) {
    contracts[name] = {
      address: row.address ?? null,
      deployTx: row.deployTx ?? null,
      txs: row.txs ?? {},
      last: row.last ?? null,
    };
  }
  publicWrite("gap-close-preview.json", {
    profile: "gap-close",
    network: "preview",
    readAt: new Date().toISOString(),
    contracts,
    claims: "New contracts only. Live hybrid-7, Mode 1, Mode 2, hybrid-4s, hybrid-5, hybrid-6, exit-1, and token-1 were not edited. reader-7 is a fresh witness-free reader. Its stored verifier key is replaced after a 2-of-3 handoff. continuity-pin stores the public Keel bind and does not spend Cardano. Proofs ran on the public GitHub runner. Not ML-DSA. Not mainnet.",
  });
}

function proveFile(contract, input, output) {
  let last = "none";
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      execFileSync("node", ["scripts/fresh/prove-remote.mjs", "prove", contract, input, output], {
        cwd: REPO_ROOT,
        stdio: "inherit",
      });
      return;
    } catch (error) {
      last = redact(error);
      log(`prove ${attempt} ${last.slice(0, 180)}`);
      if (attempt === 3) throw error;
    }
  }
  throw new Error(last);
}

async function one(kind, name, circuit) {
  const stem = kind === "deploy" ? `${name}-deploy` : kind === "call" ? `${name}-${circuit}` : `${name}-${kind}`;
  const unproven = join(GAPS, `${stem}-unproven.bin`);
  const unbound = join(GAPS, `${stem}-unbound.bin`);
  const feeUnproven = join(GAPS, `${stem}-fee-unproven.bin`);
  const feeUnbound = join(GAPS, `${stem}-fee-unbound.bin`);
  if (kind === "which") {
    const saved = loadPrivate();
    saved.which = name === "bob" ? "bob" : "alice";
    savePrivate(saved);
    log(`witness ${saved.which}`);
    return;
  }
  const saved = loadPrivate();
  const current = saved.contracts?.[name];
  const done = kind === "deploy" ? current?.deployTx : current?.txs?.[kind === "call" ? circuit : kind];
  if (done) {
    log(`${name} ${circuit || kind} already indexed`);
    return;
  }
  const label = `${name}:${kind === "call" ? circuit : kind}`;
  if (existsSync(unbound) && existsSync(feeUnbound)) {
    log(`resuming submit ${label}`);
    await land(name, unbound, feeUnproven, feeUnbound, label);
    return;
  }
  let code = 0;
  if (existsSync(unbound)) {
    log(`resuming proved ${name} ${circuit || kind}`);
    code = 82;
  } else if (kind === "deploy") code = await buildDeploy(name);
  else if (kind === "call") code = await buildCall(name, circuit);
  else if (kind === "handoff") code = await buildHandoff(name);
  else if (kind === "replace") code = await buildReplace(name, circuit);
  else throw new Error(`unknown step ${kind}`);
  if (!code) return;
  if (code === 80) proveFile(name, unproven, unbound);
  let feeCode = 0;
  let last = "none";
  for (let attempt = 1; attempt <= 8; attempt += 1) {
    try {
      feeCode = await balance(unbound, feeUnproven);
      last = "";
      break;
    } catch (error) {
      last = redact(error);
      log(`balance ${attempt} ${last.slice(0, 180)}`);
      if (/dust|Insufficient/i.test(last)) {
        try {
          const { fee } = await openFee();
          const bal = await balances(fee);
          log(`dust now ${bal.dust}`);
          if (bal.dust === 0n) await registerForDust(fee);
          await waitForDust(fee, 1n, 3 * 60_000);
        } catch (waitError) {
          log(`dust wait ${redact(waitError).slice(0, 140)}`);
        }
      }
      await sleep(20_000);
    }
  }
  if (last) throw new Error(`balance refused: ${last.slice(0, 300)}`);
  if (feeCode === 81) proveFile(name, feeUnproven, feeUnbound);
  await land(name, unbound, feeUnproven, feeUnbound, label);
}

async function pipe(steps) {
  log(`pipe start ${steps.length}`);
  let last = "none";
  for (let attempt = 1; attempt <= 6 && !sharedFee; attempt += 1) {
    try {
      sharedFee = await openFee();
      last = "";
    } catch (error) {
      last = redact(error);
      log(`wallet open ${attempt} ${last.slice(0, 200)}`);
      await sleep(12_000);
    }
  }
  if (!sharedFee) throw new Error(`wallet open refused: ${last.slice(0, 300)}`);
  for (const step of steps) {
    const [kind, name, circuit] = step.split(":");
    log(`step ${step}`);
    await one(kind, name, circuit);
  }
  publish();
  log("pipe done");
}

function hexOf(bytes) {
  return Buffer.from(bytes).toString("hex");
}

async function ledgerView(name, address) {
  const contract = await contractQuery(address);
  if (!contract?.state) return { contract: null };
  const mod = await import(join(REPO_ROOT, "managed", name, "contract", "index.js"));
  const encoded = String(contract.state).replace(/^0x/, "");
  const state = runtime.ContractState.deserialize(Uint8Array.from(Buffer.from(encoded, "hex")));
  return { contract, view: mod.ledger(state.data) };
}

async function rereadThree() {
  const saved = loadPrivate();
  const reader = saved.contracts?.["reader-7"];
  const link = saved.contracts?.["reader-link"];
  const pin = saved.contracts?.["continuity-pin"];
  if (!reader?.address || !link?.address || !pin?.address) throw new Error("three contracts are not all deployed");
  const receipt = readerReceipt();
  const readerLedger = await ledgerView("reader-7", reader.address);
  const linkLedger = await ledgerView("reader-link", link.address);
  const pinLedger = await ledgerView("continuity-pin", pin.address);
  const authority = readerLedger.contract?.maintenanceAuthority;
  const members = JSON.parse(readFileSync(join(REPO_ROOT, "evidence", "fresh-committee-public.json"), "utf8")).members;
  const want = members.map((member) => committeeKeySha256FromVerifyingKey(member.verifyingKey)).sort();
  const got = (authority?.committee ?? []).map((member) => committeeKeySha256FromIndexerHex(member.key)).sort();
  const storedHex = readerLedger.view.exitReceipt.member(receipt) ? hexOf(readerLedger.view.exitReceipt.lookup(receipt)) : null;
  const holder = pad("gap-holder");
  const admittedHex = linkLedger.view.admitted.member(holder) ? hexOf(linkLedger.view.admitted.lookup(holder)) : null;
  const digests = circuitVerifierDigests(readerLedger.contract.state);
  const storedKey = digests.find((row) => row.op === "stored");
  const fileKey = createHash("sha256").update(readFileSync(join(REPO_ROOT, "managed", "reader-7", "keys", "stored.verifier"))).digest("hex");
  const evidence = {
    profile: "three-gaps",
    network: "preview",
    readAt: new Date().toISOString(),
    notEdited: {
      hybrid7: "0e08840588ea01fd61bbefbdcf12ecbf36d99f2a793808f588cde05f93af2659",
      mode1: "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c",
      mode2: "7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2",
      hybrid4s: "ca9d320d58383b9d78caf4eb16b212620749a229e93d65a568739a82fc7d5b39",
      hybrid5: "8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e",
      hybrid6: "58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df",
    },
    reader: {
      contract: reader.address,
      deployTx: reader.deployTx ?? null,
      recordTx: reader.txs?.record ?? null,
      handoffTx: reader.txs?.handoff ?? null,
      replaceTx: reader.txs?.replace ?? null,
      receipt: hexOf(receipt),
      stored: storedHex,
      storedMatchesReceipt: storedHex === hexOf(receipt),
      committeeLength: authority?.committee?.length ?? null,
      threshold: authority ? Number(authority.threshold) : null,
      counter: authority ? Number(authority.counter) : null,
      committeeSha256Match: got.join(",") === want.join(","),
      storedVerifierSha256: storedKey?.sha256 ?? null,
      storedVerifierFileSha256: fileKey,
      verifierReplaced: storedKey?.sha256 === fileKey,
    },
    link: {
      contract: link.address,
      deployTx: link.deployTx ?? null,
      admitTx: link.txs?.admitFrom ?? null,
      admitted: admittedHex,
      admittedMatchesReceipt: admittedHex === hexOf(receipt),
    },
    continuity: {
      contract: pin.address,
      deployTx: pin.deployTx ?? null,
      bindTx: pin.txs?.bind ?? null,
      bound: hexOf(pinLedger.view.bound),
      digest: hexOf(pinLedger.view.digest),
      spentTx: hexOf(pinLedger.view.spentTx),
      boundMatch: hexOf(pinLedger.view.bound) === KEEL_BOUND,
      digestMatch: hexOf(pinLedger.view.digest) === KEEL_DIGEST,
      spentMatch: hexOf(pinLedger.view.spentTx) === KEEL_SPENT,
      cardanoNote: "The three 21 ADA outputs were already spent on Cardano preprod. This Midnight call stores that settlement and the Keel digest. It does not spend ADA.",
    },
    claims: "Fresh Preview contracts. Live hybrid-7 was not given a new circuit. Frozen one-key and empty committees were not sent a maintenance update. The fresh reader was handed to the 2-of-3 and its stored verifier key was replaced. Continuity is the indexed Keel bind. Not ML-DSA. Not mainnet.",
  };
  publicWrite("three-gaps-preview.json", evidence);
  log(`reader stored ${evidence.reader.storedMatchesReceipt} committee ${evidence.reader.committeeLength}/${evidence.reader.threshold} vk ${evidence.reader.verifierReplaced}`);
  log(`link admitted ${evidence.link.admittedMatchesReceipt} continuity ${evidence.continuity.boundMatch}`);
  if (!evidence.reader.storedMatchesReceipt || !evidence.link.admittedMatchesReceipt || !evidence.continuity.boundMatch) process.exit(2);
  if (evidence.reader.committeeLength !== 3 || evidence.reader.threshold !== 2 || !evidence.reader.verifierReplaced) process.exit(2);
}

const THREE_STEPS = [
  "deploy:reader-7",
  "call:reader-7:record",
  "deploy:reader-link",
  "call:reader-link:admitFrom",
  "handoff:reader-7",
  "replace:reader-7:stored",
  "deploy:continuity-pin",
  "call:continuity-pin:bind",
];

async function pipe3() {
  await pipe(THREE_STEPS);
  await rereadThree();
}

const [phase, a, b, c] = process.argv.slice(2);
process.on("unhandledRejection", (error) => {
  log(`unhandled ${errorText(error).slice(0, 300)}`);
});
try {
  let code = 0;
  if (phase === "committee") await readCommittee();
  else if (phase === "deploy") code = await buildDeploy(a);
  else if (phase === "call") code = await buildCall(a, b);
  else if (phase === "which") {
    const saved = loadPrivate();
    saved.which = a === "bob" ? "bob" : "alice";
    savePrivate(saved);
    log(`witness ${saved.which}`);
  } else if (phase === "handoff") code = await buildHandoff(a);
  else if (phase === "replace") code = await buildReplace(a);
  else if (phase === "balance") code = await balance(a, b);
  else if (phase === "finish") await finish(a, b, c);
  else if (phase === "pipe") await pipe(process.argv.slice(3));
  else if (phase === "pipe3") await pipe3();
  else if (phase === "reread") await rereadThree();
  else throw new Error("usage: committee|deploy|call|which|handoff|replace|balance|finish|pipe|pipe3|reread");
  process.exit(code || 0);
} catch (error) {
  log(errorText(error).slice(0, 500));
  process.exit(1);
}

