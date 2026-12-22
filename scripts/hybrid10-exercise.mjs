// Register, issue, and transfer on the deployed hybrid-10 contract.
// Each proof is posted with curl after this process releases the prover key.
// Does not print seeds or witnesses.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenCallTx } from "@midnightntwrk/midnight-js-contracts";
import { LedgerTransaction, zkConfigToProvingKeyMaterial } from "@midnightntwrk/midnight-js-types";
import { NodeZkConfigProvider } from "@midnightntwrk/midnight-js-node-zk-config-provider";
import { createCheckPayload, createProvingPayload, parseCheckResult } from "@midnightntwrk/midnight-js-protocol/v9";
import { CostModel, ContractState, Transaction } from "@midnightntwrk/ledger-v9";
import * as ocrt from "@midnightntwrk/onchain-runtime-v4";
import { REPO_ROOT } from "./tester/wallet-file.mjs";
import { previewConfigFromEnv, assertLocalProofServer } from "./tester/preview.mjs";
import { openWallet, contractProviders, indexerLookup, log, idOf, balances, sleep } from "./tester/midnight.mjs";

const WALLET = join(homedir(), ".qvitrn", "hybrid9-preview.json");
const PRIVATE = process.env.QVITRN_H10_PRIVATE || join(homedir(), ".qvitrn", "hybrid10-private.json");
const ZK = join(REPO_ROOT, "managed", "hybrid10");
const EVIDENCE = process.env.QVITRN_H10_EVIDENCE || join(REPO_ROOT, "evidence", "hybrid10-preview.json");
const BODY = "/tmp/h10-prove-body.bin";
const OUT = "/tmp/h10-prove-out.bin";

