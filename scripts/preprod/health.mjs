// Read-only Preprod qualification check.
// Prints scripts/preprod/config.json. Never submits a transaction, never opens a wallet,
// and never reads a seed. A Preview indexer host is not a Preprod result.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const CONFIG_URL = new URL("./config.json", import.meta.url);

export function loadConfig(url = CONFIG_URL) {
  return JSON.parse(readFileSync(url, "utf8"));
}

export function hostLooksLikePreview(value) {
  const raw = String(value ?? "");
  let host = raw;
  try {
    host = new URL(raw).hostname;
  } catch {
    host = raw;
  }
  const text = host.toLowerCase();
  return text.includes(".preview.") || text.startsWith("preview.") || text.includes("preview.midnight");
}

function redact(value) {
  return String(value ?? "").replace(/project_id=[^&\s]+/gi, "project_id=REDACTED");
}

export function assess({ config, indexerUrl, broadcast }) {
  if (broadcast) {
    return {
      exitCode: 2,
      status: "refused",
      detail: "refusing --broadcast: this check is read-only and must not submit a transaction",
    };
  }
  const network = config?.network ?? null;
  const candidates = [indexerUrl, config?.indexer, config?.relay];
  if (network === "preprod" && candidates.some((item) => item && hostLooksLikePreview(item))) {
    return {
      exitCode: 3,
      status: "rejected",
      detail: "rejected: a preview host cannot be used while network is preprod",
    };
  }
  if (!indexerUrl) {
    return {
      exitCode: 0,
      status: "not-configured",
      detail: "PREPROD_INDEXER_URL is unset; no request was sent",
    };
  }
  return { exitCode: null, status: "probe", detail: null };
}

async function probe(indexerUrl) {
  const response = await fetch(indexerUrl, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ query: "{ __typename }" }),
    signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  let typename = null;
  try {
    typename = JSON.parse(text)?.data?.__typename ?? null;
  } catch {
    typename = null;
  }
  const ok = response.ok && typeof typename === "string" && typename.length > 0;
  return {
    exitCode: ok ? 0 : 1,
    status: ok ? "ok" : "probe-failed",
    detail: `http ${response.status} __typename ${typename ?? "none"}`,
  };
}

export async function runHealth({ config, argv, env, fetchProbe = probe }) {
  const broadcast = argv.includes("--broadcast");
  const indexerUrl = env.PREPROD_INDEXER_URL?.trim() || "";
  console.log(JSON.stringify(config, null, 2));
  const decision = assess({ config, indexerUrl, broadcast });
  if (decision.exitCode !== null) {
    const line = `status: ${decision.status}`;
    console.log(line);
    console.log(decision.detail);
    return decision.exitCode;
  }
  let result;
  try {
    result = await fetchProbe(indexerUrl);
  } catch (cause) {
    result = {
      exitCode: 1,
      status: "probe-failed",
      detail: cause instanceof Error ? cause.message : "request failed",
    };
  }
  console.log(`status: ${result.status}`);
  console.log(`indexer: ${redact(indexerUrl)}`);
  console.log(result.detail);
  return result.exitCode;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const code = await runHealth({ config: loadConfig(), argv: process.argv.slice(2), env: process.env });
  process.exit(code);
}
