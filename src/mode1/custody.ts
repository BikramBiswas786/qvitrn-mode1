import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { chmod, mkdir, open, readFile, rename, rm, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { spawn } from "node:child_process";
import { openAccount, sealAccount, sealBackup as sealBackupV1 } from "./backup.ts";
import { assertRealSecret } from "./dummy-guard.ts";
import { cutSuccessor, packSuccessor, successorId, unpackSuccessor, type Successor } from "./successor.ts";

export type CustodyWhere = "keychain" | "file";

export type CustodyGate =
  | { ok: true; where: CustodyWhere; backupSha256: string }
  | { ok: false; reason: string };

const ACCOUNT = /^[A-Za-z0-9-]{1,32}$/;

export function custodyDir(): string {
  return process.env.QVITRN_CUSTODY_DIR || join(homedir(), ".qvitrn", "mode1");
}

export function generateNextSecret(): Uint8Array {
  const next = randomBytes(32);
  if (next.every((byte) => byte === 0)) next[0] = 1;
  return next;
}

function hex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex");
}

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function same(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export type AccountFileKind = "secret" | "backup" | "receipt" | "successor" | "current" | "current-backup";

export function accountFile(dir: string, account: string, kind: AccountFileKind): string {
  if (!ACCOUNT.test(account)) throw new Error("bad account");
  const suffix =
    kind === "secret"
      ? "secret"
      : kind === "backup"
        ? "backup.json"
        : kind === "successor"
          ? "successor"
          : kind === "current"
            ? "current"
            : kind === "current-backup"
              ? "current-backup.json"
              : "receipt.json";
  return join(dir, `${account}.${suffix}`);
}

export async function writePrivate(path: string, data: Uint8Array): Promise<void> {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await chmod(dirname(path), 0o700);
  const tmp = `${path}.tmp`;
  const handle = await open(tmp, "w", 0o600);
  try {
    await handle.writeFile(data);
    await handle.sync();
  } finally {
    await handle.close();
  }
  await chmod(tmp, 0o600);
  await rename(tmp, path);
  await chmod(path, 0o600);
  const info = await stat(path);
  if ((info.mode & 0o077) !== 0) throw new Error("mode");
  const dir = await open(dirname(path), "r");
  try {
    await dir.sync();
  } finally {
    await dir.close();
  }
}

async function modeIsPrivate(path: string): Promise<boolean> {
  try {
    const info = await stat(path);
    return (info.mode & 0o077) === 0;
  } catch {
    return false;
  }
}

function runCommand(
  command: string,
  args: string[],
  stdin: string,
  env?: NodeJS.ProcessEnv,
): Promise<{ code: number; stdout: string } | null> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value: { code: number; stdout: string } | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const child = spawn(command, args, { stdio: ["pipe", "pipe", "ignore"], env });
    let stdout = "";
    const timer = setTimeout(() => {
      child.kill();
      done(null);
    }, 4000);
    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.on("error", () => {
      clearTimeout(timer);
      done(null);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      done({ code: code ?? 1, stdout });
    });
    child.stdin?.end(stdin);
  });
}

const SERVICE = "qvitrn-mode1";

/** Host keychain only for the default store, or when a test sets QVITRN_KEYCHAIN. */
export function usesHostKeychain(
  input: { dir?: string },
  hook: string | undefined = process.env.QVITRN_KEYCHAIN,
): boolean {
  return input.dir === undefined || hook !== undefined;
}

