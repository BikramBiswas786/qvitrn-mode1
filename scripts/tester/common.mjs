// Shared setup for the tester commands: guards, passphrase, tester file, evidence file.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { freemem, totalmem } from "node:os";
import { join } from "node:path";
import { assertLocalProofServer, previewConfigFromEnv } from "./preview.mjs";
import { assertRealSecret } from "../../src/mode1/dummy-guard.ts";
import { assertPrivateOutsideRepo, defaultTesterFile, readPrivateJson, REPO_ROOT, writePrivateJson } from "./wallet-file.mjs";

export function memoryKb() {
  try {
    const info = readFileSync("/proc/meminfo", "utf8");
    const field = (name) => Number(info.match(new RegExp(`${name}:\\s+(\\d+)`))?.[1] ?? 0);
    return { total: field("MemTotal"), swap: field("SwapTotal"), available: field("MemAvailable") };
  } catch {
    return { total: totalmem() / 1024, swap: 0, available: freemem() / 1024 };
  }
}

export async function preflight(env = process.env) {
  const config = previewConfigFromEnv(env);
  const version = await assertLocalProofServer(config.proofServer);
  const mem = memoryKb();
  const usableGb = (mem.total + mem.swap) / 1024 / 1024;
  if (usableGb < 7.5 && env.QVITRN_ALLOW_LOW_RAM !== "1") {
    throw new Error(`REFUSED: ${usableGb.toFixed(1)} GB RAM+swap. The Mode 1 spend proof needs about 8 GB plus swap (spend key ~529 MiB). Nothing was proved.`);
  }
  return { config, proofServerVersion: version, usableGb };
}

export function loadPassphrase(env = process.env) {
  if (env.QVITRN_PASSPHRASE_FILE) {
    assertPrivateOutsideRepo(env.QVITRN_PASSPHRASE_FILE);
    const value = readFileSync(env.QVITRN_PASSPHRASE_FILE, "utf8").trim();
    if (value.length < 8) throw new Error("The backup passphrase needs at least 8 characters.");
    return value;
  }
  if (env.QVITRN_PASSPHRASE && env.QVITRN_PASSPHRASE.trim().length >= 8) return env.QVITRN_PASSPHRASE.trim();
  throw new Error("Set QVITRN_PASSPHRASE_FILE (a 0600 file outside the repo) for the AES-256-GCM custody backups. Nothing was sent.");
}

// The tester file holds the two Mode 1 accounts of the single-wallet run (name + Ed25519 key each):
// `holder` is the issuer, `recipient` receives the one spend. Both are paid for by the one fee wallet;
// the file holds no wallet seed. Created once, then reused. The run also saves the contract address,
// the deploy key (until the lock is read back) and the deploy tx id here.
export const TESTER_ROLES = ["holder", "recipient"];
export function loadOrCreateTester(env = process.env) {
  const path = defaultTesterFile(env);
  if (existsSync(path)) {
    const tester = readPrivateJson(path);
    const roles = Array.isArray(tester.accounts) ? tester.accounts.map((a) => a.role) : [];
    if (tester.network !== "preview" || roles.join(",") !== TESTER_ROLES.join(",")) {
      throw new Error(`${path} is not a Preview tester file (expected accounts ${TESTER_ROLES.join(" and ")}).`);
    }
    for (const a of tester.accounts) assertRealSecret(a.edSecret, `${a.name} Ed25519 key`);
    return { path, tester };
  }
  const stamp = Date.now().toString(36);
  const tester = {
    network: "preview",
    note: "Q-VITRN Mode 1 tester accounts. Preview only. Never commit or share this file.",
    createdAt: new Date().toISOString(),
    accounts: TESTER_ROLES.map((role) => ({ role, name: `${role}-${stamp}`, edSecret: randomBytes(32).toString("hex") })),
  };
  writePrivateJson(path, tester);
  return { path, tester };
}

// For commands that must never create accounts (tester:lock).
export function loadTesterStrict(env = process.env) {
  const path = defaultTesterFile(env);
  if (!existsSync(path)) {
    throw new Error(`REFUSED: no tester file at ${path}. This command never creates accounts. Run \`npm run tester:init\` first, or point QVITRN_TESTER_FILE at the file the deploy used.`);
  }
  return loadOrCreateTester(env);
}

export function saveTester(path, tester) {
  writePrivateJson(path, tester);
}

export function evidencePath(date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return join(REPO_ROOT, "evidence", `runs-${day}.json`);
}

export function writeEvidence(path, value) {
  mkdirSync(join(REPO_ROOT, "evidence"), { recursive: true });
  const text = JSON.stringify(value, null, 2) + "\n";
  // Belt and braces: evidence holds public identifiers only.
  if (/"(seed|edSecret|secret|signingKey|passphrase)"/.test(text)) throw new Error("evidence would contain a secret field; not written");
  writeFileSync(path, text);
}

export function evidenceFiles() {
  const dir = join(REPO_ROOT, "evidence");
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^runs-\d{4}-\d{2}-\d{2}\.json$/.test(f)).map((f) => join(dir, f));
}

// Clean one-line failures for the CLI commands (no stack, no source lines, never a secret).
export function installCliErrorHandler() {
  const fail = (error) => {
    console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  };
  process.on("uncaughtException", fail);
  process.on("unhandledRejection", fail);
}
