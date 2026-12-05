// npm run five-wallet
// Five fresh Preview wallets: fund each with tNIGHT from your fee wallet, register that NIGHT
// for Dust (fees), deploy a fresh Mode 1 contract with wallet 1 as issuer, register all five
// accounts, issue to wallet 1, then pass tokens t1 -> t2 -> t3 -> t4 -> t5 -> t1.
// Writes evidence/runs-<YYYY-MM-DD>.json (public identifiers only); `npm run check-evidence`
// re-verifies it on the Preview indexer.
//
// Inputs (all outside the repo):
//   QVITRN_WALLET_FILE (default ~/.qvitrn/wallet.json) or QVITRN_WALLET_SEED  - fee wallet with tNIGHT
//   QVITRN_FIVE_FILE   (default ~/.qvitrn/five.json)   - created on first run, mode 0600
//   QVITRN_PASSPHRASE_FILE                              - seals the AES-256-GCM custody backups
//   QVITRN_CUSTODY_DIR (default ~/.qvitrn/mode1)       - Mode 1 secrets, store-first
import { preflight, loadPassphrase, loadOrCreateFive, saveFive, evidencePath, evidenceFiles, writeEvidence } from "./common.mjs";
import { loadFunderSeed } from "./wallet-file.mjs";
import { openWallet, balances, sendNight, registerForDust, waitForDust, contractProviders, indexerLookup, log, sleep, idOf } from "./midnight.mjs";
import { authorityOf, assertAuthorityLocked, keyForStorage, lockAuthority } from "./authority.mjs";
import { ensureSealedDeployKey, loadSealedDeployKey, removeSealedIfLocked, sealThenLock } from "./deploy-key.mjs";
import { resumeOrDeploy } from "./deploy.mjs";
import { attachRun } from "../evidence-run.mjs";
import { labelRun } from "../evidence-labels.mjs";
import { mode1DeploySteps, registerAccount, spendAccount, ZK_PATH } from "./mode1.mjs";
import { existsSync, readFileSync } from "node:fs";
import { installCliErrorHandler } from "./common.mjs";
installCliErrorHandler();

// Amounts are in the smallest on-chain unit. Defaults: 100_000_000 NIGHT units per wallet, and wait
// until each wallet holds 10^15 specks of Dust before it pays a fee. Override with env if needed.
const NIGHT_PER_WALLET = BigInt(process.env.QVITRN_NIGHT_PER_WALLET || "100000000");
const MIN_DUST = BigInt(process.env.QVITRN_MIN_DUST || "1000000000000000");

const { config, proofServerVersion, usableGb } = await preflight();
log(`preview ok; proof server ${proofServerVersion} on ${config.proofServer}; ${usableGb.toFixed(1)} GB RAM+swap`);
const passphrase = loadPassphrase();
const funderSeed = loadFunderSeed();
const { path: fivePath, five } = loadOrCreateFive();
log(`five-wallet file: ${fivePath} (${five.wallets.map((w) => w.name).join(", ")})`);

// One contract -> one evidence record: a re-run (e.g. the run step after --prepare, or after a crash)
// continues the record that already holds this contract, even if it is in an earlier day's file.
const holder = five.contract
  ? evidenceFiles().find((f) => (JSON.parse(readFileSync(f, "utf8")).runs ?? []).some((r) => r.contract === five.contract))
  : null;
const outPath = holder ?? evidencePath();
const evidence = existsSync(outPath)
  ? JSON.parse(readFileSync(outPath, "utf8"))
  : { network: "preview", profile: "qvitrn-hybrid-3", proofServer: proofServerVersion, runs: [] };
