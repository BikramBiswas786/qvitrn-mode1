// npm run tester:run
// Single-wallet tester run on Midnight Preview. One fee wallet (funded with faucet tNIGHT) pays every fee:
// it registers its NIGHT for Dust (fees), deploys a fresh Mode 1 contract with the `holder` account as
// issuer, locks the maintenance authority (committee length 0, read back) BEFORE anything is issued,
// registers `holder` and `recipient`, then makes exactly one issue (holder, 100) and one spend
// (holder -> recipient, 40). Writes one record in evidence/runs-<YYYY-MM-DD>.json (public identifiers
// only); `npm run check-evidence` re-verifies it on the Preview indexer.
//
// Inputs (all outside the repo):
//   QVITRN_WALLET_FILE (default ~/.qvitrn/wallet.json) or QVITRN_WALLET_SEED  - the fee wallet, with tNIGHT
//   QVITRN_TESTER_FILE (default ~/.qvitrn/tester.json) - the two Mode 1 accounts, created by tester:init, mode 0600
//   QVITRN_PASSPHRASE_FILE                              - seals the AES-256-GCM custody backups
//   QVITRN_CUSTODY_DIR (default ~/.qvitrn/mode1)       - Mode 1 secrets, store-first
import { preflight, loadPassphrase, loadOrCreateTester, saveTester, evidencePath, evidenceFiles, writeEvidence } from "./common.mjs";
import { loadFunderSeed } from "./wallet-file.mjs";
import { openWallet, balances, registerForDust, waitForDust, contractProviders, indexerLookup, log, sleep, idOf } from "./midnight.mjs";
import { authorityOf, assertAuthorityLocked, keyForStorage, lockAuthority } from "./authority.mjs";
import { ensureSealedDeployKey, loadSealedDeployKey, removeSealedIfLocked, sealThenLock } from "./deploy-key.mjs";
import { resumeOrDeploy } from "./deploy.mjs";
import { attachRun } from "../evidence-run.mjs";
import { labelRun } from "../evidence-labels.mjs";
import { assertProvingKeys, mode1DeploySteps, registerAccount, spendAccount, ZK_PATH } from "./mode1.mjs";
import { existsSync, readFileSync } from "node:fs";
import { installCliErrorHandler } from "./common.mjs";
installCliErrorHandler();

// Amounts are in the smallest on-chain unit (1 NIGHT = 10^6 units). Defaults: the fee wallet must hold at
// least 100_000_000 units (100 tNIGHT) before anything is sent, and the run waits until it holds 10^15
// specks (1 Dust) before it pays a fee. Override with env if needed.
const MIN_NIGHT = BigInt(process.env.QVITRN_MIN_NIGHT || "100000000");
const MIN_DUST = BigInt(process.env.QVITRN_MIN_DUST || "1000000000000000");
const ISSUE_AMOUNT = 100n;
const SPEND_AMOUNT = 40n;

assertProvingKeys();
const { config, proofServerVersion, usableGb } = await preflight();
log(`preview ok; proof server ${proofServerVersion} on ${config.proofServer}; ${usableGb.toFixed(1)} GB RAM+swap`);
const passphrase = loadPassphrase();
const funderSeed = loadFunderSeed();
const { path: testerPath, tester } = loadOrCreateTester();
const [holder, recipient] = tester.accounts;
log(`tester file: ${testerPath} (accounts ${holder.name}, ${recipient.name})`);

// One contract -> one evidence record: a re-run (e.g. the run step after --prepare, or after a crash)
// continues the record that already holds this contract, even if it is in an earlier day's file.
const existing = tester.contract
  ? evidenceFiles().find((f) => (JSON.parse(readFileSync(f, "utf8")).runs ?? []).some((r) => r.contract === tester.contract))
  : null;
const outPath = existing ?? evidencePath();
const evidence = existsSync(outPath)
  ? JSON.parse(readFileSync(outPath, "utf8"))
  : { network: "preview", profile: "qvitrn-hybrid-3", proofServer: proofServerVersion, runs: [] };
// --prepare: deploy and seal the deploy key, then stop BEFORE the lock (CI uploads the sealed key in between).
const PREPARE = process.argv.includes("--prepare");
let run = {
  startedAt: new Date().toISOString(), contract: tester.contract ?? null,
  // One fee wallet pays every fee. `holder` and `recipient` are two Mode 1 accounts (contract entries,
  // not wallets) on this one tester deploy, both funded by that same wallet. Fungible token only.
  feeWallets: 1, accounts: [holder.name, recipient.name], fundedBy: "one fee wallet (faucet tNIGHT) for both accounts",
  token: "fungible",
  wallets: [], entries: [],
};
labelRun(run, null); // "tester, non-canonical"; conforming false until committee length 0 is read back
evidence.runs.push(run);
if (tester.contract) run = attachRun(evidence, run, tester.contract);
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

