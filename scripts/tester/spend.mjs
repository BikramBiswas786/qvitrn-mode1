// npm run spend -- <register|issue|transfer> --wallet <name> [--to <name>] [--amount <n>] [--contract <hex>]
// Single tester calls against the contract recorded in the five-wallet file (or --contract).
// Same guards as five-wallet: Preview only, proof server 9.0.2 on 127.0.0.1, store-first custody.
import { preflight, loadPassphrase, loadOrCreateFive, evidencePath, writeEvidence } from "./common.mjs";
import { authorityOf } from "./authority.mjs";
import { labelRun } from "../evidence-labels.mjs";
import { openWallet, contractProviders, indexerLookup, log } from "./midnight.mjs";
import { registerAccount, spendAccount, ZK_PATH } from "./mode1.mjs";
import { existsSync, readFileSync } from "node:fs";
import { installCliErrorHandler } from "./common.mjs";
installCliErrorHandler();

const [command, ...rest] = process.argv.slice(2);
const flag = (name) => {
  const at = rest.indexOf(`--${name}`);
  return at >= 0 ? rest[at + 1] : undefined;
};
if (!["register", "issue", "transfer"].includes(command)) {
  console.error("usage: npm run spend -- <register|issue|transfer> --wallet <name> [--to <name>] [--amount <n>] [--contract <hex>]");
  process.exit(2);
}
const { config } = await preflight();
const passphrase = loadPassphrase();
const { five } = loadOrCreateFive();
const address = flag("contract") ?? five.contract;
if (!/^[0-9a-f]{64}$/.test(address ?? "")) throw new Error("No contract. Run npm run five-wallet first, or pass --contract.");
const wallet = five.wallets.find((w) => w.name === flag("wallet"));
if (!wallet) throw new Error(`No wallet named ${flag("wallet")} in the five-wallet file.`);
const handle = await openWallet(wallet.seed, config, wallet.name);
const providers = contractProviders(handle, config, ZK_PATH, `qvitrn-tester-${wallet.name}`);
let out;
if (command === "register") out = await registerAccount(providers, address, wallet, passphrase);
else {
  const amount = BigInt(flag("amount") ?? "1");
  out = await spendAccount(providers, address, wallet, passphrase, { op: command, amount, recipient: command === "transfer" ? flag("to") : "" });
}
if (out.tx) {
  const found = await indexerLookup(out.tx, config.indexer).catch(() => null);
  const path = evidencePath();
  const evidence = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { network: "preview", profile: "qvitrn-hybrid-3", runs: [] };
  const authority = await authorityOf(config.indexer, address).catch(() => null);
  evidence.runs.push(labelRun({
    startedAt: new Date().toISOString(),
    contract: address,
    entries: [{ op: command, account: wallet.name, amount: flag("amount") ?? null, to: flag("to") ?? null, tx: out.tx, indexerHash: found?.hash ?? null, block: found?.block?.height ?? null, blockHash: found?.block?.hash ?? null }],
  }, authority));
  writeEvidence(path, evidence);
}
log(`${command} ${wallet.name}: ${JSON.stringify(out)}`);
await handle.wallet.stop().catch(() => {});
process.exit(0);