export function keychainInvocation(
  op: "store" | "lookup",
  account: string,
  secretHex: string,
  platform: NodeJS.Platform = process.platform,
  hook = process.env.QVITRN_KEYCHAIN,
): { command: string; args: string[]; stdin: string } {
  if (hook) return { command: hook, args: [op, account], stdin: op === "store" ? secretHex : "" };
  if (platform === "darwin") {
    if (op === "store") {
      return {
        command: "security",
        args: ["-i"],
        stdin: `add-generic-password -U -s ${SERVICE} -a ${account} -w ${secretHex}\n`,
      };
    }
    return { command: "security", args: ["find-generic-password", "-s", SERVICE, "-a", account, "-w"], stdin: "" };
  }
  if (platform === "win32") {
    const script =
      op === "store"
        ? "$s=[Console]::In.ReadToEnd().Trim(); $v=New-Object Windows.Security.Credentials.PasswordVault; try { $v.Remove(($v.Retrieve('qvitrn-mode1',$env:QVITRN_ACCOUNT))) } catch {}; $v.Add((New-Object Windows.Security.Credentials.PasswordCredential('qvitrn-mode1',$env:QVITRN_ACCOUNT,$s)))"
        : "$v=New-Object Windows.Security.Credentials.PasswordVault; $c=$v.Retrieve('qvitrn-mode1',$env:QVITRN_ACCOUNT); $c.RetrievePassword(); [Console]::Out.Write($c.Password)";
    return {
      command: "powershell.exe",
      args: ["-NoProfile", "-NonInteractive", "-Command", script],
      stdin: op === "store" ? secretHex : "",
    };
  }
  if (op === "store") {
    return { command: "secret-tool", args: ["store", "--label", "qvitrn mode1 next", "service", SERVICE, "account", account], stdin: secretHex };
  }
  return { command: "secret-tool", args: ["lookup", "service", SERVICE, "account", account], stdin: "" };
}

function keychainCall(op: "store" | "lookup", account: string, secretHex: string): {
  command: string;
  args: string[];
  stdin: string;
} {
  return keychainInvocation(op, account, secretHex);
}

async function keychainWrite(account: string, secretHex: string): Promise<boolean> {
  const call = keychainCall("store", account, secretHex);
  const result = await runCommand(call.command, call.args, call.stdin, { ...process.env, QVITRN_ACCOUNT: account });
  return result !== null && result.code === 0;
}

async function keychainRead(account: string): Promise<string | null> {
  const call = keychainCall("lookup", account, "");
  const result = await runCommand(call.command, call.args, call.stdin, { ...process.env, QVITRN_ACCOUNT: account });
  if (!result || result.code !== 0) return null;
  const value = result.stdout.trim();
  return /^[0-9a-f]{64}$/.test(value) ? value : null;
}

