// npm run spend -- <register|issue|transfer> --account <name> [--to <name>] [--amount <n>] [--contract <hex>]
// Single tester calls against the contract recorded in the tester file (or --contract). The fee wallet pays.
// Same guards as tester:run: Preview only, proof server 9.0.2 on 127.0.0.1, store-first custody.
import { preflight, loadPassphrase, loadOrCreateTester, evidencePath, writeEvidence } from "./common.mjs";
import { loadFunderSeed } from "./wallet-file.mjs";
import { authorityOf } from "./authority.mjs";
import { lockName, spendBlock } from "../maintenance-record.mjs";
import { labelRun } from "../evidence-labels.mjs";
import { openWallet, contractProviders, indexerLookup, log } from "./midnight.mjs";
import { assertProvingKeys, registerAccount, spendAccount, ZK_PATH } from "./mode1.mjs";
import { existsSync, readFileSync } from "node:fs";
import { installCliErrorHandler } from "./common.mjs";
installCliErrorHandler();

const [command, ...rest] = process.argv.slice(2);
const flag = (name) => {
  const at = rest.indexOf(`--${name}`);
  return at >= 0 ? rest[at + 1] : undefined;
};
if (!["register", "issue", "transfer"].includes(command)) {
  console.error("usage: npm run spend -- <register|issue|transfer> --account <name> [--to <name>] [--amount <n>] [--contract <hex>]");
  process.exit(2);
}
assertProvingKeys();
const { config } = await preflight();
const passphrase = loadPassphrase();
const { tester } = loadOrCreateTester();
const address = flag("contract") ?? tester.contract;
if (!/^[0-9a-f]{64}$/.test(address ?? "")) throw new Error("No contract. Run npm run tester:run first, or pass --contract.");
const before = await authorityOf(config.indexer, address).catch(() => null);
const length = before?.committee?.length;
const threshold = before?.threshold;
if (lockName(length, threshold) === "one-key committee") {
  console.error(`WARN ${address.slice(0, 8)} is a one-key committee. That is the only maintenance authority Midnight currently installs. It can insert a new verifier key, and it can replace one.`);
}
const blocked = spendBlock(length, threshold);
if (blocked) {
  console.error(`REFUSED ${address.slice(0, 8)} maintenance is ${blocked}. Not an immutable lock, a governed lock, or Midnight's one-key authority.`);
  process.exit(2);
}
const account = tester.accounts.find((a) => a.name === flag("account"));
if (!account) throw new Error(`No account named ${flag("account")} in the tester file.`);
const handle = await openWallet(loadFunderSeed().seed, config, "fee wallet");
const providers = contractProviders(handle, config, ZK_PATH, "qvitrn-tester");
let out;
if (command === "register") out = await registerAccount(providers, address, account, passphrase);
else {
  const amount = BigInt(flag("amount") ?? "1");
  out = await spendAccount(providers, address, account, passphrase, { op: command, amount, recipient: command === "transfer" ? flag("to") : "" });
}
if (out.tx) {
  const found = await indexerLookup(out.tx, config.indexer).catch(() => null);
  const path = evidencePath();
  const evidence = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { network: "preview", profile: "qvitrn-hybrid-3", runs: [] };
  const authority = await authorityOf(config.indexer, address).catch(() => null);
  evidence.runs.push(labelRun({
    startedAt: new Date().toISOString(),
    contract: address,
    feeWallets: 1,
    accounts: tester.accounts.map((a) => a.name),
    fundedBy: "fees paid by one fee wallet",
    token: "fungible",
    wallets: [],
    entries: [{ op: command, account: account.name, amount: flag("amount") ?? null, to: flag("to") ?? null, tx: out.tx, indexerHash: found?.hash ?? null, block: found?.block?.height ?? null, blockHash: found?.block?.hash ?? null }],
  }, authority));
  writeEvidence(path, evidence);
}
log(`${command} ${account.name}: ${JSON.stringify(out)}`);
await handle.wallet.stop().catch(() => {});
process.exit(0);
