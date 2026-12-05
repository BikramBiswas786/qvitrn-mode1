// npm run five-wallet:init  - create the five fresh wallet file (no network access).
// Default ~/.qvitrn/five.json (QVITRN_FIVE_FILE to override), mode 0600. Prints names only.
import { loadOrCreateFive } from "./common.mjs";
import { installCliErrorHandler } from "./common.mjs";
installCliErrorHandler();
const { path, five } = loadOrCreateFive();
console.log(`five-wallet file ${path}: ${five.wallets.map((w) => w.name).join(", ")}`);