export async function prepareSpendCustody(input: {
  account: string;
  passphrase: string;
  next?: Uint8Array;
  successor?: Successor;
  dir?: string;
}): Promise<CustodyGate & { backup?: string; successorPublicSha256?: string; reused?: boolean }> {
  if (!ACCOUNT.test(input.account)) {
    return { ok: false, reason: "The account name was refused. Nothing was stored." };
  }
  if (input.passphrase.trim().length < 8) {
    return { ok: false, reason: "Use at least 8 characters. Nothing was proved." };
  }
  const dirEarly = input.dir ?? custodyDir();
  // Fix: never overwrite a pending next secret. Once a next secret is armed, a proof
  // may already be on its way to the chain. If a second prepare replaced it and the
  // first transaction was then accepted, the chain would hold keyOf(old next) and the
  // only copy of `old next` would be gone: the account would freeze. The pending
  // secret and its lattice key stay until settleSpendCustody sees the rotation on the
  // indexer. A retry reuses the same pending secret.
  const pending = await armedState(input.account, dirEarly);
  if (pending.state === "armed") {
    return {
      ok: true,
      where: pending.where,
      backupSha256: pending.backupSha256,
      successorPublicSha256: pending.successorPublicSha256,
      reused: true,
    };
  }
  if (pending.state === "broken") {
    return {
      ok: false,
      reason:
        "A pending next secret is on record but did not verify. It was not replaced, because a transaction may already carry it. Nothing will be proved.",
    };
  }
  const next = input.next ?? generateNextSecret();
  if (next.length !== 32 || next.every((byte) => byte === 0)) {
    return { ok: false, reason: "The next secret was empty. Nothing was stored." };
  }
  try {
    assertRealSecret(next, "next secret");
  } catch (cause) {
    return { ok: false, reason: `${(cause as Error).message}. Nothing was stored.` };
  }
  const successor = input.successor ?? cutSuccessor();
  let successorBytes: Uint8Array;
  try {
    successorBytes = packSuccessor(successor);
  } catch {
    return { ok: false, reason: "The lattice key was not ML-DSA-65. Nothing was stored." };
  }
  const publicSha = successorId(successor.publicKey);
  const dir = input.dir ?? custodyDir();
  const secretHex = hex(next);
  let where: CustodyWhere = "file";
  // A custom dir is a test or a chosen file store. Do not touch the host
  // keychain unless QVITRN_KEYCHAIN is set. On macOS, `security` would
  // otherwise write the test secret into the login keychain and delete the file.
  const useHostKeychain = usesHostKeychain(input);
  try {
    if (useHostKeychain && await keychainWrite(input.account, secretHex)) {
      const opened = await keychainRead(input.account);
      if (opened === secretHex) {
        where = "keychain";
        await rm(accountFile(dir, input.account, "secret"), { force: true });
      }
    }
    if (where !== "keychain") {
      await writePrivate(accountFile(dir, input.account, "secret"), Buffer.from(secretHex, "utf8"));
      const back = (await readFile(accountFile(dir, input.account, "secret"), "utf8")).trim();
      if (back !== secretHex || !(await modeIsPrivate(accountFile(dir, input.account, "secret")))) {
        return { ok: false, reason: "The next secret did not stay in the private file. Nothing will be proved." };
      }
    }
    const sealed = await sealAccount({ next: secretHex, successor }, input.passphrase);
    const roundTrip = await openAccount(sealed, input.passphrase);
    const successorHex = Buffer.from(successor.secretKey).toString("hex");
    if (
      roundTrip.next !== secretHex ||
      roundTrip.successor === null ||
      successorId(roundTrip.successor.publicKey) !== publicSha ||
      sealed.includes(secretHex) ||
      sealed.includes(successorHex.slice(0, 64))
    ) {
      return { ok: false, reason: "The backup did not seal. Nothing will be proved." };
    }
    await writePrivate(accountFile(dir, input.account, "backup"), Buffer.from(sealed, "utf8"));
    await writePrivate(accountFile(dir, input.account, "successor"), successorBytes);
    const backupBytes = new Uint8Array(await readFile(accountFile(dir, input.account, "backup")));
    const storedSuccessor = unpackSuccessor(new Uint8Array(await readFile(accountFile(dir, input.account, "successor"))));
    if (
      !same(backupBytes, Buffer.from(sealed)) ||
      !(await modeIsPrivate(accountFile(dir, input.account, "backup"))) ||
      successorId(storedSuccessor.publicKey) !== publicSha
    ) {
      return { ok: false, reason: "The backup file was not private. Nothing will be proved." };
    }
    const receipt = {
      v: 1,
      account: input.account,
      where,
      phase: "armed",
      chainAccepted: false,
      secretSha256: sha256(Buffer.from(secretHex, "utf8")),
      backupSha256: sha256(backupBytes),
      successorPublicSha256: publicSha,
    };
    await writePrivate(accountFile(dir, input.account, "receipt"), Buffer.from(JSON.stringify(receipt), "utf8"));
    const check = await confirmCustody(input.account, dir);
    if (!check.verified || check.where !== where) {
      return { ok: false, reason: "The store did not verify. Nothing will be proved." };
    }
    return { ok: true, where, backupSha256: receipt.backupSha256, successorPublicSha256: publicSha, backup: sealed };
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "";
    if (message.includes("at least 8")) {
      return { ok: false, reason: "Use at least 8 characters. Nothing was proved." };
    }
    return { ok: false, reason: "The desktop store failed. Nothing will be proved." };
  }
}

