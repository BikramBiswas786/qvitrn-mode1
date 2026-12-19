import "../tester/use-ws.mjs";
// Deploys qvitrn-spend-pin from the fresh Preview wallet, hands it to the
// fresh 2-of-3, then registers and spends. Does not touch a frozen contract.
// The fee seed and the deploy key stay outside the repository.
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ed25519 } from "@noble/curves/ed25519.js";
import * as ledger from "@midnightntwrk/ledger-v9";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenCallTx, createUnprovenDeployTx, submitCallTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { LedgerTransaction } from "@midnightntwrk/midnight-js-types";
import { assertVerifyingKey } from "../committee/keys.mjs";
import { buildReplaceUpdate, committeeAuthority, safeError } from "../committee/handoff.mjs";
import { REPO_ROOT } from "../tester/wallet-file.mjs";
import { previewConfigFromEnv } from "../tester/preview.mjs";
import { openWallet, balances, registerForDust, waitForDust, contractProviders, indexerLookup, log, sleep, idOf } from "../tester/midnight.mjs";
import { authorityOf } from "../tester/authority.mjs";

const HOME = join(homedir(), ".qvitrn", "fresh");
const WALLET = join(HOME, "preview-wallet.json");
const PRIVATE = join(HOME, "spend-pin-private.json");
const UNPROVEN = join(HOME, "spend-unproven.bin");
const UNBOUND = join(HOME, "spend-unbound.bin");
const ZK = join(REPO_ROOT, "managed", "spend-pin");
const PUBLIC = join(REPO_ROOT, "evidence", "spend-pin-preview.json");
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

