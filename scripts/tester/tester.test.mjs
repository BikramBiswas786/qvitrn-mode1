import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync, chmodSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { PREVIEW, assertPreviewNetwork, assertLocalProofServer, previewConfigFromEnv, isLoopbackUrl } from "./preview.mjs";
import { loadFunderSeed, REPO_ROOT, writePrivateJson, createFunderFile } from "./wallet-file.mjs";
import { writeEvidence } from "./common.mjs";
import { verifyRunsFile } from "../evidence-verify.mjs";

const SEED = randomBytes(32).toString("hex");
const okConfig = { networkId: "preview", indexer: PREVIEW.indexer, indexerWs: PREVIEW.indexerWs, relay: PREVIEW.relay };
const fakeFetch = (status, body) => {
  const calls = [];
  const impl = async (url) => {
    calls.push(String(url));
    return { ok: status === 200, status, text: async () => body };
  };
  impl.calls = calls;
  return impl;
};

test("Preview config passes; any other network id or host is refused", () => {
  assert.equal(assertPreviewNetwork(okConfig), true);
  assert.throws(() => assertPreviewNetwork({ ...okConfig, networkId: "mainnet" }), /Preview only/);
  assert.throws(() => assertPreviewNetwork({ ...okConfig, networkId: "testnet-02" }), /Preview only/);
  assert.throws(() => assertPreviewNetwork({ ...okConfig, indexer: "https://indexer.mainnet.midnight.network/api/v4/graphql" }), /not a Midnight Preview host/);
  assert.throws(() => assertPreviewNetwork({ ...okConfig, relay: "wss://rpc.preview.midnight.network.evil.example" }), /not a Midnight Preview host/);
  assert.throws(() => assertPreviewNetwork({ ...okConfig, indexer: "http://indexer.preview.midnight.network/api/v4/graphql" }), /must use https/);
  assert.throws(() => previewConfigFromEnv({ QVITRN_NETWORK_ID: "mainnet" }), /Preview only/);
});

test("a remote proof server is refused before any request is made", async () => {
  assert.throws(() => previewConfigFromEnv({ QVITRN_PROOF_SERVER: "https://prover.example.com" }), /this machine/);
  for (const url of ["https://127.0.0.1:6300", "http://10.0.0.5:6300", "http://prover.example.com:6300", "http://127.0.0.1.nip.io:6300"]) {
    const spy = fakeFetch(200, "9.0.2");
    await assert.rejects(assertLocalProofServer(url, spy), /must be on this machine/);
    assert.equal(spy.calls.length, 0);
  }
  assert.equal(isLoopbackUrl("http://localhost:6300"), true);
  assert.equal(isLoopbackUrl("http://[::1]:6300"), true);
});

test("the proof server must report exactly 9.0.2 (fail closed)", async () => {
  assert.equal(await assertLocalProofServer("http://127.0.0.1:6300", fakeFetch(200, "9.0.2\n")), "9.0.2");
  await assert.rejects(assertLocalProofServer("http://127.0.0.1:6300", fakeFetch(200, "9.0.1")), /expected 9\.0\.2/);
  await assert.rejects(assertLocalProofServer("http://127.0.0.1:6300", fakeFetch(200, "9.0.20")), /expected 9\.0\.2/);
  await assert.rejects(assertLocalProofServer("http://127.0.0.1:6300", fakeFetch(500, "9.0.2")), /no proof server/);
  await assert.rejects(
    assertLocalProofServer("http://127.0.0.1:6300", async () => {
      throw new Error("ECONNREFUSED");
    }),
    /no proof server/,
  );
});

