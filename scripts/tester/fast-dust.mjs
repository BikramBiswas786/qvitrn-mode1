// Ledger-v9 dust wallet that syncs from indexer projections instead of replaying
// every dust event. The wallet is stamped at the Preview protocol version so the
// facade balances ledger-v9 transactions. A single-variant wallet stays at
// protocol version 0, and the facade then refuses a v9 transaction.
import { pathToFileURL, fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { ProtocolVersion } from "@midnightntwrk/wallet-sdk-abstractions";
import { CustomForkingDustWallet, dustVariantConfigurations, dustWalletProbes } from "@midnightntwrk/wallet-sdk-dust-wallet";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "node_modules", "@midnightntwrk", "wallet-sdk-dust-wallet", "dist");
const PREVIEW_PROTOCOL = 2001100n;

export async function fastDustClass(configuration) {
  const { V1Builder } = await import(pathToFileURL(join(ROOT, "v1", "index.js")).href);
  const { V2Builder } = await import(pathToFileURL(join(ROOT, "v2", "V2Builder.js")).href);
  const sync = await import(pathToFileURL(join(ROOT, "v2", "Sync.js")).href);
  const { v1, v2, migration } = dustVariantConfigurations(configuration);
  const withProbes = {
    ...configuration,
    ...dustWalletProbes(configuration),
    chainVersionProbe: async () => ProtocolVersion.ProtocolVersion(PREVIEW_PROTOCOL),
  };
  const v2builder = new V2Builder()
    .withDefaults()
    .withSync(sync.makeEventLessSyncService, sync.makeEventLessSyncCapability)
    .withStartAuxDefaults()
    .withMigration(migration);
  return CustomForkingDustWallet(
    withProbes,
    { builder: new V1Builder().withDefaults(), configuration: v1 },
    { builder: v2builder, configuration: v2 },
  );
}
