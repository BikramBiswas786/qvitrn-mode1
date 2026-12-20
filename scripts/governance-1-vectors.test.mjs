import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { pad, start, view, witness } from "./lib/circuit-session.mjs";
import { pinPoint, signPin } from "./lib/ed25519-pin.mjs";

if (!existsSync(new URL("../managed/gov1/contract/index.js", import.meta.url))) {
  const compiled = spawnSync("compact", ["compile", "--skip-zk", "contracts/qvitrn-governance-1.compact", "managed/gov1"], { stdio: "inherit" });
  assert.equal(compiled.status, 0);
}

const { Contract, pureCircuits, ledger } = await import("../managed/gov1/contract/index.js");
const secretA = pad("officer-a");
const secretB = pad("officer-b");
const witnesses = { officerASecret: witness(secretA), officerBSecret: witness(secretB) };

async function boot() {
  const session = await start(Contract, witnesses, [pad("officer-a"), pad("officer-b"), pad("asset-a"), 25n, pinPoint(), pinPoint(), pad("preprod")]);
  const keyA = pureCircuits.keyOf(session.self, pad("officer-a"), secretA);
  const keyB = pureCircuits.keyOf(session.self, pad("officer-b"), secretB);
  const msg = pureCircuits.enrollMessage(session.self, keyA, keyB);
  const ctx = (await session.contract.circuits.enroll(session.ctx, keyA, keyB, signPin(msg), signPin(msg), pinPoint(), pinPoint())).context;
  return { ...session, ctx };
}

test("officers must be distinct and two keys are not an institution claim", async () => {
  const contract = new Contract(witnesses);
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad("same"), pad("same"), pad("asset-a"), 1n, pinPoint(), pinPoint(), pad("preprod")),
    /same officer/,
  );
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad(""), pad("officer-b"), pad("asset-a"), 1n, pinPoint(), pinPoint(), pad("preprod")),
    /officer/,
  );
  const { ctx } = await boot();
  const book = view(ledger, ctx);
  assert.equal(book.threshold, 2n);
  assert.equal(book.balances.lookup(pad("asset-a")), 25n);
  assert.notEqual(Buffer.from(book.keyA).toString("hex"), Buffer.from(book.keyB).toString("hex"));
});

test("upgrade preserves balances, refuses downgrade, a single officer, and a locked committee", async () => {
  const session = await boot();
  const { contract } = session;
  let ctx = session.ctx;
  const bad = new Contract({ officerASecret: witness(secretA), officerBSecret: witness(pad("wrong-secret")) });
  await assert.rejects(() => bad.circuits.upgrade(ctx, 2n, 2n, 0n), /auth/);
  await assert.rejects(() => contract.circuits.upgrade(ctx, 1n, 2n, 0n), /downgrade/);
  await assert.rejects(() => contract.circuits.upgrade(ctx, 0n, 0n, 0n), /downgrade/);
  ctx = (await contract.circuits.upgrade(ctx, 2n, 2n, 0n)).context;
  assert.equal(view(ledger, ctx).profileVersion, 2n);
  assert.equal(view(ledger, ctx).verifierVersion, 2n);
  assert.equal(view(ledger, ctx).balances.lookup(pad("asset-a")), 25n);
  ctx = (await contract.circuits.lock(ctx, 1n, pad("preprod"))).context;
  assert.equal(view(ledger, ctx).locked, true);
  assert.equal(view(ledger, ctx).balances.lookup(pad("asset-a")), 25n);
  await assert.rejects(() => contract.circuits.upgrade(ctx, 3n, 3n, 2n), /lock/);
  assert.equal(view(ledger, ctx).profileVersion, 2n);
});