test("the wallet file must be outside the repo, private, and Preview; the seed never appears in errors", () => {
  const dir = mkdtempSync(join(tmpdir(), "qvitrn-wallet-"));
  try {
    const path = join(dir, "wallet.json");
    writeFileSync(path, JSON.stringify({ network: "preview", seed: SEED }));
    chmodSync(path, 0o644);
    assert.throws(() => loadFunderSeed({ QVITRN_WALLET_FILE: path }), (e) => /readable by other users/.test(e.message) && !e.message.includes(SEED));
    chmodSync(path, 0o600);
    assert.deepEqual(loadFunderSeed({ QVITRN_WALLET_FILE: path }), { seed: SEED, source: path });
    writeFileSync(path, JSON.stringify({ network: "mainnet", seed: SEED }));
    assert.throws(() => loadFunderSeed({ QVITRN_WALLET_FILE: path }), (e) => /Preview only/.test(e.message) && !e.message.includes(SEED));
    writeFileSync(path, JSON.stringify({ network: "preview", seed: "zz" }));
    assert.throws(() => loadFunderSeed({ QVITRN_WALLET_FILE: path }), /no 32-byte hex/);
    assert.throws(() => loadFunderSeed({ QVITRN_WALLET_FILE: join(dir, "missing.json") }), /No wallet file/);
    assert.throws(() => loadFunderSeed({ QVITRN_WALLET_FILE: join(REPO_ROOT, "package.json") }), /inside the repository/);
    assert.throws(() => writePrivateJson(join(REPO_ROOT, "evidence", "x.json"), {}), /inside the repository/);
    assert.equal(loadFunderSeed({ QVITRN_WALLET_SEED: SEED }).seed, SEED);
    assert.throws(() => loadFunderSeed({ QVITRN_WALLET_SEED: "12" }), /not a 32-byte/);
    // dummy seeds are refused (env and file), without echoing the value
    for (const dummy of ["07".repeat(32), "ab".repeat(32), "00".repeat(31) + "01"]) {
      assert.throws(() => loadFunderSeed({ QVITRN_WALLET_SEED: dummy }), (e) => /refusing/.test(e.message) && !e.message.includes(dummy));
      writeFileSync(path, JSON.stringify({ network: "preview", seed: dummy }));
      assert.throws(() => loadFunderSeed({ QVITRN_WALLET_FILE: path }), (e) => /refusing/.test(e.message) && !e.message.includes(dummy));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("wallet, tester, custody and key files are git-ignored", () => {
  const paths = [".qvitrn/wallet.json", "wallet.json", "tester.json", "midnight-preview-tester.json", "keys.json", "w1.current", "w1.current-backup.json", "w1.secret", "w1.successor", "pass.txt"];
  const out = execFileSync("git", ["check-ignore", "--no-index", ...paths], { cwd: REPO_ROOT, encoding: "utf8" });
  assert.deepEqual(out.trim().split("\n").sort(), [...paths].sort());
});

test("evidence files refuse secret-looking fields", () => {
  assert.throws(() => writeEvidence(join(tmpdir(), "never.json"), { runs: [{ seed: SEED }] }), /secret field/);
});

const runsFile = {
  network: "preview",
  runs: [
    {
      contract: "c".repeat(64),
      deploy: "tester, non-canonical",
      conforming: true,
      feeWallets: 1,
      token: "fungible",
      fundedBy: "fees paid by one fee wallet",
      accounts: ["holder", "recipient"],
      entries: [
        { op: "dust-register", account: "fee-wallet", tx: "01", indexerHash: "h1", block: 10 },
        { op: "deploy", account: "t1", tx: "02", indexerHash: "h2", block: 11 },
        { op: "transfer", account: "t1", tx: "03", indexerHash: "h3", block: 12 },
      ],
    },
  ],
};
const chain = {
  "01": { hash: "h1", block: { height: 10 }, contractActions: [] },
  "02": { hash: "h2", block: { height: 11 }, contractActions: [{ address: "c".repeat(64) }] },
  "03": { hash: "h3", block: { height: 12 }, contractActions: [{ address: "c".repeat(64) }] },
};
const lookupFrom = (table) => async (id) => table[id] ?? null;

test("check-evidence passes a run file that matches the indexer", async () => {
  const result = await verifyRunsFile(runsFile, lookupFrom(chain));
  assert.equal(result.ok, true, result.problems.join("; "));
  assert.equal(result.rows.length, 3);
});

test("check-evidence fails on a missing tx, a wrong hash or block, another contract, or a non-Preview file", async () => {
  const missing = await verifyRunsFile(runsFile, lookupFrom({ ...chain, "03": undefined }));
  assert.match(missing.problems.join(), /MISSING/);
  const wrongHash = await verifyRunsFile(runsFile, lookupFrom({ ...chain, "02": { ...chain["02"], hash: "zz" } }));
  assert.match(wrongHash.problems.join(), /hash zz/);
  const wrongBlock = await verifyRunsFile(runsFile, lookupFrom({ ...chain, "01": { ...chain["01"], block: { height: 99 } } }));
  assert.match(wrongBlock.problems.join(), /block 99/);
  const other = await verifyRunsFile(runsFile, lookupFrom({ ...chain, "03": { ...chain["03"], contractActions: [{ address: "d".repeat(64) }] } }));
  assert.match(other.problems.join(), /does not touch contract/);
  const notPreview = await verifyRunsFile({ ...runsFile, network: "mainnet" }, lookupFrom(chain));
  assert.equal(notPreview.ok, false);
  const noHash = await verifyRunsFile({ network: "preview", runs: [{ contract: "x", entries: [{ op: "dust-register", tx: "01" }] }] }, lookupFrom(chain));
  assert.match(noHash.problems.join(), /no indexer hash/);
});

test("tester:init writes a fresh fee wallet once, private, outside the repo, never overwriting", () => {
  const dir = mkdtempSync(join(tmpdir(), "qvitrn-init-"));
  try {
    const env = { QVITRN_WALLET_FILE: join(dir, "w", "wallet.json") };
    const first = createFunderFile(env);
    assert.equal(first.created, true);
    const seed = loadFunderSeed(env).seed;
    assert.match(seed, /^[0-9a-f]{64}$/);
    assert.equal(statSync(first.path).mode & 0o077, 0);
    assert.equal(createFunderFile(env).created, false);
    assert.equal(loadFunderSeed(env).seed, seed);
    assert.throws(() => createFunderFile({ QVITRN_WALLET_FILE: join(REPO_ROOT, "wallet.json") }), /inside the repository/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the tester file holds two Mode 1 accounts (holder, recipient) and no wallet seed; private, reused, never overwritten", async () => {
  const { loadOrCreateTester, loadTesterStrict } = await import("./common.mjs");
  const { readFileSync } = await import("node:fs");
  const dir = mkdtempSync(join(tmpdir(), "qvitrn-tester-file-"));
  try {
    const env = { QVITRN_TESTER_FILE: join(dir, "t", "tester.json") };
    assert.throws(() => loadTesterStrict(env), /REFUSED: no tester file/);
    const first = loadOrCreateTester(env);
    assert.deepEqual(first.tester.accounts.map((a) => a.role), ["holder", "recipient"]);
    for (const a of first.tester.accounts) {
      assert.match(a.edSecret, /^[0-9a-f]{64}$/);
      assert.ok(Buffer.byteLength(a.name) <= 32, "account name fits Bytes<32>");
    }
    assert.equal(/"seed"/.test(readFileSync(first.path, "utf8")), false, "no wallet seed in the tester file");
    assert.equal(statSync(first.path).mode & 0o077, 0);
    assert.deepEqual(loadOrCreateTester(env).tester, first.tester);
    writeFileSync(first.path, JSON.stringify({ network: "preview", accounts: [first.tester.accounts[0]] }), { mode: 0o600 });
    assert.throws(() => loadOrCreateTester(env), /not a Preview tester file/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the tester run uses one wallet: no NIGHT transfer to other wallets, every call paid by the fee wallet", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("./tester-run.mjs", import.meta.url), "utf8");
  const midnight = readFileSync(new URL("./midnight.mjs", import.meta.url), "utf8");
  assert.equal(/sendNight|fund-night/.test(src + midnight), false);
  assert.equal((src.match(/openWallet\(/g) ?? []).length, 1, "exactly one wallet is opened");
  assert.equal((src.match(/op: "issue"/g) ?? []).length, 1, "one issue");
  assert.equal((src.match(/op: "transfer"/g) ?? []).length, 1, "one spend");
});