// --prepare: fund, deploy, seal the deploy key, then stop BEFORE the lock (CI uploads the sealed key in between).
const PREPARE = process.argv.includes("--prepare");
let run = { startedAt: new Date().toISOString(), contract: five.contract ?? null, wallets: [], entries: [] };
labelRun(run, null); // "tester, non-canonical"; conforming false until committee length 0 is read back
evidence.runs.push(run);
if (five.contract) run = attachRun(evidence, run, five.contract);
const record = async (entry) => {
  const found = entry.tx ? await indexerLookupWithWait(entry.tx) : null;
  if (entry.tx && run.entries.some((e) => e.op === entry.op && e.tx === entry.tx)) return null; // already recorded
  const row = { ...entry, indexerHash: found?.hash ?? null, block: found?.block?.height ?? null, blockHash: found?.block?.hash ?? null };
  run.entries.push(row);
  writeEvidence(outPath, evidence);
  log(`${row.op} ${row.account ?? ""} tx ${row.tx} block ${row.block} hash ${row.indexerHash}`);
  return row;
};
async function indexerLookupWithWait(tx) {
  for (let i = 0; i < 30; i += 1) {
    const found = await indexerLookup(tx, config.indexer).catch(() => null);
    if (found) return found;
    await sleep(10_000);
  }
  return null;
}

// 1. Funding.
const funder = await openWallet(funderSeed.seed, config, "fee wallet");
let funderBal = await balances(funder);
log(`fee wallet ${funderBal.unshieldedAddress}: NIGHT ${funderBal.night}, Dust ${funderBal.dust}`);
const NEED_NIGHT = NIGHT_PER_WALLET * 5n;
if (funderBal.night < NEED_NIGHT && funderBal.dust < MIN_DUST) {
  throw new Error(`The fee wallet holds ${funderBal.night} NIGHT units; this run needs ${NEED_NIGHT}. Fund ${funderBal.unshieldedAddress} at https://faucet.preview.midnight.network/ and re-run. Nothing was sent.`);
}
// Fees are paid in Dust: register the fee wallet's own NIGHT for Dust generation first, if it has no Dust yet.
if (funderBal.dust < MIN_DUST) {
  const reg = await registerForDust(funder);
  if (reg) await record({ op: "dust-register", account: "fee-wallet", tx: idOf(reg) });
  if (!(await waitForDust(funder, MIN_DUST))) throw new Error("The fee wallet has no Dust yet. Re-run later.");
}
const handles = [];
for (const w of five.wallets) {
  const handle = await openWallet(w.seed, config, w.name);
  let bal = await balances(handle);
  run.wallets.push({ name: w.name, unshieldedAddress: bal.unshieldedAddress });
  if (bal.night < NIGHT_PER_WALLET && bal.dust < MIN_DUST) {
    const tx = await sendNight(funder, bal.unshieldedAddress, NIGHT_PER_WALLET);
    await record({ op: "fund-night", account: w.name, amount: NIGHT_PER_WALLET.toString(), to: bal.unshieldedAddress, tx: idOf(tx) });
    for (let i = 0; i < 60 && bal.night < NIGHT_PER_WALLET; i += 1) {
      await sleep(10_000);
      bal = await balances(handle);
    }
  }
  if (bal.dust < MIN_DUST) {
    const reg = await registerForDust(handle);
    if (reg) await record({ op: "dust-register", account: w.name, tx: idOf(reg) });
  }
  handles.push(handle);
}
for (const [i, handle] of handles.entries()) {
  if (!(await waitForDust(handle, MIN_DUST))) throw new Error(`${five.wallets[i].name} has no Dust for fees yet. Re-run later; funding is kept.`);
}
await funder.wallet.stop();

// 2. Fresh Mode 1 contract, wallet 1 is the only issuer. Wallet 1 pays.
const providersOf = (i) => contractProviders(handles[i], config, ZK_PATH, `qvitrn-tester-${five.wallets[i].name}`);
const [w1, w2, w3, w4, w5] = five.wallets;
{
  const p1 = providersOf(0);
  const steps = mode1DeploySteps(p1, w1.name, w1.edSecret, { authorityOf: (a) => authorityOf(config.indexer, a) });
  // Address + deploy key are saved to five.json before the deploy tx is submitted, the tx id as soon as it is
  // submitted; a re-run picks the contract up, confirms it on the indexer and continues instead of deploying again.
  const deployed = await resumeOrDeploy({
    five,
    save: (f) => saveFive(fivePath, f),
    create: async () => {
      const c = await steps.create();
      return { ...c, signingKey: keyForStorage(c.signingKey) };
    },
    submit: steps.submit,
    confirm: steps.confirm,
    adopt: steps.adopt,
    seal: (address, signingKey) => ensureSealedDeployKey({ address, signingKey, passphrase }),
    log,
  });
  run = attachRun(evidence, run, deployed.address);
  if (deployed.tx) await record({ op: "deploy", account: w1.name, tx: deployed.tx });
}
const address = five.contract;
run.contract = address;