async function armedState(
  account: string,
  dir: string,
): Promise<
  | { state: "none" }
  | { state: "broken" }
  | { state: "armed"; where: CustodyWhere; backupSha256: string; successorPublicSha256: string }
> {
  let raw: string;
  try {
    raw = await readFile(accountFile(dir, account, "receipt"), "utf8");
  } catch {
    // No receipt: only safe to start fresh if no pending secret file is lying around either.
    try {
      await stat(accountFile(dir, account, "secret"));
      return { state: "broken" };
    } catch {
      return { state: "none" };
    }
  }
  let receipt: { phase?: string; backupSha256?: string; successorPublicSha256?: string };
  try {
    receipt = JSON.parse(raw);
  } catch {
    return { state: "broken" };
  }
  if (receipt.phase === "settled") return { state: "none" };
  const check = await confirmCustody(account, dir);
  if (!check.verified || !check.where || !receipt.backupSha256 || !receipt.successorPublicSha256) return { state: "broken" };
  return {
    state: "armed",
    where: check.where,
    backupSha256: receipt.backupSha256,
    successorPublicSha256: receipt.successorPublicSha256,
  };
}

async function readStoredSecret(account: string, dir: string, where: CustodyWhere): Promise<string | null> {
  let secretHex: string | null = null;
  if (where === "keychain") secretHex = await keychainRead(account);
  if (!secretHex) {
    const path = accountFile(dir, account, "secret");
    if (!(await modeIsPrivate(path))) return null;
    secretHex = (await readFile(path, "utf8")).trim();
  }
  return /^[0-9a-f]{64}$/.test(secretHex) ? secretHex : null;
}

/** The armed (pending) next secret, only if the whole store verifies. Never logged. */
export async function pendingSecret(account: string, dir = custodyDir()): Promise<Uint8Array | null> {
  const state = await armedState(account, dir);
  if (state.state !== "armed") return null;
  const secretHex = await readStoredSecret(account, dir, state.where);
  return secretHex ? Buffer.from(secretHex, "hex") : null;
}

/** The secret that opens the account on chain now (after register, or after a settled rotation). */
export async function currentSecret(account: string, dir = custodyDir()): Promise<Uint8Array | null> {
  try {
    const path = accountFile(dir, account, "current");
    if (!(await modeIsPrivate(path))) return null;
    const value = (await readFile(path, "utf8")).trim();
    return /^[0-9a-f]{64}$/.test(value) ? Buffer.from(value, "hex") : null;
  } catch {
    return null;
  }
}

/**
 * Store the secret an account opens with BEFORE its register transaction is proved.
 * Private file with read-back, plus a passphrase-sealed AES-256-GCM backup with read-back.
 * Refuses to replace an existing current secret.
 */
export async function storeCurrentSecret(input: {
  account: string;
  secret: Uint8Array;
  passphrase: string;
  dir?: string;
}): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!ACCOUNT.test(input.account)) return { ok: false, reason: "The account name was refused. Nothing was stored." };
  if (input.secret.length !== 32 || input.secret.every((byte) => byte === 0)) {
    return { ok: false, reason: "The secret was empty. Nothing was stored." };
  }
  try {
    assertRealSecret(input.secret, "current secret");
  } catch (cause) {
    return { ok: false, reason: `${(cause as Error).message}. Nothing was stored.` };
  }
  const dir = input.dir ?? custodyDir();
  const secretHex = hex(input.secret);
  try {
    const path = accountFile(dir, input.account, "current");
    try {
      await stat(path);
      const existing = await currentSecret(input.account, dir);
      if (existing && hex(existing) === secretHex) return { ok: true };
      return { ok: false, reason: "This account already has a current secret. It was not replaced." };
    } catch {}
    await writePrivate(path, Buffer.from(secretHex, "utf8"));
    const back = await currentSecret(input.account, dir);
    if (!back || hex(back) !== secretHex) return { ok: false, reason: "The secret did not read back. Nothing will be proved." };
    const sealed = await sealBackupV1(secretHex, input.passphrase);
    await writePrivate(accountFile(dir, input.account, "current-backup"), Buffer.from(sealed, "utf8"));
    const reread = await readFile(accountFile(dir, input.account, "current-backup"), "utf8");
    if (reread !== sealed || (await openAccount(reread, input.passphrase)).next !== secretHex) {
      return { ok: false, reason: "The backup did not seal. Nothing will be proved." };
    }
    return { ok: true };
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "";
    if (message.includes("at least 8")) return { ok: false, reason: "Use at least 8 characters. Nothing was proved." };
    return { ok: false, reason: "The desktop store failed. Nothing will be proved." };
  }
}

