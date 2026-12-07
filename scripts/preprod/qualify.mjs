export function assertPreprodTarget({ indexer, rpc, wallet }) {
  if (!indexer || !rpc || !wallet) {
    return { ok: false, blocker: "no Preprod indexer credential and no funded disposable Preprod wallet" };
  }
  const blob = `${indexer} ${rpc}`.toLowerCase();
  if (blob.includes("preview")) return { ok: false, blocker: "refusing Preview endpoint for Preprod" };
  if (blob.includes("mainnet")) return { ok: false, blocker: "refusing mainnet" };
  if (!blob.includes("preprod")) return { ok: false, blocker: "network identity is not preprod" };
  return { ok: true };
}

if (process.argv[1] && import.meta.url.endsWith("qualify.mjs") && process.argv[1].endsWith("qualify.mjs")) {
  const result = assertPreprodTarget({
    indexer: process.env.PREPROD_INDEXER_URL || "",
    rpc: process.env.PREPROD_RPC_URL || "",
    wallet: process.env.PREPROD_WALLET_FILE || "",
  });
  if (!result.ok) {
    console.error(`Preprod: NOT READY`);
    console.error(`blocker: ${result.blocker}`);
    process.exit(2);
  }
  console.log("Preprod target identified; qualification still requires an indexed transaction set");
}