// 1. The fee wallet: check its tNIGHT, register it for Dust (fees are paid in Dust), wait for Dust.
const fee = await openWallet(funderSeed.seed, config, "fee wallet");
const feeBal = await balances(fee);
log(`fee wallet ${feeBal.unshieldedAddress}: NIGHT ${feeBal.night}, Dust ${feeBal.dust}`);
if (!run.wallets.some((w) => w.name === "fee-wallet")) run.wallets.push({ name: "fee-wallet", unshieldedAddress: feeBal.unshieldedAddress });
if (feeBal.night < MIN_NIGHT && feeBal.dust < MIN_DUST) {
  throw new Error(`The fee wallet holds ${feeBal.night} NIGHT units; this run needs at least ${MIN_NIGHT}. Fund ${feeBal.unshieldedAddress} at https://faucet.preview.midnight.network/ and re-run. Nothing was sent.`);
}
if (feeBal.dust < MIN_DUST) {
  const reg = await registerForDust(fee);
  if (reg) await record({ op: "dust-register", account: "fee-wallet", tx: idOf(reg) });
  log(`waiting for Dust (at least ${MIN_DUST} specks) on the fee wallet`);
  if (!(await waitForDust(fee, MIN_DUST))) throw new Error("The fee wallet has no Dust yet. Re-run later; nothing else was sent.");
}

// 2. Fresh Mode 1 contract; `holder` is the only issuer. The fee wallet pays.
const providers = contractProviders(fee, config, ZK_PATH, "qvitrn-tester");
{
  const steps = mode1DeploySteps(providers, holder.name, holder.edSecret, { authorityOf: (a) => authorityOf(config.indexer, a) });
  // Address + deploy key are saved to the tester file before the deploy tx is submitted, the tx id as soon as it
  // is submitted; a re-run picks the contract up, confirms it on the indexer and continues instead of deploying again.
  const deployed = await resumeOrDeploy({
    state: tester,
    save: (t) => saveTester(testerPath, t),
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
  if (deployed.tx) await record({ op: "deploy", account: holder.name, tx: deployed.tx });
}
const address = tester.contract;
run.contract = address;

// 3. Lock the authority BEFORE anything is issued: replace the deployer's 1-of-1 maintenance
// committee by an empty one (as Grade 2 8d15ef41 shows), confirm length 0 on the indexer.
// Before the lock, the deploy key is sealed (AES-256-GCM under the run passphrase) into the custody
// folder, read back and decrypted; any failure stops here. The plaintext copy in the tester file is removed
// after the lock, and the sealed copy is deleted locally only after the indexer shows length 0.
const lockedAlready = await authorityOf(config.indexer, address).then((a) => a && a.committee?.length === 0, () => false);
if (!lockedAlready) {
  const deployKey = tester.deployKey ?? (await loadSealedDeployKey({ address, passphrase }).catch(() => null));
  if (!deployKey) throw new Error("The contract is not locked and no deploy key is stored or sealed. Refusing to issue.");
  await ensureSealedDeployKey({ address, signingKey: deployKey, passphrase });
  log(`deploy key sealed for ${address.slice(0, 8)}… (read back and decrypted)`);
  if (PREPARE) {
    labelRun(run, await authorityOf(config.indexer, address).catch(() => null));
    writeEvidence(outPath, evidence);
    log("prepare done: stopping before the authority lock. Upload the sealed deploy key now, then re-run without --prepare.");
    await fee.wallet.stop().catch(() => {});
    process.exit(0);
  }
  const locked = await sealThenLock({
    address,
    signingKey: deployKey,
    passphrase,
    lock: (key) => lockAuthority(fee, config.indexer, address, key),
  });
  if (locked.tx) await record({ op: "lock-authority", account: "fee-wallet", tx: locked.tx });
} else if (PREPARE) {
  log("already locked; nothing to prepare");
}
const authorityNow = await authorityOf(config.indexer, address);
assertAuthorityLocked(authorityNow, `${address.slice(0, 8)}…`);
// Re-run of an already-locked contract: the indexer shows committee length 0, so the local sealed deploy key is not needed.
if (await removeSealedIfLocked(address, authorityNow)) log("authority already locked (committee length 0); local sealed deploy key removed");
labelRun(run, authorityNow); // conforming: true, only after committee length 0 was read back
writeEvidence(outPath, evidence);
if (tester.deployKey) {
  delete tester.deployKey;
  saveTester(testerPath, tester);
}
log(`authority locked: maintenance committee length 0 on ${address.slice(0, 8)}…`);

// 4. Register both accounts (each opening secret is stored before its proof).
for (const account of [holder, recipient]) {
  const out = await registerAccount(providers, address, account, passphrase);
  if (out.tx) await record({ op: "register", account: account.name, tx: out.tx });
}

// 5. Exactly one issue and one spend.
const calls = [
  { op: "issue", amount: ISSUE_AMOUNT },
  { op: "transfer", amount: SPEND_AMOUNT, recipient: recipient.name },
];
const done = new Set(tester.done ?? []);
for (const call of calls) {
  const key = `${call.op}:${holder.name}:${call.recipient ?? ""}:${call.amount}`;
  if (done.has(key)) continue;
  const out = await spendAccount(providers, address, holder, passphrase, call);
  done.add(key);
  tester.done = [...done];
  saveTester(testerPath, tester);
  await record({ op: call.op, account: holder.name, amount: call.amount.toString(), to: call.recipient ?? null, tx: out.tx, settled: out.settled });
}
run.finishedAt = new Date().toISOString();
writeEvidence(outPath, evidence);
log(`DONE contract ${address}; evidence ${outPath}. Verify: npm run check-evidence`);
await fee.wallet.stop().catch(() => {});
process.exit(0);
