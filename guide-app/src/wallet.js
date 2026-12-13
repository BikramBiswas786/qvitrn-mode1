// Wallet and proof-server detection (read-only). Nothing here calls connect(), asks a wallet for
// anything, or sends data anywhere. It reads the metadata a wallet extension puts on window.midnight
// (rdns, name, icon, apiVersion) and makes one GET to the local proof server's /version.

export const SUPPORTED_API_MAJOR = 4;
export const PROOF_URL = "http://127.0.0.1:6300/version";
export const PROOF_SERVER_VERSION = "9.0.2";

const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

export function majorOf(version) {
  const m = /^(\d+)\./.exec(typeof version === "string" ? version.trim() : "");
  return m ? Number(m[1]) : null;
}

// Only inline images are shown: the page's policy allows img-src 'self' data:.
export function safeIcon(value) {
  return typeof value === "string" && /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(value) && value.length < 200000 ? value : "";
}

// Reads exactly four fields from each entry and nothing else.
export function readWallets(win) {
  const registry = win && typeof win === "object" ? win.midnight : undefined;
  const entries = registry && typeof registry === "object" ? Object.values(registry) : [];
  const out = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const apiVersion = str(entry.apiVersion, 40);
    out.push({
      rdns: str(entry.rdns, 120),
      name: str(entry.name, 60),
      icon: safeIcon(entry.icon),
      apiVersion,
      supported: majorOf(apiVersion) === SUPPORTED_API_MAJOR,
    });
  }
  return out;
}

// none: nothing injected. unsupported: wallets found but none speaks API major 4. ready: at least one does.
export function walletState(wallets) {
  if (!wallets.length) return { state: "none", wallets: [] };
  const wallet = wallets.find((w) => w.supported);
  return wallet ? { state: "ready", wallet, wallets } : { state: "unsupported", wallets };
}

export function detectWallets(win) {
  return walletState(readWallets(win));
}

// One GET to the local proof server. A browser reports "refused", "blocked by CORS", "blocked by the
// local-network permission" and "mixed content" all as the same network error, so they are not told apart.
export async function checkProofServer(fetchFn, { timeoutMs = 2500, url = PROOF_URL } = {}) {
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => { ctl?.abort(); resolve({ state: "not-found", reason: "timeout" }); }, timeoutMs);
  });
  const attempt = (async () => {
    try {
      const res = await fetchFn(url, { method: "GET", cache: "no-store", signal: ctl?.signal });
      if (!res || !res.ok) return { state: "not-found", reason: "bad-response", status: res?.status ?? null };
      const text = (await res.text()).trim().slice(0, 40);
      const version = /^\d+\.\d+\.\d+/.test(text) ? text : "";
      return { state: "running", version, expected: version === PROOF_SERVER_VERSION };
    } catch {
      return { state: "not-found", reason: "unreachable" };
    }
  })();
  try { return await Promise.race([attempt, timeout]); } finally { clearTimeout(timer); }
}
