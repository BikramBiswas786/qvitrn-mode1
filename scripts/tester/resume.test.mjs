import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { REPO_ROOT } from "./wallet-file.mjs";
import { resumeOrDeploy } from "./deploy.mjs";
import { attachRun } from "../evidence-run.mjs";
import { removeSealedIfLocked, sealDeployKey, sealedDeployKeyPath } from "./deploy-key.mjs";
import { verifyRunsFile } from "../evidence-verify.mjs";
import { labelRun } from "../evidence-labels.mjs";

const ADDR = randomBytes(32).toString("hex");
const KEY = { tag: "schnorr", value: randomBytes(32).toString("hex") };
const PASS = "pass-" + randomBytes(4).toString("hex");
const tmp = () => mkdtempSync(join(tmpdir(), "qvitrn-resume-"));

// A fake deploy: address + key exist after create(); submit() returns a tx id; confirm() says whether the chain has it.
function fakes(over = {}) {
  const calls = { create: 0, submit: 0, adopt: [], saved: [], sealed: [] };
  const disk = {};
  return {
    calls, disk,
    deps: {
      save: (f) => { calls.saved.push(JSON.parse(JSON.stringify(f))); Object.assign(disk, JSON.parse(JSON.stringify(f))); },
      create: async () => { calls.create += 1; return { address: ADDR, signingKey: KEY, unprovenTx: {} }; },
      submit: async () => { calls.submit += 1; return "tx-deploy-1"; },
      confirm: async () => true,
      adopt: async (a, k) => calls.adopt.push([a, k]),
      seal: async (a, k) => calls.sealed.push([a, k]),
      ...over,
    },
  };
}

test("deploy: address, key and tx id are in the tester file when confirmation throws, and a re-run continues instead of deploying again", async () => {
  const f = fakes({ confirm: async () => { throw new Error("indexer timed out"); } });
  const state = { network: "preview", accounts: [] };
  await assert.rejects(resumeOrDeploy({ state, ...f.deps }), /indexer timed out/);
  assert.equal(f.calls.submit, 1);
  assert.equal(state.contract, ADDR);
  assert.deepEqual(state.deployKey, KEY);
  assert.equal(state.deployTx, "tx-deploy-1");
  assert.equal(f.disk.deployTx, "tx-deploy-1", "saved to disk before confirmation was awaited");
  assert.equal(f.calls.sealed.length, 1, "sealed copy attempted before submit");

  const f2 = fakes();
  f2.deps.create = async () => { throw new Error("must not deploy a second contract"); };
  f2.deps.submit = f2.deps.create;
  const out = await resumeOrDeploy({ state: JSON.parse(JSON.stringify(f.disk)), ...f2.deps });
  assert.deepEqual(out, { address: ADDR, tx: "tx-deploy-1", resumed: true });
  assert.equal(f2.calls.adopt.length, 1);
});

test("deploy: the address and key are saved before the tx is submitted; a failing seal stops before submit", async () => {
  const f = fakes();
  let atSubmit = null;
  f.deps.submit = async () => { atSubmit = { ...f.disk }; return "tx-1"; };
  await resumeOrDeploy({ state: {}, ...f.deps });
  assert.equal(atSubmit.contract, ADDR);
  assert.deepEqual(atSubmit.deployKey, KEY);
  assert.equal(atSubmit.deployTx, undefined);

  const g = fakes({ seal: async () => { throw new Error("seal failed"); } });
  await assert.rejects(resumeOrDeploy({ state: {}, ...g.deps }), /seal failed/);
  assert.equal(g.calls.submit, 0);
});

test("deploy: a pending address that was never submitted is dropped and a new contract is deployed; a submitted one that is not on the indexer is refused", async () => {
  let n = 0;
  const never = fakes({ confirm: async () => (n += 1) > 1 });
  const state = { contract: ADDR, deployKey: KEY };
  const out = await resumeOrDeploy({ state, ...never.deps });
  assert.equal(never.calls.create, 1);
  assert.equal(out.resumed, false);

  const submitted = fakes({ confirm: async () => false });
  await assert.rejects(resumeOrDeploy({ state: { contract: ADDR, deployKey: KEY, deployTx: "tx-9" }, ...submitted.deps }), /submitted but the indexer does not show the contract/);
  assert.equal(submitted.calls.create, 0);
});

