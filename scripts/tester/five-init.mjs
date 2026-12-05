// npm run five-wallet:init  (no network access, no transaction)
//  1. creates a fresh fee-wallet seed at ~/.qvitrn/wallet.json (QVITRN_WALLET_FILE), mode 0600, outside the
//     repo, unless one already exists (never overwritten);
//  2. creates the five fresh tester wallets at ~/.qvitrn/five.json (QVITRN_FIVE_FILE), mode 0600;
//  3. prints the fee wallet's PUBLIC Preview address, the faucet link, and the wallet names. Never a seed.
import { createRequire } from "node:module";
import { installCliErrorHandler, loadOrCreateFive } from "./common.mjs";
installCliErrorHandler();
import { createFunderFile, loadFunderSeed } from "./wallet-file.mjs";
import * as sdk from "@midnightntwrk/wallet-sdk";

const created = createFunderFile();
const { seed } = loadFunderSeed();
const seeds = sdk.WalletSeeds.fromMasterSeed(Buffer.from(seed, "hex"));
const address = sdk.createKeystore({ kind: "schnorr", secret: seeds.unshielded }, "preview").getBech32Address().toString();
const { path, five } = loadOrCreateFive();
console.log(`fee wallet file: ${created.path} (${created.created ? "created" : "already existed, kept"}, mode 0600)`);
console.log(`fee wallet Preview address: ${address}`);
console.log("Fund it with tNIGHT at https://faucet.preview.midnight.network/ (paste that address), or send tNIGHT to it from any");
console.log("Preview wallet you already have (Lace set to Preview works; you do not need to export its seed).");
console.log(`five-wallet file: ${path}: ${five.wallets.map((w) => w.name).join(", ")}`);
console.log("Next: npm run five-wallet   (stops with the address again if the fee wallet has no tNIGHT yet; otherwise registers it for Dust and runs)");
