// npm run five-wallet:lock -- --contract <64 hex> [--wallet <name>]
// Loads the sealed deploy key (QVITRN_PASSPHRASE_FILE / QVITRN_PASSPHRASE), checks the Preview guards,
// replaces the maintenance committee by an empty one, reads it back from the indexer, and only then deletes
// the sealed key locally. A copy uploaded as the `tester-deploy-key-sealed` artifact is not deleted by this.
// The wallet that pays the fee is the first wallet of the five-wallet file unless --wallet says otherwise.
// No proof server is needed: the maintenance update carries no proof.
import { installCliErrorHandler, loadFiveStrict, loadPassphrase, saveFive, evidenceFiles, writeEvidence } from "./common.mjs";
installCliErrorHandler();
import { readFileSync } from "node:fs";
import { previewConfigFromEnv } from "./preview.mjs";
import { loadSealedDeployKey, removeSealedDeployKey } from "./deploy-key.mjs";
import { assertAuthorityLocked, authorityOf, lockAuthority } from "./authority.mjs";
import { indexerLookup, log, openWallet } from "./midnight.mjs";
import { labelRun } from "../evidence-labels.mjs";

const args = process.argv.slice(2);
const flag = (name) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined);
const address = flag("contract");
if (!/^[0-9a-f]{64}$/.test(address ?? "")) {
  console.error("usage: npm run five-wallet:lock -- --contract <64 hex> [--wallet <name>]");
  process.exit(2);
}
const config = previewConfigFromEnv(); // refuses any non-Preview network or host
const { five, path: fivePath } = loadFiveStrict(); // refuses when five.json is missing; never creates wallets
const passphrase = loadPassphrase();
const signingKey = await loadSealedDeployKey({ address, passphrase }); // refuses: no sealed file / wrong passphrase
const wallet = five.wallets.find((w) => w.name === (flag("wallet") ?? five.wallets[0].name));
if (!wallet) throw new Error(`No wallet named ${flag("wallet")} in the five-wallet file.`);
const handle = await openWallet(wallet.seed, config, wallet.name);
const locked = await lockAuthority(handle, config.indexer, address, signingKey);
const authority = await authorityOf(config.indexer, address);
assertAuthorityLocked(authority, `${address.slice(0, 8)}…`); // read back; only now is the sealed key deleted
await removeSealedDeployKey(address);
if (five.contract === address && five.deployKey) {
  delete five.deployKey; // the plaintext copy goes too, only after length 0 was read back
  saveFive(fivePath, five);
}
log(`authority locked on ${address.slice(0, 8)}… (committee length 0); local sealed deploy key removed`);

// Relabel and extend any tester evidence file that recorded this contract.
for (const file of evidenceFiles()) {
  const evidence = JSON.parse(readFileSync(file, "utf8"));
  let changed = false;
  for (const run of evidence.runs ?? []) {
    if (run.contract !== address) continue;
    if (locked.tx) {
      const found = await indexerLookup(locked.tx, config.indexer).catch(() => null);
      run.entries = run.entries ?? [];
      run.entries.push({ op: "lock-authority", account: wallet.name, tx: locked.tx, indexerHash: found?.hash ?? null, block: found?.block?.height ?? null, blockHash: found?.block?.hash ?? null });
    }
    labelRun(run, authority);
    changed = true;
  }
  if (changed) writeEvidence(file, evidence);
}
await handle.wallet.stop().catch(() => {});
process.exit(0);