test("evidence: one contract -> one record; the run step updates the prepare record instead of appending", () => {
  const prepare = { startedAt: "t0", contract: ADDR, wallets: [{ name: "fee-wallet" }], entries: [{ op: "deploy", tx: "d" }] };
  const evidence = { runs: [prepare] };
  const fresh = {
    startedAt: "t1", contract: null, wallets: [{ name: "fee-wallet" }],
    entries: [{ op: "deploy", tx: "d" }, { op: "register", tx: "r" }],
    feeWallets: 1, accounts: ["holder", "recipient"], fundedBy: "fees paid by one fee wallet", token: "fungible",
  };
  evidence.runs.push(fresh);
  const kept = attachRun(evidence, fresh, ADDR);
  assert.equal(kept, prepare);
  assert.equal(evidence.runs.length, 1);
  assert.deepEqual(kept.entries.map((e) => e.op), ["deploy", "register"], "no duplicate deploy entry");
  assert.deepEqual(kept.wallets.map((w) => w.name), ["fee-wallet"], "the fee wallet is listed once");
  assert.equal(kept.feeWallets, 1);
  assert.equal(kept.token, "fungible");
  // a new contract gets its own record
  const other = { entries: [], wallets: [] };
  evidence.runs.push(other);
  assert.equal(attachRun(evidence, other, "e".repeat(64)), other);
  assert.equal(evidence.runs.length, 2);
});

test("the tester-run wiring attaches the run by contract at start and after deploy", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("./tester-run.mjs", import.meta.url), "utf8");
  assert.equal((src.match(/attachRun\(evidence, run,/g) ?? []).length, 2);
  assert.match(src, /removeSealedIfLocked\(address, authorityNow\)/);
});

test("rerun of an already-locked contract removes the local sealed deploy key only when committee length is 0", async () => {
  const dir = tmp();
  try {
    await sealDeployKey({ address: ADDR, signingKey: KEY, passphrase: PASS, dir });
    assert.equal(await removeSealedIfLocked(ADDR, { committee: [{ kind: "schnorr" }] }, dir), false);
    assert.equal(await removeSealedIfLocked(ADDR, null, dir), false);
    assert.equal(existsSync(sealedDeployKeyPath(ADDR, dir)), true, "kept while the committee is not empty or unknown");
    assert.equal(await removeSealedIfLocked(ADDR, { threshold: 1, committee: [] }, dir), true);
    assert.equal(existsSync(sealedDeployKeyPath(ADDR, dir)), false);
    assert.equal(await removeSealedIfLocked(ADDR, { committee: [] }, dir), false, "nothing left to remove");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("check-evidence confirms that a lock-authority tx touches the contract", async () => {
  const run = (address) => labelRun({
    contract: ADDR,
    feeWallets: 1,
    token: "fungible",
    fundedBy: "fees paid by one fee wallet",
    accounts: ["holder", "recipient"],
    entries: [{ op: "lock-authority", account: "t1", tx: "L", indexerHash: "hL", block: 5 }],
  }, { committee: [] });
  const file = (r) => ({ network: "preview", runs: [r] });
  const lookupWith = (address) => async () => ({ hash: "hL", block: { height: 5 }, contractActions: [{ address }] });
  assert.equal((await verifyRunsFile(file(run()), lookupWith(ADDR), async () => ({ committee: [] }))).ok, true);
  const bad = await verifyRunsFile(file(run()), lookupWith("f".repeat(64)), async () => ({ committee: [] }));
  assert.equal(bad.ok, false);
  assert.match(bad.problems.join(), /lock-authority t1: does not touch contract/);
});

test("tester:lock refuses with a clear message when the tester file is missing, and creates nothing", () => {
  const home = tmp();
  try {
    const r = spawnSync(process.execPath, ["--experimental-strip-types", "scripts/tester/lock.mjs", "--contract", ADDR], {
      cwd: REPO_ROOT, encoding: "utf8", timeout: 60000,
      env: { PATH: process.env.PATH, HOME: home, QVITRN_CUSTODY_DIR: join(home, "custody"), QVITRN_PASSPHRASE: PASS },
    });
    const out = r.stdout + r.stderr;
    assert.equal(r.status, 1);
    assert.match(out, /REFUSED: no tester file at .*tester\.json\. This command never creates accounts\. Run `npm run tester:init`/);
    assert.deepEqual(readdirSync(home), [], "no .qvitrn folder, no account, no custody file was created");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