function loadSeed() {
  const body = JSON.parse(readFileSync(WALLET, "utf8"));
  if (body.network !== "preview") throw new Error("REFUSED: wallet is not preview");
  return String(body.seed).trim().toLowerCase();
}
function loadPrivate() { return JSON.parse(readFileSync(PRIVATE, "utf8")); }
function savePrivate(body) {
  writeFileSync(PRIVATE, JSON.stringify(body, null, 2), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
}
function pad(text) {
  const out = new Uint8Array(32);
  out.set(new TextEncoder().encode(text));
  return out;
}
function hexOf(bytes) { return Buffer.from(bytes).toString("hex"); }
function bytesOf(hex) { return Uint8Array.from(Buffer.from(hex, "hex")); }

const zk = new NodeZkConfigProvider(ZK);
function circuitOf(keyLocation) {
  const text = String(keyLocation);
  const slash = text.lastIndexOf("/");
  const query = text.indexOf("?");
  if (slash >= 0) return text.slice(slash + 1, query >= 0 ? query : undefined);
  return text;
}
const provider = {
  async check(preimage, keyLocation) {
    const name = circuitOf(keyLocation);
    const material = name.startsWith("midnight/") ? undefined : zkConfigToProvingKeyMaterial(await zk.get(name));
    const payload = createCheckPayload(preimage, material?.ir);
    const response = await fetch("http://127.0.0.1:6300/check", {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: payload,
    });
    if (!response.ok) throw new Error(`check refused HTTP ${response.status}`);
    return parseCheckResult(new Uint8Array(await response.arrayBuffer()));
  },
  async prove(preimage, keyLocation, overwriteBindingInput) {
    const name = circuitOf(keyLocation);
    let material = zkConfigToProvingKeyMaterial(await zk.get(name));
    let payload = createProvingPayload(preimage, overwriteBindingInput, material);
    writeFileSync(BODY, Buffer.from(payload));
    payload = undefined;
    material = undefined;
    if (global.gc) global.gc();
    const sent = spawnSync("curl", [
      "-sf", "--max-time", "850",
      "-H", "Content-Type: application/octet-stream",
      "--data-binary", `@${BODY}`,
      "-o", OUT,
      "http://127.0.0.1:6300/prove",
    ], { encoding: "utf8" });
    if (sent.status !== 0) throw new Error(`prove refused ${(sent.stderr || "no response").slice(0, 180)}`);
    return new Uint8Array(readFileSync(OUT));
  },
  async lookupKey(keyLocation) {
    try {
      const name = circuitOf(keyLocation);
      if (name.startsWith("midnight/")) return undefined;
      return zkConfigToProvingKeyMaterial(await zk.get(name));
    } catch {
      return undefined;
    }
  },
};

await assertLocalProofServer("http://127.0.0.1:6300");
const { Contract, pureCircuits, ledger } = await import(join(ZK, "contract", "index.js"));
const config = previewConfigFromEnv();
const fee = await openWallet(loadSeed(), config, "hybrid-10 exercise");
const bal = await balances(fee);
log(`NIGHT ${bal.night} Dust ${bal.dust}`);
if (bal.dust === 0n) throw new Error("no Dust");
const bag = loadPrivate();
if (!bag.address || !bag.pqSecret) throw new Error("hybrid-10 is not deployed");
if (!bag.holderSecret) {
  bag.holderSecret = randomBytes(32).toString("hex");
  savePrivate(bag);
}
if (!bag.minterCurrent) bag.minterCurrent = bag.pqSecret;
const address = bag.address;
const here = bytesOf(address);
const providers = contractProviders(fee, config, ZK, "qvitrn-hybrid10");
if (bag.deployKey) await providers.privateStateProvider.setSigningKey(address, bag.deployKey);
const stored = providers.privateStateProvider.forContract(address);
if (!(await stored.get("hybrid10"))) await stored.set("hybrid10", {});

async function readAccount(account) {
  const read = await providers.publicDataProvider.queryContractState(address);
  if (!read?.contractState?.deserialize) return null;
  const decoded = read.contractState.deserialize({ v9: ContractState });
  const charged = new ocrt.ChargedState(ocrt.StateValue.decode(decoded.data.state.encode()));
  const view = ledger(charged);
  return {
    registered: Boolean(view.keyHash.member(account)),
    key: view.keyHash.member(account) ? hexOf(view.keyHash.lookup(account)) : null,
    balance: view.balances.member(account) ? String(view.balances.lookup(account)) : "0",
  };
}

async function call(circuitId, args, currentHex, nextHex) {
  const compiled = CompiledContract.make("QvitrnHybrid10", Contract).pipe(
    CompiledContract.withWitnesses({
      pqSecret: (context) => [context.privateState, bytesOf(currentHex)],
      nextSecret: (context) => [context.privateState, bytesOf(nextHex)],
    }),
    CompiledContract.withCompiledFileAssets(ZK),
  );
  const made = await createUnprovenCallTx(providers, {
    compiledContract: compiled,
    contractAddress: address,
    privateStateId: "hybrid10",
    circuitId,
    args,
  });
  const handle = LedgerTransaction.fromBytes("v9", "Unproven", new Uint8Array(made.private.unprovenTx.serialize()));
  const proven = await handle.deserialize({ v9: Transaction }).prove(provider, CostModel.initialCostModel());
  let last = "none";
  for (let round = 1; round <= 8; round += 1) {
    try {
      const finalized = await providers.walletProvider.balanceTx(
        LedgerTransaction.fromBytes("v9", "Unbound", new Uint8Array(proven.serialize())),
        new Date(Date.now() + 3_600_000),
      );
      const tx = idOf(await providers.midnightProvider.submitTx(finalized));
      for (let attempt = 1; attempt <= 24; attempt += 1) {
        const found = await indexerLookup(tx, config.indexer).catch(() => null);
        if (found?.block?.height) return found;
        log(`index ${attempt} waiting`);
        await sleep(10_000);
      }
      throw new Error(`submitted ${tx} but it was not indexed`);
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
      if (!/dust|Insufficient/i.test(last) || round === 8) throw error;
      log(`dust not ready, retry ${round}`);
      await sleep(20_000);
    }
  }
  throw new Error(last);
}

const minter = pureCircuits.accountOf(bytesOf(bag.pqSecret));
const holder = pureCircuits.accountOf(bytesOf(bag.holderSecret));
const evidence = JSON.parse(readFileSync(EVIDENCE, "utf8"));
evidence.steps = evidence.steps ?? {};

if (!bag.exercise?.registerMinter) {
  const secret = bytesOf(bag.pqSecret);
  const key = pureCircuits.keyOf(here, minter, secret);
  log("registering minter");
  const found = await call("register", [minter, key], bag.pqSecret, bag.pqSecret);
  bag.exercise = { ...(bag.exercise ?? {}), registerMinter: found.hash };
  savePrivate(bag);
  evidence.steps.registerMinter = { tx: found.hash, block: found.block.height };
  log(`minter registered at ${found.block.height}`);
  if (process.env.QVITRN_H10_ONE) process.exit(0);
}
if (!bag.exercise?.registerHolder) {
  const secret = bytesOf(bag.holderSecret);
  const key = pureCircuits.keyOf(here, holder, secret);
  log("registering holder");
  const found = await call("register", [holder, key], bag.holderSecret, bag.holderSecret);
  bag.exercise = { ...(bag.exercise ?? {}), registerHolder: found.hash };
  savePrivate(bag);
  evidence.steps.registerHolder = { tx: found.hash, block: found.block.height };
  log(`holder registered at ${found.block.height}`);
  if (process.env.QVITRN_H10_ONE) process.exit(0);
}
if (!bag.exercise?.issue) {
  const before = await readAccount(minter);
  const expectNow = hexOf(pureCircuits.keyOf(here, minter, bytesOf(bag.minterCurrent)));
  if (before?.key && before.key !== expectNow) throw new Error("chain commitment is not the saved secret. Nothing further was sent.");
  const nextHex = bag.pendingStep === "issue" && bag.pendingNext ? bag.pendingNext : randomBytes(32).toString("hex");
  bag.pendingNext = nextHex;
  bag.pendingStep = "issue";
  savePrivate(bag);
  const nextKey = pureCircuits.keyOf(here, minter, bytesOf(nextHex));
  log("issuing 25");
  const found = await call("spend", [minter, pad(""), pad("issue"), 25n, nextKey], bag.minterCurrent, nextHex);
  const after = await readAccount(minter);
  const expect = hexOf(nextKey);
  if (after?.key !== expect) throw new Error("issue indexed but the commitment did not rotate");
  bag.minterCurrent = nextHex;
  bag.exercise = { ...(bag.exercise ?? {}), issue: found.hash };
  savePrivate(bag);
  evidence.steps.issue = { tx: found.hash, block: found.block.height, balance: after.balance };
  log(`issued at ${found.block.height} balance ${after.balance}`);
  if (process.env.QVITRN_H10_ONE) process.exit(0);
}
if (!bag.exercise?.transfer) {
  const nextHex = bag.pendingStep === "transfer" && bag.pendingNext ? bag.pendingNext : randomBytes(32).toString("hex");
  bag.pendingNext = nextHex;
  bag.pendingStep = "transfer";
  savePrivate(bag);
  const nextKey = pureCircuits.keyOf(here, minter, bytesOf(nextHex));
  log("transferring 10");
  const found = await call("spend", [minter, holder, pad("transfer"), 10n, nextKey], bag.minterCurrent, nextHex);
  const after = await readAccount(minter);
  const dest = await readAccount(holder);
  if (after?.key !== hexOf(nextKey)) throw new Error("transfer indexed but the commitment did not rotate");
  if (dest?.balance !== "10") throw new Error(`holder balance is ${dest?.balance}, expected 10`);
  bag.minterCurrent = nextHex;
  bag.exercise = { ...(bag.exercise ?? {}), transfer: found.hash };
  savePrivate(bag);
  evidence.steps.transfer = { tx: found.hash, block: found.block.height, minterBalance: after.balance, holderBalance: dest.balance };
  log(`transferred at ${found.block.height} minter ${after.balance} holder ${dest.balance}`);
}
evidence.issued = true;
evidence.rotated = true;
writeFileSync(EVIDENCE, JSON.stringify(evidence, null, 2) + "\n");
log("hybrid-10 register, issue, and rotating transfer are indexed");