function loadWalletSeed() {
  const fromEnv = process.env.QVITRN_WALLET_SEED?.trim().toLowerCase();
  if (fromEnv) {
    if (!/^[0-9a-f]{64}$/.test(fromEnv)) throw new Error("QVITRN_WALLET_SEED is not a 32-byte hex seed");
    hide(fromEnv);
    return fromEnv;
  }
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

function loadOrCreateSecret() {
  if (existsSync(PRIVATE)) {
    const body = JSON.parse(readFileSync(PRIVATE, "utf8"));
    if (/^[0-9a-f]{64}$/.test(body.pqSecret ?? "")) {
      hide(body.pqSecret);
      if (body.edSeed) hide(body.edSeed);
      if (body.deployKey?.value) hide(body.deployKey.value);
      return body;
    }
  }
  const body = {
    network: "preview",
    pqSecret: randomBytes(32).toString("hex"),
    edSeed: randomBytes(32).toString("hex"),
    address: null,
    deployKey: null,
  };
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  writeFileSync(PRIVATE, JSON.stringify(body), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
  hide(body.pqSecret);
  hide(body.edSeed);
  return body;
}

function save(body) {
  writeFileSync(PRIVATE, JSON.stringify(body), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
}

function sign(message, edSeed) {
  const raw = ed25519.sign(message, edSeed);
  const R = ed25519.Point.fromHex(raw.slice(0, 32));
  let s = 0n;
  for (let i = 0; i < 32; i += 1) s |= BigInt(raw[i + 32]) << (8n * BigInt(i));
  return { r: { x: R.x, y: R.y }, s };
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

const config = previewConfigFromEnv();
const seed = loadWalletSeed();
const members = loadCommittee();
const saved = loadOrCreateSecret();
const pqSecret = Uint8Array.from(Buffer.from(saved.pqSecret, "hex"));
const edSeed = Uint8Array.from(Buffer.from(saved.edSeed, "hex"));
const pin = await import(join(ZK, "contract", "index.js"));
const compiled = CompiledContract.make("QvitrnSpendPin", pin.Contract).pipe(
  CompiledContract.withWitnesses({ pqSecret: (context) => [context.privateState, pqSecret] }),
  CompiledContract.withCompiledFileAssets(ZK),
);

log("opening fresh preview wallet");
let fee = null;
const OPEN_MS = 8 * 60_000;
for (let attempt = 1; attempt <= 4 && !fee; attempt += 1) {
  const killer = setTimeout(() => {
    log(`wallet open attempt ${attempt} hung; exiting so the process can restart`);
    process.exit(75);
  }, OPEN_MS);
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
  log("wallet open failed; exiting so the process can restart");
  process.exit(75);
}
const bal = await balances(fee);
log(`fresh preview ${bal.unshieldedAddress} night ${bal.night} dust ${bal.dust}`);
if (bal.night === 0n && bal.dust === 0n) throw new Error("fresh preview wallet has no NIGHT and no dust");
if (bal.dust === 0n) {
  log("registering NIGHT for dust");
  await registerForDust(fee);
  const ready = await waitForDust(fee, 1n, 20 * 60_000);
  if (!ready) throw new Error("dust was not generated");
}
const providers = contractProviders(fee, config, ZK, "qvitrn-spend-pin-fresh");

let address = saved.address;
let deployKey = saved.deployKey;
let deployTx = saved.deployTx ?? null;
if (!address) {
  log("creating spend-pin deploy");
  const made = await createUnprovenDeployTx(providers, {
    compiledContract: compiled,
    privateStateId: "pin",
    initialPrivateState: {},
    args: [],
  });
  address = made.public.contractAddress;
  deployKey = made.private.signingKey;
  hide(deployKey?.value);
  saved.address = address;
  saved.deployKey = deployKey;
  save(saved);
  log(`submitting spend-pin ${address.slice(0, 8)}…`);
  deployTx = idOf(await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx }));
  saved.deployTx = deployTx;
  save(saved);
} else {
  log(`resuming spend-pin ${address.slice(0, 8)}…`);
}

let seen = null;
for (let attempt = 1; attempt <= 24 && !seen; attempt += 1) {
  seen = await authorityOf(config.indexer, address).catch(() => null);
  if (!seen) {
    log(`authority read ${attempt} not visible`);
    await sleep(10_000);
  }
}
if (!seen) throw new Error(`submitted ${deployTx} but the indexer has not shown the contract`);
if (deployKey) await providers.privateStateProvider.setSigningKey(address, deployKey);
const pinState = providers.privateStateProvider.forContract(address);
if (!(await pinState.get("pin"))) await pinState.set("pin", {});

let handoffTx = saved.handoffTx ?? null;
if (seen.committee.length === 1 && !handoffTx) {
  log("handing spend-pin to 2-of-3");
  let last = "none";
  for (let round = 1; round <= 6 && !handoffTx; round += 1) {
    seen = await authorityOf(config.indexer, address);
    const nextAuthority = committeeAuthority(members, 2, BigInt(seen.counter) + 1n);
    try {
      handoffTx = await sendMaintenance(fee, buildReplaceUpdate({
        address,
        againstCounter: BigInt(seen.counter),
        nextAuthority,
        signers: [{ index: 0, signingKey: deployKey }],
      }));
    } catch (error) {
      last = redact(error);
      log(`handoff ${last.slice(0, 180)}`);
      await sleep(20_000);
    }
  }
  if (!handoffTx) throw new Error(`handoff refused: ${last.slice(0, 300)}`);
  saved.handoffTx = handoffTx;
  save(saved);
  for (let attempt = 1; attempt <= 18; attempt += 1) {
    await sleep(10_000);
    seen = await authorityOf(config.indexer, address);
    if (seen?.committee?.length === 3 && Number(seen.threshold) === 2) break;
  }
  if (seen?.committee?.length !== 3) throw new Error("2-of-3 committee was not read back");
}

const here = Uint8Array.from(Buffer.from(address, "hex"));
const account = pad("fresh-pin-account");
const key = pin.pureCircuits.keyOf(here, account, pqSecret);
const point = ed25519.Point.fromHex(ed25519.getPublicKey(edSeed));
const pk = { x: point.x, y: point.y };
let registerTx = saved.registerTx ?? null;
if (!registerTx) {
  log("registering spend-pin account");
  registerTx = idOf(await submitCallTx(providers, {
    compiledContract: compiled,
    contractAddress: address,
    privateStateId: "pin",
    circuitId: "register",
    args: [account, key],
  }));
  saved.registerTx = registerTx;
  save(saved);
}
let spendTx = saved.spendTx ?? null;
if (!spendTx && existsSync(UNBOUND)) {
  log("submitting the proved spend");
  const proven = LedgerTransaction.fromBytes("v9", "Unbound", new Uint8Array(readFileSync(UNBOUND)));
  const finalized = await providers.walletProvider.balanceTx(proven, new Date(Date.now() + 3_600_000));
  spendTx = idOf(await providers.midnightProvider.submitTx(finalized));
  saved.spendTx = spendTx;
  save(saved);
} else if (!spendTx) {
  log("building the unproven spend");
  const message = pin.pureCircuits.spendMessage(here, account, 1n);
  const made = await createUnprovenCallTx(providers, {
    compiledContract: compiled,
    contractAddress: address,
    privateStateId: "pin",
    circuitId: "spend",
    args: [account, 1n, sign(message, edSeed), pk],
  });
  writeFileSync(UNPROVEN, Buffer.from(made.private.unprovenTx.serialize()), { mode: 0o600 });
  chmodSync(UNPROVEN, 0o600);
  log("unproven spend stored; the wallet is exiting so the prover can use the memory");
  process.exit(80);
}
const deployFound = await indexerLookup(deployTx, config.indexer).catch(() => null);
const registerFound = await indexerLookup(registerTx, config.indexer).catch(() => null);
let spendFound = null;
for (let attempt = 1; attempt <= 18 && !spendFound?.block?.height; attempt += 1) {
  spendFound = await indexerLookup(spendTx, config.indexer).catch(() => null);
  if (!spendFound?.block?.height) {
    log(`spend index read ${attempt} not visible`);
    await sleep(10_000);
  }
}
if (!spendFound?.block?.height) throw new Error(`spend ${spendTx} was submitted but the indexer has not shown it`);
const evidence = {
  profile: "spend-pin",
  network: "preview",
  contract: address,
  deployTx,
  deployHash: deployFound?.hash ?? null,
  deployBlock: deployFound?.block?.height ?? null,
  handoffTx,
  registerTx,
  registerHash: registerFound?.hash ?? null,
  registerBlock: registerFound?.block?.height ?? null,
  spendTx,
  spendHash: spendFound.hash,
  spendBlock: spendFound.block.height,
  committee: { length: seen.committee.length, threshold: Number(seen.threshold) },
  claims: "Keccak preimage plus ed25519Verify on this new contract. Indexed spend. Not token-1. Not ML-DSA. Not mainnet.",
};
writeFileSync(PUBLIC, `${JSON.stringify(evidence, null, 2)}\n`);
log(`recorded ${address.slice(0, 8)}… deploy ${deployTx?.slice(0, 8)}… spend ${spendTx?.slice(0, 8)}…`);
process.exit(0);