// 3a. Lock the authority BEFORE anything is issued: replace the deployer's 1-of-1 maintenance
// committee by an empty one (as Grade 2 8d15ef41 shows), confirm length 0 on the indexer.
// Before the lock, the deploy key is sealed (AES-256-GCM under the run passphrase) into the custody
// folder, read back and decrypted; any failure stops here. The plaintext copy in five.json is removed
// after the lock, and the sealed copy is deleted locally only after the indexer shows length 0.
const lockedAlready = await authorityOf(config.indexer, address).then((a) => a && a.committee?.length === 0, () => false);
if (!lockedAlready) {
  const deployKey = five.deployKey ?? (await loadSealedDeployKey({ address, passphrase }).catch(() => null));
  if (!deployKey) throw new Error("The contract is not locked and no deploy key is stored or sealed. Refusing to issue.");
  await ensureSealedDeployKey({ address, signingKey: deployKey, passphrase });
  log(`deploy key sealed for ${address.slice(0, 8)}… (read back and decrypted)`);
  if (PREPARE) {
    labelRun(run, await authorityOf(config.indexer, address).catch(() => null));
    writeEvidence(outPath, evidence);
    log("prepare done: stopping before the authority lock. Upload the sealed deploy key now, then re-run without --prepare.");
    for (const handle of handles) await handle.wallet.stop().catch(() => {});
    process.exit(0);
  }
  const locked = await sealThenLock({
    address,
    signingKey: deployKey,
    passphrase,
    lock: (key) => lockAuthority(handles[0], config.indexer, address, key),
  });
  if (locked.tx) await record({ op: "lock-authority", account: w1.name, tx: locked.tx });
} else if (PREPARE) {
  log("already locked; nothing to prepare");
}
const authorityNow = await authorityOf(config.indexer, address);
assertAuthorityLocked(authorityNow, `${address.slice(0, 8)}…`);
// Re-run of an already-locked contract: the indexer shows committee length 0, so the local sealed deploy key is not needed.
if (await removeSealedIfLocked(address, authorityNow)) log("authority already locked (committee length 0); local sealed deploy key removed");
labelRun(run, authorityNow); // conforming: true, only after committee length 0 was read back
writeEvidence(outPath, evidence);
if (five.deployKey) {
  delete five.deployKey;
  saveFive(fivePath, five);
}
log(`authority locked: maintenance committee length 0 on ${address.slice(0, 8)}…`);
// 3. Register all five (opening secret stored before each proof).
for (const [i, w] of five.wallets.entries()) {
  const out = await registerAccount(providersOf(i), address, w, passphrase);
  if (out.tx) await record({ op: "register", account: w.name, tx: out.tx });
}

// 4. Issue and pass along.
const steps = [
  [0, w1, { op: "issue", amount: 100n }],
  [0, w1, { op: "transfer", amount: 40n, recipient: w2.name }],
  [1, w2, { op: "transfer", amount: 20n, recipient: w3.name }],
  [2, w3, { op: "transfer", amount: 10n, recipient: w4.name }],
  [3, w4, { op: "transfer", amount: 5n, recipient: w5.name }],
  [4, w5, { op: "transfer", amount: 1n, recipient: w1.name }],
];
const done = new Set((five.done ?? []));
for (const [i, w, call] of steps) {
  const key = `${call.op}:${w.name}:${call.recipient ?? ""}:${call.amount}`;
  if (done.has(key)) continue;
  const out = await spendAccount(providersOf(i), address, w, passphrase, call);
  done.add(key);
  five.done = [...done];
  saveFive(fivePath, five);
  await record({ op: call.op, account: w.name, amount: call.amount.toString(), to: call.recipient ?? null, tx: out.tx, settled: out.settled });
}
run.finishedAt = new Date().toISOString();
writeEvidence(outPath, evidence);
log(`DONE contract ${address}; evidence ${outPath}. Verify: npm run check-evidence`);
for (const handle of handles) await handle.wallet.stop().catch(() => {});
process.exit(0);
