// Midnight Preview wallet + contract providers for the tester spend path.
// Ported from the qvitrn-prove-run runner (chain-hybrid3*.mjs). Differences:
//  - the seed comes from wallet-file.mjs (outside the repo), never from source;
//  - the network config is checked by preview.mjs before anything connects;
//  - the proof server must be 9.0.2 on loopback (checked before every prove).
import "./use-ws.mjs";
import { appendFileSync } from "node:fs";
import { inspect } from "node:util";
import * as sdk from "@midnightntwrk/wallet-sdk";
import * as dustV1 from "@midnightntwrk/wallet-sdk/dust/v1";
import * as dustV2 from "@midnightntwrk/wallet-sdk/dust/v2";
import * as ledger from "@midnightntwrk/ledger-v9";
import { createLedger9MidnightProvider, createLedger9WalletProvider } from "@midnightntwrk/midnight-js-types";
import { indexerPublicDataProvider } from "@midnightntwrk/midnight-js-indexer-public-data-provider";
import { httpClientProofProvider } from "@midnightntwrk/midnight-js-http-client-proof-provider";
import { NodeZkConfigProvider } from "@midnightntwrk/midnight-js-node-zk-config-provider";
import { levelPrivateStateProvider } from "@midnightntwrk/midnight-js-level-private-state-provider";
import { assertPreviewNetwork, assertLocalProofServer } from "./preview.mjs";
import { assertRealSecret } from "../../src/mode1/dummy-guard.ts";
// NIGHT is the native (system) unshielded token; fees are paid in Dust generated from it.
export const NIGHT = ledger.nativeToken().raw;
export const log = (message) => {
  const line = `${new Date().toISOString()} ${message}`;
  console.log(line);
  if (process.env.GAP_LOG) appendFileSync(process.env.GAP_LOG, `${line}\n`);
};
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const causeText = (error) => inspect(error, { depth: 6 }).slice(0, 1500);