/**
 * Promote the pending next secret to current, but only once the chain shows the rotation:
 * the account's key commitment on the indexer must equal keyOf(pending). Until then the
 * pending secret, its sealed backup and its lattice key are all kept.
 */
export async function settleSpendCustody(input: {
  account: string;
  chainKey: string | null;
  keyOf: (secret: Uint8Array) => string;
  dir?: string;
}): Promise<{ settled: boolean; reason: string }> {
  const dir = input.dir ?? custodyDir();
  const state = await armedState(input.account, dir);
  if (state.state !== "armed") return { settled: false, reason: "No verified pending secret. Nothing was changed." };
  const secretHex = await readStoredSecret(input.account, dir, state.where);
  if (!secretHex) return { settled: false, reason: "The pending secret did not read back. Nothing was changed." };
  const pendingKey = input.keyOf(Buffer.from(secretHex, "hex")).toLowerCase();
  if (!input.chainKey || input.chainKey.toLowerCase() !== pendingKey) {
    return { settled: false, reason: "The chain has not rotated to the pending key yet. The pending secret is kept." };
  }
  try {
    await writePrivate(accountFile(dir, input.account, "current"), Buffer.from(secretHex, "utf8"));
    const back = await currentSecret(input.account, dir);
    if (!back || hex(back) !== secretHex) return { settled: false, reason: "The current secret did not read back. The pending secret is kept." };
    const sealed = new Uint8Array(await readFile(accountFile(dir, input.account, "backup")));
    await writePrivate(accountFile(dir, input.account, "current-backup"), sealed);
    if (!same(new Uint8Array(await readFile(accountFile(dir, input.account, "current-backup"))), sealed)) {
      return { settled: false, reason: "The backup did not copy. The pending secret is kept." };
    }
    const receipt = JSON.parse(await readFile(accountFile(dir, input.account, "receipt"), "utf8"));
    await writePrivate(
      accountFile(dir, input.account, "receipt"),
      Buffer.from(JSON.stringify({ ...receipt, phase: "settled", chainAccepted: true, chainKey: pendingKey }), "utf8"),
    );
    await rm(accountFile(dir, input.account, "secret"), { force: true });
    return { settled: true, reason: "The chain rotated. The pending secret is now the current secret." };
  } catch {
    return { settled: false, reason: "The settle step failed. The pending secret is kept." };
  }
}

/**
 * Rebuild one account's custody files from the SEALED copies only (the AES-256-GCM backups and
 * the receipt), e.g. after a GitHub Actions run uploaded them. Needs the backup passphrase.
 * Restores the current secret, and a pending (armed, not yet settled) next secret with its
 * lattice key. Refuses to overwrite anything already in `dir`.
 */
