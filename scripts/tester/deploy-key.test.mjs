import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, chmodSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { REPO_ROOT } from "./wallet-file.mjs";
import { ensureSealedDeployKey, loadSealedDeployKey, sealDeployKey, sealThenLock, sealedDeployKeyPath, contractCustodyDir } from "./deploy-key.mjs";

const ADDR = randomBytes(32).toString("hex");
const PASS = "run-passphrase-" + randomBytes(4).toString("hex");
const KEY = { tag: "schnorr", value: randomBytes(32).toString("hex") };
const tmp = () => mkdtempSync(join(tmpdir(), "qvitrn-dk-"));
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

test("the sealed deploy key exists, decrypts and is private BEFORE the lock call, and survives a failing lock", async () => {
  const dir = tmp();
  try {
    let seenBeforeLock = null;
    await assert.rejects(
      sealThenLock({
        address: ADDR, signingKey: KEY, passphrase: PASS, dir,
        lock: async (key) => {
          seenBeforeLock = { exists: existsSync(sealedDeployKeyPath(ADDR, dir)), key: await loadSealedDeployKey({ address: ADDR, passphrase: PASS, dir }), arg: key };
          throw new Error("fake lock failed");
        },
      }),
      /fake lock failed/,
    );
    assert.equal(seenBeforeLock.exists, true);
    assert.deepEqual(seenBeforeLock.key, KEY);
    assert.deepEqual(seenBeforeLock.arg, KEY);
    // still there after the failure, so a later `five-wallet:lock` can use it
    assert.deepEqual(await loadSealedDeployKey({ address: ADDR, passphrase: PASS, dir }), KEY);
    assert.equal(statSync(sealedDeployKeyPath(ADDR, dir)).mode & 0o077, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("if sealing or the read-back fails, the lock is never called", async () => {
  const dir = tmp();
  try {
    let called = false;
    const lock = async () => { called = true; };
    await assert.rejects(sealThenLock({ address: ADDR, signingKey: KEY, passphrase: "short", dir, lock }), /did not write and decrypt back/);
    await assert.rejects(sealThenLock({ address: ADDR, signingKey: null, passphrase: PASS, dir, lock }), /no deploy key to seal/);
    await assert.rejects(sealThenLock({ address: ADDR, signingKey: { tag: "schnorr" }, passphrase: PASS, dir, lock }), /no deploy key to seal/);
    // a directory where the file must go: the write fails, the lock is not called
    const blocked = join(dir, "blocked");
    writeFileSync(blocked, "not a directory");
    await assert.rejects(sealThenLock({ address: ADDR, signingKey: KEY, passphrase: PASS, dir: join(blocked, "x"), lock }), /REFUSED/);
    assert.equal(called, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a successful lock deletes the local sealed key; ensure keeps an existing decryptable one", async () => {
  const dir = tmp();
  try {
    await ensureSealedDeployKey({ address: ADDR, signingKey: KEY, passphrase: PASS, dir });
    const first = readFileSync(sealedDeployKeyPath(ADDR, dir), "utf8");
    await ensureSealedDeployKey({ address: ADDR, signingKey: KEY, passphrase: PASS, dir });
    assert.equal(readFileSync(sealedDeployKeyPath(ADDR, dir), "utf8"), first);
    const result = await sealThenLock({ address: ADDR, signingKey: KEY, passphrase: PASS, dir, lock: async () => ({ tx: "00ab" }) });
    assert.deepEqual(result, { tx: "00ab" });
    assert.equal(existsSync(sealedDeployKeyPath(ADDR, dir)), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("only sealed text is in the folder that uploads: no plaintext key, no passphrase", async () => {
  const dir = tmp();
  try {
    await sealDeployKey({ address: ADDR, signingKey: KEY, passphrase: PASS, dir });
    // the same name patterns the workflow's `find` uses for the artifacts
    const uploaded = walk(dir).filter((f) => /\.(backup|current-backup|receipt)\.json$/.test(f) || /deploy-key\.backup\.json$/.test(f));
    assert.ok(uploaded.some((f) => f.endsWith("deploy-key.backup.json")));
    for (const file of walk(dir)) {
      const text = readFileSync(file, "utf8");
      assert.equal(text.includes(KEY.value), false, file);
      assert.equal(text.includes(PASS), false, file);
    }
    const sealed = JSON.parse(readFileSync(sealedDeployKeyPath(ADDR, dir), "utf8"));
    assert.deepEqual(Object.keys(sealed).sort(), ["ct", "iv", "salt", "v"]);
    assert.equal(sealed.v, 3);
    await assert.rejects(loadSealedDeployKey({ address: ADDR, passphrase: "wrong-passphrase", dir }), /passphrase did not open/);
    await assert.rejects(loadSealedDeployKey({ address: randomBytes(32).toString("hex"), passphrase: PASS, dir }), /belongs to another contract/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the workflow seals and uploads the deploy key before the lock step, and never uploads the passphrase", () => {
  const yml = readFileSync(join(REPO_ROOT, ".github", "workflows", "five-wallet.yml"), "utf8");
  const at = (needle) => yml.indexOf(needle);
  assert.ok(at("npm run five-wallet -- --prepare") > 0);
  assert.ok(at("name: tester-deploy-key-sealed") > at("npm run five-wallet -- --prepare"));
  assert.ok(at("name: tester-deploy-key-sealed") < at("run: npm run five-wallet\n"), "upload must precede the lock/run step");
  const uploads = [...yml.matchAll(/upload-artifact@v4\n\s+with:\n\s+name: (\S+)\n\s+path: ([^\n]+)/g)].map((m) => ({ name: m[1], path: m[2] }));
  assert.ok(uploads.length >= 3);
  for (const u of uploads) assert.equal(/pass|five\.json|wallet\.json|\.secret|\.current(?!-backup)/i.test(u.path), false, u.path);
  assert.match(yml, /find "\$QVITRN_CUSTODY_DIR" -type f -name 'deploy-key\.backup\.json'/);
});

// five-wallet:lock refusals happen before any wallet is opened or any network call.
const writeFive = (home) => {
  mkdirSync(join(home, ".qvitrn"), { recursive: true });
  writeFileSync(join(home, ".qvitrn", "five.json"), JSON.stringify({ network: "preview", wallets: [1, 2, 3, 4, 5].map((n) => ({ name: `t${n}`, seed: randomBytes(32).toString("hex"), edSecret: randomBytes(32).toString("hex") })) }), { mode: 0o600 });
};
const runLock = (env, args = ["--contract", ADDR]) => {
  const home = tmp();
  try {
    writeFive(home); // five.json must exist: five-wallet:lock never creates wallets
    const r = spawnSync(process.execPath, ["--experimental-strip-types", "scripts/tester/lock.mjs", ...args], {
      cwd: REPO_ROOT, encoding: "utf8", timeout: 60000,
      env: { PATH: process.env.PATH, HOME: home, QVITRN_CUSTODY_DIR: join(home, "custody"), QVITRN_PASSPHRASE: PASS, ...env },
    });
    return { code: r.status, out: (r.stdout + r.stderr) };
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
};

test("five-wallet:lock refuses a non-Preview network or host", () => {
  const net = runLock({ QVITRN_NETWORK_ID: "mainnet" });
  assert.equal(net.code, 1);
  assert.match(net.out, /REFUSED: Preview only/);
  const host = runLock({ QVITRN_INDEXER: "https://indexer.mainnet.midnight.network/api/v4/graphql" });
  assert.match(host.out, /not a Midnight Preview host/);
  assert.equal(runLock({}, []).code, 2);
});

test("five-wallet:lock refuses without a sealed file, and with the wrong passphrase", async () => {
  const none = runLock({});
  assert.equal(none.code, 1);
  assert.match(none.out, /no sealed deploy key/);
  // same flow with a real sealed file under the custody dir the CLI will use
  const home = tmp();
  try {
    const custody = join(home, "custody");
    process.env.QVITRN_CUSTODY_DIR = custody;
    await sealDeployKey({ address: ADDR, signingKey: KEY, passphrase: PASS });
    delete process.env.QVITRN_CUSTODY_DIR;
    writeFive(home);
    const base = { PATH: process.env.PATH, HOME: home, QVITRN_CUSTODY_DIR: custody };
    const wrong = spawnSync(process.execPath, ["--experimental-strip-types", "scripts/tester/lock.mjs", "--contract", ADDR], { cwd: REPO_ROOT, encoding: "utf8", timeout: 60000, env: { ...base, QVITRN_PASSPHRASE: "not-the-passphrase" } });
    assert.equal(wrong.status, 1);
    assert.match(wrong.stdout + wrong.stderr, /passphrase did not open the sealed deploy key/);
    assert.equal(existsSync(join(contractCustodyDirFor(custody), "deploy-key.backup.json")), true, "a refusal must not delete the sealed key");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
const contractCustodyDirFor = (custody) => join(custody, ADDR.slice(0, 16));
