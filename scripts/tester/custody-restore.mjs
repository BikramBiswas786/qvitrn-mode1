// npm run custody:restore -- --from <dir with sealed files> --contract <hex>
// Rebuilds ~/.qvitrn/mode1/<contract16>/ from the sealed backups a CI run uploaded
// (tester-custody-sealed artifact). Needs QVITRN_PASSPHRASE_FILE. Never overwrites.
import { readdirSync } from "node:fs";
import { restoreFromSealed } from "../../src/mode1/custody.ts";
import { loadPassphrase } from "./common.mjs";
import { accountDir } from "./mode1.mjs";
import { installCliErrorHandler } from "./common.mjs";
installCliErrorHandler();

const args = process.argv.slice(2);
const flag = (name) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined);
const from = flag("from");
const contract = flag("contract");
if (!from || !/^[0-9a-f]{64}$/.test(contract ?? "")) {
  console.error("usage: npm run custody:restore -- --from <dir> --contract <64 hex>");
  process.exit(2);
}
const passphrase = loadPassphrase();
const accounts = [...new Set(readdirSync(from).map((f) => f.match(/^([A-Za-z0-9-]{1,32})\.(current-backup|backup|receipt)\.json$/)?.[1]).filter(Boolean))];
let bad = 0;
for (const account of accounts) {
  const result = await restoreFromSealed({ account, sealedDir: from, passphrase, dir: accountDir(contract) });
  console.log(`${account}: ${result.reason} (current ${result.current}, pending ${result.pending})`);
  if (!result.ok) bad += 1;
}
process.exit(bad ? 1 : 0);