export async function restoreFromSealed(input: {
  account: string;
  sealedDir: string;
  passphrase: string;
  dir?: string;
}): Promise<{ ok: boolean; current: boolean; pending: boolean; reason: string }> {
  const dir = input.dir ?? custodyDir();
  const out = { ok: false, current: false, pending: false, reason: "" };
  if (!ACCOUNT.test(input.account)) return { ...out, reason: "bad account" };
  const exists = async (path: string) => stat(path).then(() => true, () => false);
  for (const kind of ["current", "secret", "receipt"] as const) {
    if (await exists(accountFile(dir, input.account, kind))) return { ...out, reason: `${kind} already present; nothing restored` };
  }
  try {
    const currentBackup = accountFile(input.sealedDir, input.account, "current-backup");
    if (await exists(currentBackup)) {
      const sealed = await readFile(currentBackup, "utf8");
      const opened = await openAccount(sealed, input.passphrase);
      assertRealSecret(opened.next, "restored current secret");
      await writePrivate(accountFile(dir, input.account, "current"), Buffer.from(opened.next, "utf8"));
      await writePrivate(accountFile(dir, input.account, "current-backup"), Buffer.from(sealed, "utf8"));
      const back = await currentSecret(input.account, dir);
      if (!back || hex(back) !== opened.next) return { ...out, reason: "current did not read back" };
      out.current = true;
    }
    const receiptPath = accountFile(input.sealedDir, input.account, "receipt");
    const backupPath = accountFile(input.sealedDir, input.account, "backup");
    if ((await exists(receiptPath)) && (await exists(backupPath))) {
      const receiptText = await readFile(receiptPath, "utf8");
      const receipt = JSON.parse(receiptText) as { phase?: string; backupSha256?: string };
      if (receipt.phase === "armed") {
        const sealedBytes = new Uint8Array(await readFile(backupPath));
        if (sha256(sealedBytes) !== receipt.backupSha256) return { ...out, reason: "pending backup does not match its receipt" };
        const opened = await openAccount(Buffer.from(sealedBytes).toString("utf8"), input.passphrase);
        if (!opened.successor) return { ...out, reason: "pending backup has no lattice key" };
        assertRealSecret(opened.next, "restored pending secret");
        await writePrivate(accountFile(dir, input.account, "secret"), Buffer.from(opened.next, "utf8"));
        await writePrivate(accountFile(dir, input.account, "successor"), packSuccessor(opened.successor));
        await writePrivate(accountFile(dir, input.account, "backup"), sealedBytes);
        await writePrivate(accountFile(dir, input.account, "receipt"), Buffer.from(JSON.stringify({ ...receipt, where: "file" }), "utf8"));
        const check = await confirmCustody(input.account, dir);
        if (!check.verified) return { ...out, reason: "restored pending secret did not verify" };
        out.pending = true;
      }
    }
    return { ...out, ok: out.current || out.pending, reason: out.current || out.pending ? "restored" : "no sealed files for this account" };
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "";
    return { ...out, reason: message.includes("passphrase") ? "the passphrase did not open the backup" : "restore failed" };
  }
}

export async function confirmCustody(account: string, dir = custodyDir()): Promise<{
  verified: boolean;
  where?: CustodyWhere;
  reason: string;
}> {
  if (!ACCOUNT.test(account)) return { verified: false, reason: "The desktop gate is not sealed." };
  try {
    const receipt = JSON.parse(await readFile(accountFile(dir, account, "receipt"), "utf8")) as {
      v?: number;
      account?: string;
      where?: CustodyWhere;
      phase?: string;
      chainAccepted?: boolean;
      secretSha256?: string;
      backupSha256?: string;
      successorPublicSha256?: string;
    };
    if (receipt.v !== 1 || receipt.account !== account || (receipt.where !== "keychain" && receipt.where !== "file")) {
      return { verified: false, reason: "The desktop gate is not sealed." };
    }
    if (receipt.phase !== "armed" || receipt.chainAccepted !== false) {
      return { verified: false, reason: "The desktop gate is not sealed." };
    }
    if (!(await modeIsPrivate(accountFile(dir, account, "receipt")))) {
      return { verified: false, reason: "The desktop gate is not sealed." };
    }
    const backupPath = accountFile(dir, account, "backup");
    if (!(await modeIsPrivate(backupPath))) return { verified: false, reason: "The backup is not private." };
    const backup = new Uint8Array(await readFile(backupPath));
    if (sha256(backup) !== receipt.backupSha256) return { verified: false, reason: "The backup did not match." };
    let secretHex: string | null = null;
    if (receipt.where === "keychain") secretHex = await keychainRead(account);
    if (!secretHex) {
      const secretPath = accountFile(dir, account, "secret");
      if (!(await modeIsPrivate(secretPath))) return { verified: false, reason: "The next secret is not private." };
      secretHex = (await readFile(secretPath, "utf8")).trim();
    }
    if (!/^[0-9a-f]{64}$/.test(secretHex) || sha256(Buffer.from(secretHex, "utf8")) !== receipt.secretSha256) {
      return { verified: false, reason: "The next secret did not match the sealed backup." };
    }
    if (secretHex === "00".repeat(32)) return { verified: false, reason: "The next secret was empty." };
    const successorPath = accountFile(dir, account, "successor");
    if (!(await modeIsPrivate(successorPath))) return { verified: false, reason: "The lattice key is not private." };
    const stored = unpackSuccessor(new Uint8Array(await readFile(successorPath)));
    if (successorId(stored.publicKey) !== receipt.successorPublicSha256) {
      return { verified: false, reason: "The lattice key did not match the sealed backup." };
    }
    return {
      verified: true,
      where: receipt.where === "keychain" && (await keychainRead(account)) ? "keychain" : "file",
      reason: "The next secret and the lattice key are stored. A crash before the chain accepts does not freeze the account. There is no recovery if both copies are lost.",
    };
  } catch {
    return { verified: false, reason: "The desktop gate is not sealed." };
  }
}

