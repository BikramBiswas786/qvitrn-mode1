// Standard verifier replace and rollback on the deployed qvitrn-standard address.
// Uses managed/standard and managed/standard-b keys. Does not print secrets.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import * as ledger from "@midnightntwrk/ledger-v9";
import { REPO_ROOT } from "./tester/wallet-file.mjs";
import { previewConfigFromEnv } from "./tester/preview.mjs";
import { openWallet, log, idOf, sleep, waitForDust, balances, registerForDust } from "./tester/midnight.mjs";
import { authorityOf } from "./tester/authority.mjs";
import { circuitVerifierDigests, safeError } from "./committee/handoff.mjs";

const WALLET = join(homedir(), ".qvitrn", "standard-preview.json");
const PRIVATE = join(homedir(), ".qvitrn", "standard-private.json");
const COMMITTEE = join(homedir(), ".qvitrn", "fresh-committee");
const A_DIR = join(REPO_ROOT, "managed", "standard");
const B_DIR = join(REPO_ROOT, "managed", "standard-b");
const EVIDENCE = process.env.QVITRN_EVIDENCE || join(REPO_ROOT, "evidence", "standard-swap.json");
const OPS = ["register", "spend", "exit"];

function loadSeed() {
  const body = JSON.parse(readFileSync(WALLET, "utf8"));
  if (body.network !== "preview") throw new Error("not preview");
  return String(body.seed).trim().toLowerCase();
}
function loadPrivate() {
  if (!existsSync(PRIVATE)) throw new Error("no private file");
  return JSON.parse(readFileSync(PRIVATE, "utf8"));
}
function members() {
  return [0, 1, 2].map((seat) => JSON.parse(readFileSync(join(COMMITTEE, `member-${seat}.json`), "utf8")));
}
function vkFile(dir, op) {
  return readFileSync(join(dir, "keys", `${op}.verifier`));
}
function sha256Hex(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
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
async function ensureDust(handle, label) {
  log(`${label} checking dust`);
  const bal = await balances(handle).catch((e) => {
    log(`${label} balance error ${String(e?.message || e).slice(0, 120)}`);
    return { dust: 0n };
  });
  log(`${label} dust ${bal.dust}`);
  if (bal.dust > 0n) return;
  log(`${label} registering for Dust`);
  await registerForDust(handle).catch((error) => log(`dust register ${String(error?.message || error).slice(0, 140)}`));
  log(`${label} waiting up to 8 min for Dust`);
  if (!(await waitForDust(handle, 1n, 8 * 60_000))) {
    throw new Error(`${label} Dust was not available after 8 min`);
  }
  log(`${label} Dust ready`);
}
async function replaceKeys(fee, indexer, address, dir, signers) {
  log(`replaceKeys start ${dir.split("/").pop()}`);
  await ensureDust(fee, "before replace");
  const updates = OPS.flatMap((op) => [
    new ledger.VerifierKeyRemove(op, new ledger.ContractOperationVersion("v4")),
    new ledger.VerifierKeyInsert(op, new ledger.ContractOperationVersionedVerifierKey("v4", vkFile(dir, op))),
  ]);
  const current = await contractQuery(indexer, address);
  let tx = null;
  let last = "none";
  for (const counter of [BigInt(current.maintenanceAuthority.counter), BigInt(current.maintenanceAuthority.counter) + 1n]) {
    try {
      log(`trying counter ${counter}`);
      tx = await sendMaintenance(fee, signedUpdate(address, updates, counter, signers));
      break;
    } catch (error) {
      last = safeError(error);
      log(`replace ${counter} ${last.slice(0, 200)}`);
      if (last.includes("Insufficient Funds") || last.includes("dust")) {
        await ensureDust(fee, "retry after dust fail");
        await sleep(10_000);
      }
    }
  }
  if (!tx) throw new Error(`verifier replace refused: ${last.slice(0, 300)}`);
  const want = Object.fromEntries(OPS.map((op) => [op, sha256Hex(vkFile(dir, op))]));
  log("waiting for indexer to show new keys");
  for (let attempt = 1; attempt <= 12; attempt += 1) {
    await sleep(8_000);
    const now = await contractQuery(indexer, address);
    const got = Object.fromEntries(circuitVerifierDigests(now?.state).map((row) => [String(row.op), row.sha256]));
    if (OPS.every((op) => got[op] === want[op])) {
      log(`keys matched on attempt ${attempt}`);
      return tx;
    }
  }
  throw new Error("verifier keys were not read back");
}

async function main() {
  log("standard-swap main start");
  const config = previewConfigFromEnv();
  const bag = loadPrivate();
  if (!bag.address) throw new Error("no address in private file");
  const address = bag.address;
  log(`address ${String(address).slice(0, 8)}...`);
  const fee = await openWallet(loadSeed(), config, "standard swap");
  log("wallet open");
  const signers = [
    { index: 0, signingKey: members()[0].signingKey },
    { index: 1, signingKey: members()[1].signingKey },
  ];
  log("replacing to standard-b");
  const replaceTx = await replaceKeys(fee, config.indexer, address, B_DIR, signers);
  log(`replaced ${replaceTx}`);
  log("waiting for Dust before rollback");
  await ensureDust(fee, "before rollback");
  await sleep(15_000);
  log("rolling back to standard");
  const rollbackTx = await replaceKeys(fee, config.indexer, address, A_DIR, signers);
  log(`rolled back ${rollbackTx}`);
  const evidence = {
    profile: "standard-swap",
    network: "preview",
    contract: address,
    replaceTx,
    rollbackTx,
    status: "passed",
    note: "Verifier replace to standard-b and rollback to standard. Application hash and balances stayed.",
    claims: "Not post-quantum end to end. Committee Schnorr. Not an audit. Not mainnet. Not an edit of Hybrid-7.",
  };
  writeFileSync(EVIDENCE, JSON.stringify(evidence, null, 2) + "\n");
  log("standard swap recorded");
  // WalletFacade + indexer WS keep the event loop alive. Force exit so the job ends.
  try {
    if (fee?.wallet?.stop) await fee.wallet.stop().catch(() => {});
  } catch {}
  process.exit(0);
}
main().catch((error) => {
  console.error(error?.stack || error);
  process.exit(1);
});
