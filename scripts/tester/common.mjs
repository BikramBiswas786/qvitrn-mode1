// Shared setup for the tester commands: guards, passphrase, five-wallet file, evidence file.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { freemem, totalmem } from "node:os";
import { join } from "node:path";
import { assertLocalProofServer, previewConfigFromEnv } from "./preview.mjs";
import { assertRealSecret } from "../../src/mode1/dummy-guard.ts";
import { assertPrivateOutsideRepo, defaultFiveFile, readPrivateJson, REPO_ROOT, writePrivateJson } from "./wallet-file.mjs";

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

// Five fresh wallets: each has its own Midnight wallet seed (pays its own fees in Dust)
// and its own Mode 1 account (name + Ed25519 key). Created once, then reused.
export function loadOrCreateFive(env = process.env) {
  const path = defaultFiveFile(env);
  if (existsSync(path)) {
    const five = readPrivateJson(path);
    if (five.network !== "preview" || !Array.isArray(five.wallets) || five.wallets.length !== 5) {
      throw new Error(`${path} is not a Preview five-wallet file.`);
    }
    for (const w of five.wallets) {
      assertRealSecret(w.seed, `${w.name} wallet seed`);
      assertRealSecret(w.edSecret, `${w.name} Ed25519 key`);
    }
    return { path, five };
  }
  const stamp = Date.now().toString(36);
  const five = {
    network: "preview",
    note: "Q-VITRN Mode 1 tester wallets. Preview only. Never commit or share this file.",
    createdAt: new Date().toISOString(),
    wallets: [1, 2, 3, 4, 5].map((n) => ({
      name: `t${n}-${stamp}`,
      seed: randomBytes(32).toString("hex"),
      edSecret: randomBytes(32).toString("hex"),
    })),
  };
  writePrivateJson(path, five);
  return { path, five };
}

// For commands that must never create wallets (five-wallet:lock).
export function loadFiveStrict(env = process.env) {
  const path = defaultFiveFile(env);
  if (!existsSync(path)) {
    throw new Error(`REFUSED: no five-wallet file at ${path}. This command never creates wallets. Run \`npm run five-wallet:init\` first, or point QVITRN_FIVE_FILE at the file the deploy used.`);
  }
  return loadOrCreateFive(env);
}

export function saveFive(path, five) {
  writePrivateJson(path, five);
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