export function accountAfterCrash(input: { nextSecretDurable: boolean; chainAccepted: boolean }): {
  frozen: boolean;
  reason: string;
} {
  if (!input.chainAccepted) {
    return {
      frozen: false,
      reason: "The chain still opens with the current secret. A crash before the transaction is accepted does not freeze the account.",
    };
  }
  if (input.nextSecretDurable) {
    return {
      frozen: false,
      reason: "The chain rotated after the next secret was stored. The account is not frozen.",
    };
  }
  return {
    frozen: true,
    reason: "The chain rotated and the next secret was not stored. The account is frozen. There is no recovery.",
  };
}

export function phoneCanProve(): false {
  return false;
}

export function automaticProfileMove(): { allowed: false; reason: string } {
  return {
    allowed: false,
    reason: "Hash-locked assets do not move by themselves. The holder spends them to the lattice key sealed with the account. An automatic move would be an upgrade key.",
  };
}

export function mayBroadcast(gate: {
  ok?: boolean;
  verified?: boolean;
  chainAccepted?: boolean;
  phone?: boolean;
}): boolean {
  if (gate.phone || gate.chainAccepted) return false;
  const armed = gate.verified !== undefined ? gate.verified === true : gate.ok === true;
  if (!armed) return false;
  return accountAfterCrash({ nextSecretDurable: true, chainAccepted: false }).frozen === false;
}

export async function runCustodyCli(argv: string[]): Promise<{ code: number; line: string }> {
  const accountFlag = argv.indexOf("--account");
  const passFlag = argv.indexOf("--passphrase-file");
  const dirFlag = argv.indexOf("--dir");
  const account = accountFlag >= 0 ? argv[accountFlag + 1] : "";
  const dir = dirFlag >= 0 ? argv[dirFlag + 1] : undefined;
  if (argv.includes("--check")) {
    const check = await confirmCustody(account, dir);
    return {
      code: check.verified ? 0 : 2,
      line: JSON.stringify({ verified: check.verified, where: check.where ?? null }),
    };
  }
  const passPath = passFlag >= 0 ? argv[passFlag + 1] : "";
  if (!passPath) return { code: 2, line: JSON.stringify({ ok: false }) };
  const passphrase = (await readFile(passPath, "utf8")).trim();
  const gate = await prepareSpendCustody({ account, passphrase, dir });
  return {
    code: gate.ok ? 0 : 2,
    line: JSON.stringify(gate.ok ? { ok: true, where: gate.where } : { ok: false }),
  };
}
