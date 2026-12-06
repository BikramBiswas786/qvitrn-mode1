// npm run tester:init  (no network access, no transaction)
//  1. creates a fresh fee-wallet seed at ~/.qvitrn/wallet.json (QVITRN_WALLET_FILE), mode 0600, outside the
//     repo, unless one already exists (never overwritten);
//  2. creates the tester file at ~/.qvitrn/tester.json (QVITRN_TESTER_FILE), mode 0600, with the two Mode 1
//     accounts of the run (`holder`, the issuer, and `recipient`); no wallet seed is stored there;
//  3. prints the fee wallet's PUBLIC Preview address, the faucet link, and the account names. Never a seed or key.
import { installCliErrorHandler, loadOrCreateTester } from "./common.mjs";
installCliErrorHandler();
import { createFunderFile, loadFunderSeed } from "./wallet-file.mjs";
import * as sdk from "@midnightntwrk/wallet-sdk";

const created = createFunderFile();
const { seed } = loadFunderSeed();
const seeds = sdk.WalletSeeds.fromMasterSeed(Buffer.from(seed, "hex"));
const address = sdk.createKeystore({ kind: "schnorr", secret: seeds.unshielded }, "preview").getBech32Address().toString();
const { path, tester } = loadOrCreateTester();
console.log(`fee wallet file: ${created.path} (${created.created ? "created" : "already existed, kept"}, mode 0600)`);
console.log(`fee wallet Preview address: ${address}`);
console.log("Fund it with tNIGHT at https://faucet.preview.midnight.network/ (paste that address), or send tNIGHT to it from any");
console.log("Preview wallet you already have (Lace set to Preview works; you do not need to export its seed).");
console.log(`tester file: ${path}: accounts ${tester.accounts.map((a) => a.name).join(", ")}`);
console.log("Next: npm run tester:run   (stops with the address again if the fee wallet has no tNIGHT yet; otherwise registers it for Dust and runs)");