const within = (promise, ms, label) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timeout`)), ms))]);

const keyText = (value) => {
  if (typeof value === "string") return value;
  if (value instanceof Uint8Array) return Buffer.from(value).toString("hex");
  if (value && typeof value.toString === "function") return value.toString();
  return JSON.stringify(value);
};

// Event replay of the Preview dust timeline is hundreds of thousands of events.
// Ledger 9 can snapshot the same wallet from the dust Merkle trees instead.
export function fastDustWallet(configuration) {
  const { v1, v2, migration } = sdk.dustVariantConfigurations(configuration);
  const probed = { ...configuration, ...sdk.dustWalletProbes(configuration) };
  return sdk.CustomForkingDustWallet(
    probed,
    { builder: new dustV1.V1Builder().withDefaults(), configuration: v1 },
    {
      builder: new dustV2.V2Builder()
        .withDefaults()
        .withSync(dustV2.SyncService.makeEventLessSyncService, dustV2.SyncService.makeEventLessSyncCapability)
        .withStartAuxDefaults()
        .withMigration(migration),
      configuration: v2,
    },
  );
}

export async function openWallet(seedHex, config, label = "wallet") {
  log(`opening ${label}`);
  assertPreviewNetwork(config);
  assertRealSecret(seedHex, `${label} wallet seed`);
  const seeds = sdk.WalletSeeds.fromMasterSeed(Buffer.from(seedHex, "hex"));
  const keystore = sdk.createKeystore({ kind: "schnorr", secret: seeds.unshielded }, "preview");
  const unshieldedKey = sdk.PublicKey.fromKeyStore(keystore);
  const history = new sdk.InMemoryTransactionHistoryStorage(sdk.WalletEntrySchema, sdk.mergeWalletEntries);
  const wallet = await sdk.WalletFacade.init({
    configuration: {
      networkId: "preview",
      costParameters: { feeBlocksMargin: 5, additionalFeeOverhead: 100_000_000_000_000n },
      relayURL: new URL(config.relay),
      indexerClientConnection: { indexerHttpUrl: config.indexer, indexerWsUrl: config.indexerWs },
      txHistoryStorage: history,
      provingServerUrl: new URL(config.proofServer),
    },
    shielded: async (resolved) => await sdk.ShieldedWallet(resolved).startWithSeed(seeds.shielded),
    unshielded: async (resolved) => await sdk.UnshieldedWallet(resolved).startWithPublicKey(unshieldedKey),
    dust: async (resolved) => await fastDustWallet(resolved).startWithSeed(seeds.dust),
  });
  log(`${label} facade ready`);
  await wallet.start(seeds);
  log(`${label} started, waiting for sync`);
  const synced = await within(wallet.waitForSyncedState(), 2_400_000, `${label} sync`);
  const coinPublicKey = keyText(synced.shielded.coinPublicKey?.data ?? synced.shielded.coinPublicKey);
  const encryptionPublicKey = keyText(synced.shielded.encryptionPublicKey?.data ?? synced.shielded.encryptionPublicKey);
  return { wallet, keystore, seeds, coinPublicKey, encryptionPublicKey, label };
}

export async function balances(handle) {
  const state = await within(handle.wallet.waitForSyncedState(), 600_000, `${handle.label} sync`);
  const night = state.unshielded.balances[NIGHT] ?? 0n;
  return {
    night,
    dust: state.dust.balance(new Date()),
    unshieldedAddress: handle.keystore.getBech32Address().toString(),
    nightCoins: state.unshielded.availableCoins,
  };
}

const finalizeRecipe = async (handle, recipe) => {
  const signed = await handle.wallet.signRecipe(recipe, (data) => handle.keystore.signDataAsync(data));
  return handle.wallet.finalizeRecipe(signed);
};

// Registers the wallet's own NIGHT for Dust generation (fees on Midnight are paid in Dust).
export async function registerForDust(handle, { timeoutMs = 1_800_000 } = {}) {
  const state = await handle.wallet.waitForSyncedState();
  const coins = state.unshielded.availableCoins.filter((coin) => !coin.meta?.registeredForDustGeneration);
  if (!coins.length) return null;
  const verifyingKey = handle.keystore.getPublicKey();
  const register = () =>
    handle.wallet.registerNightUtxosForDustGeneration(coins, verifyingKey, (data) => handle.keystore.signDataAsync(data));
  const recipe = await register().catch(async (error) => {
    if (!sdk.isInsufficientDustForFeeError?.(error) || error.estimate?._tag !== "Reachable") throw error;
    await handle.wallet.waitForGeneratedDust(coins, error.fee, { timeoutMs: Math.min(timeoutMs, Number(error.estimate.seconds) * 1000 + 60_000) });
    return register();
  });
  // registerNightUtxosForDustGeneration already signed the offers. Signing again makes the node reject 192.
  const tx = await handle.wallet.finalizeRecipe(recipe);
  return handle.wallet.submitTransaction(tx);
}

export async function waitForDust(handle, minimum, timeoutMs = 3_600_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const state = await handle.wallet.waitForSyncedState();
    if (state.dust.balance(new Date()) >= minimum) return true;
    await sleep(15_000);
  }
  return false;
}

export function contractProviders(handle, config, zkConfigPath, storeName) {
  assertPreviewNetwork(config);
  const zkConfigProvider = new NodeZkConfigProvider(zkConfigPath);
  const walletProvider = createLedger9WalletProvider({
    balanceTx: async (tx, ttl) => {
      const adopted = handle.wallet.adoptTransaction(tx.serialize(), "Unbound");
      const recipe = await handle.wallet.balanceUnboundTransaction(adopted, { ttl: ttl ?? new Date(Date.now() + 3600_000) });
      return (await finalizeRecipe(handle, recipe)).serialize();
    },
    getCoinPublicKey: () => handle.coinPublicKey,
    getEncryptionPublicKey: () => handle.encryptionPublicKey,
  });
  const midnightProvider = createLedger9MidnightProvider(async (tx) => {
    // Last gate before anything is broadcast: the prover that produced this proof must still be local 9.0.2.
    await assertLocalProofServer(config.proofServer);
    return handle.wallet.submitTransaction(handle.wallet.adoptTransaction(tx.serialize(), "Finalized"));
  });
  return {
    privateStateProvider: levelPrivateStateProvider({
      privateStateStoreName: storeName,
      signingKeyStoreName: `${storeName}-keys`,
      privateStoragePasswordProvider: () => "Qvitrn-Mode1-Tester",
      accountId: handle.coinPublicKey,
    }),
    publicDataProvider: indexerPublicDataProvider(config.indexer, config.indexerWs),
    zkConfigProvider,
    proofProvider: httpClientProofProvider({ url: config.proofServer, zkConfigProvider, timeout: 900_000 }),
    walletProvider,
    midnightProvider,
    config: { networkId: "preview", ttlSeconds: 3600 },
    proofServerUrl: config.proofServer,
    indexerUrl: config.indexer,
  };
}

export const idOf = (value) => {
  const pub = value?.public || value?.deployTxData?.public || value;
  return pub?.txId || pub?.txHash || value?.txId || value?.txHash || (typeof value === "string" ? value : null);
};

// Look up one transaction identifier on the Preview indexer.
export async function indexerLookup(identifier, indexer, fetchImpl = fetch) {
  const response = await fetchImpl(indexer, {
    method: "POST",
    headers: { "content-type": "application/json" },
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      query:
        "query($i: HexEncoded!) { transactions(offset: { identifier: $i }) { hash block { height hash timestamp } contractActions { __typename address } } }",
      variables: { i: identifier },
    }),
  });
  const body = await response.json();
  return body.data?.transactions?.[0] ?? null;
}

// Read the current key commitment of one account straight from the contract state on the indexer.
export async function chainKeyHash(publicDataProvider, ledgerOf, address, accountBytes) {
  const state = await publicDataProvider.queryContractState(address);
  if (!state) return null;
  const view = ledgerOf(state.data);
  return view.keyHash.member(accountBytes) ? Buffer.from(view.keyHash.lookup(accountBytes)).toString("hex") : null;
}
