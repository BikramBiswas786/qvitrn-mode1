// Network and proof-server guards for the tester spend path.
// Everything here fails closed: anything that is not Midnight Preview, or a proof
// server that is not 9.0.2 on this machine's loopback, stops the run before a
// witness leaves the process.

export const PREVIEW = Object.freeze({
  networkId: "preview",
  indexer: "https://indexer.preview.midnight.network/api/v4/graphql",
  indexerWs: "wss://indexer.preview.midnight.network/api/v4/graphql/ws",
  relay: "wss://rpc.preview.midnight.network",
  proofServer: "http://127.0.0.1:6300",
  proofServerVersion: "9.0.2",
});

const PREVIEW_HOSTS = new Set(["indexer.preview.midnight.network", "rpc.preview.midnight.network"]);

export function assertPreviewNetwork(config) {
  const problems = [];
  if (config.networkId !== "preview") problems.push(`network id is "${config.networkId}", not "preview"`);
  for (const [name, value, protocols] of [
    ["indexer", config.indexer, ["https:"]],
    ["indexerWs", config.indexerWs, ["wss:"]],
    ["relay", config.relay, ["wss:"]],
  ]) {
    let url;
    try {
      url = new URL(value);
    } catch {
      problems.push(`${name} is not a URL`);
      continue;
    }
    if (!protocols.includes(url.protocol)) problems.push(`${name} must use ${protocols.join("/")}`);
    if (!PREVIEW_HOSTS.has(url.hostname)) problems.push(`${name} host ${url.hostname} is not a Midnight Preview host`);
  }
  if (problems.length) throw new Error(`REFUSED: Preview only. ${problems.join("; ")}. Nothing was sent.`);
  return true;
}

export function isLoopbackUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "http:") return false;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  return host === "127.0.0.1" || host === "localhost" || host === "::1";
}

export async function assertLocalProofServer(url = PREVIEW.proofServer, fetchImpl = fetch) {
  if (!isLoopbackUrl(url)) {
    throw new Error("REFUSED: the proof server must be on this machine (127.0.0.1). A remote prover sees your secret. Nothing was proved.");
  }
  let version = "";
  try {
    const response = await fetchImpl(new URL("/version", url), { signal: AbortSignal.timeout(5000) });
    version = (await response.text()).trim();
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (cause) {
    throw new Error(`REFUSED: no proof server answered at ${url}/version (${cause instanceof Error ? cause.message : cause}). Nothing was proved.`);
  }
  if (version !== PREVIEW.proofServerVersion) {
    throw new Error(`REFUSED: proof server reports "${version.slice(0, 40)}", expected ${PREVIEW.proofServerVersion}. Nothing was proved.`);
  }
  return version;
}

export function previewConfigFromEnv(env = process.env) {
  const config = {
    networkId: env.QVITRN_NETWORK_ID || PREVIEW.networkId,
    indexer: env.QVITRN_INDEXER || PREVIEW.indexer,
    indexerWs: env.QVITRN_INDEXER_WS || PREVIEW.indexerWs,
    relay: env.QVITRN_RELAY || PREVIEW.relay,
    proofServer: env.QVITRN_PROOF_SERVER || PREVIEW.proofServer,
  };
  assertPreviewNetwork(config);
  if (!isLoopbackUrl(config.proofServer)) {
    throw new Error("REFUSED: the proof server must be on this machine (127.0.0.1). Nothing was proved.");
  }
  return config;
}
