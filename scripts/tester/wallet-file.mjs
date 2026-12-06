// Loads tester wallet material from OUTSIDE the repository.
// Default: ~/.qvitrn/wallet.json  (override: QVITRN_WALLET_FILE, or QVITRN_WALLET_SEED for the fee wallet seed)
// File shape: { "network": "preview", "seed": "<64 hex: Midnight wallet master seed>" }
// The file must be mode 0600 and must not live inside this repository. Nothing here
// prints, logs or returns the seed in an error message.
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync, chmodSync, renameSync, openSync, fsyncSync, closeSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { assertRealSecret } from "../../src/mode1/dummy-guard.ts";

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SEED = /^[0-9a-f]{64}$/;

export function defaultWalletFile(env = process.env) {
  return env.QVITRN_WALLET_FILE || join(homedir(), ".qvitrn", "wallet.json");
}

export function insideRepo(path, root = REPO_ROOT) {
  let real;
  try {
    real = realpathSync(path);
  } catch {
    real = resolve(path);
  }
  let rootReal = root;
  try {
    rootReal = realpathSync(root);
  } catch {}
  return real === rootReal || real.startsWith(rootReal + sep);
}

export function assertPrivateOutsideRepo(path, root = REPO_ROOT) {
  if (insideRepo(path, root)) {
    throw new Error(`REFUSED: ${path} is inside the repository. Keep wallet and key files outside it (default ~/.qvitrn/).`);
  }
  if (!existsSync(path)) throw new Error(`No wallet file at ${path}. See SETUP.md "How to test".`);
  const mode = statSync(path).mode & 0o777;
  if (mode & 0o077) {
    throw new Error(`REFUSED: ${path} is readable by other users (mode ${mode.toString(8)}). Run: chmod 600 ${path}`);
  }
}

export function loadFunderSeed(env = process.env, root = REPO_ROOT) {
  if (env.QVITRN_WALLET_SEED) {
    const seed = env.QVITRN_WALLET_SEED.trim().toLowerCase();
    if (!SEED.test(seed)) throw new Error("QVITRN_WALLET_SEED is not a 32-byte hex seed.");
    assertRealSecret(seed, "QVITRN_WALLET_SEED");
    return { seed, source: "env QVITRN_WALLET_SEED" };
  }
  const path = defaultWalletFile(env);
  assertPrivateOutsideRepo(path, root);
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error(`${path} is not JSON.`);
  }
  if (parsed.network !== "preview") throw new Error(`REFUSED: ${path} says network "${parsed.network}". Preview only.`);
  const seed = String(parsed.seed ?? "").trim().toLowerCase();
  if (!SEED.test(seed)) throw new Error(`${path} has no 32-byte hex "seed".`);
  assertRealSecret(seed, "fee wallet seed");
  return { seed, source: path };
}

// Tester file (the two Mode 1 accounts and the run's contract state): created once, then reused.
export function defaultTesterFile(env = process.env) {
  return env.QVITRN_TESTER_FILE || join(homedir(), ".qvitrn", "tester.json");
}

export function writePrivateJson(path, value, root = REPO_ROOT) {
  if (insideRepo(path, root)) throw new Error(`REFUSED: ${path} is inside the repository.`);
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const tmp = `${path}.tmp`;
  const fd = openSync(tmp, "w", 0o600);
  try {
    writeFileSync(fd, JSON.stringify(value, null, 2));
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  chmodSync(tmp, 0o600);
  renameSync(tmp, path);
  chmodSync(path, 0o600);
  const back = JSON.parse(readFileSync(path, "utf8"));
  if (JSON.stringify(back) !== JSON.stringify(value)) throw new Error(`${path} did not read back. Nothing was sent.`);
  if (statSync(path).mode & 0o077) throw new Error(`${path} is not private. Nothing was sent.`);
}

export function readPrivateJson(path, root = REPO_ROOT) {
  assertPrivateOutsideRepo(path, root);
  return JSON.parse(readFileSync(path, "utf8"));
}

// `npm run tester:init`: a fresh fee wallet. Writes {network, seed} (mode 0600, outside the repo)
// and never overwrites an existing file. The seed is random; it is never printed.
export function createFunderFile(env = process.env, root = REPO_ROOT) {
  const path = defaultWalletFile(env);
  if (existsSync(path)) return { path, created: false };
  const seed = randomBytes(32).toString("hex");
  assertRealSecret(seed, "fee wallet seed");
  writePrivateJson(path, { network: "preview", note: "Q-VITRN tester fee wallet. Preview only. Never commit or share.", seed }, root);
  return { path, created: true };
}
