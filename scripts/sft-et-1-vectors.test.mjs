import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { pad, start, view, witness } from "./lib/circuit-session.mjs";
import { pinPoint, registerArgs } from "./lib/ed25519-pin.mjs";

if (!existsSync(new URL("../managed/sftet1/contract/index.js", import.meta.url))) {
  const compiled = spawnSync("compact", ["compile", "--skip-zk", "contracts/qvitrn-sft-et-1.compact", "managed/sftet1"], { stdio: "inherit" });
  assert.equal(compiled.status, 0);
}

const { Contract, pureCircuits, ledger } = await import("../managed/sftet1/contract/index.js");
const secret = pad("sft-secret");
const registrar = pad("registrar");
const user = pad("user-a");
const lotEnv = (self) => [pad("qvitrn"), registrar, pad("preprod"), self, pad("ed25519"), pad("sft"), 1n];
const etEnv = (self) => [pad(""), pad("qvitrn"), registrar, pad("preprod"), self, pad("ed25519"), pad("et"), 1n];

async function boot() {
  const session = await start(Contract, { holderSecret: witness(secret) }, [registrar, pinPoint(), pad("preprod")]);
  let ctx = session.ctx;
  ctx = (await session.contract.circuits.register(ctx, ...registerArgs(pureCircuits, session.self, registrar, secret))).context;
  ctx = (await session.contract.circuits.register(ctx, ...registerArgs(pureCircuits, session.self, user, secret))).context;
  return { ...session, ctx };
}

const prev = (ctx, account) => view(ledger, ctx).stateOf.lookup(account);
const nonce = (ctx, account) => view(ledger, ctx).nonceOf.lookup(account);
const lot = (ctx, account, collection, token) => {
  const key = pureCircuits.lotKey(account, collection, token);
  const book = view(ledger, ctx).lots;
  return book.member(key) ? book.lookup(key) : 0n;
};

test("partial SFT transfer keeps lot isolation and rejects a short quantity", async () => {
  const { contract, self, ctx: initial } = await boot();
  let ctx = (
    await contract.circuits.mintLot(initial, pad("col-a"), 1n, registrar, 10n, prev(initial, registrar), nonce(initial, registrar), ...lotEnv(self))
  ).context;
  ctx = (await contract.circuits.mintLot(ctx, pad("col-b"), 1n, registrar, 4n, prev(ctx, registrar), nonce(ctx, registrar), ...lotEnv(self))).context;
  await assert.rejects(
    () => contract.circuits.transferLot(ctx, registrar, user, pad("col-a"), 1n, 11n, prev(ctx, registrar), nonce(ctx, registrar), ...lotEnv(self)),
    /underflow/,
  );
  ctx = (await contract.circuits.transferLot(ctx, registrar, user, pad("col-a"), 1n, 3n, prev(ctx, registrar), nonce(ctx, registrar), ...lotEnv(self))).context;
  assert.equal(lot(ctx, registrar, pad("col-a"), 1n), 7n);
  assert.equal(lot(ctx, user, pad("col-a"), 1n), 3n);
  assert.equal(lot(ctx, registrar, pad("col-b"), 1n), 4n);
  assert.equal(lot(ctx, registrar, pad("col-a"), 1n) + lot(ctx, user, pad("col-a"), 1n), 10n);
});

test("a closed lot cannot be reused and a replayed partial transfer leaves quantities", async () => {
  const { contract, self, ctx: initial } = await boot();
  let ctx = (
    await contract.circuits.mintLot(initial, pad("col-a"), 1n, registrar, 10n, prev(initial, registrar), nonce(initial, registrar), ...lotEnv(self))
  ).context;
  ctx = (await contract.circuits.mintLot(ctx, pad("col-b"), 1n, registrar, 4n, prev(ctx, registrar), nonce(ctx, registrar), ...lotEnv(self))).context;
  const previous = prev(ctx, registrar);
  const cursor = nonce(ctx, registrar);
  ctx = (await contract.circuits.transferLot(ctx, registrar, user, pad("col-a"), 1n, 3n, previous, cursor, ...lotEnv(self))).context;
  await assert.rejects(
    () => contract.circuits.transferLot(ctx, registrar, user, pad("col-a"), 1n, 3n, previous, cursor, ...lotEnv(self)),
    /replay|stale/,
  );
  assert.equal(lot(ctx, registrar, pad("col-a"), 1n), 7n);
  assert.equal(lot(ctx, user, pad("col-a"), 1n), 3n);
  assert.equal(lot(ctx, registrar, pad("col-b"), 1n), 4n);
  ctx = (await contract.circuits.closeLot(ctx, pad("col-a"), 1n, prev(ctx, registrar), nonce(ctx, registrar), ...lotEnv(self))).context;
  await assert.rejects(
    () => contract.circuits.transferLot(ctx, registrar, user, pad("col-a"), 1n, 1n, prev(ctx, registrar), nonce(ctx, registrar), ...lotEnv(self)),
    /closed/,
  );
  await assert.rejects(
    () => contract.circuits.mintLot(ctx, pad("col-a"), 1n, registrar, 1n, prev(ctx, registrar), nonce(ctx, registrar), ...lotEnv(self)),
    /closed/,
  );
  assert.equal(lot(ctx, registrar, pad("col-a"), 1n), 7n);
  assert.equal(lot(ctx, user, pad("col-a"), 1n), 3n);
  assert.equal(lot(ctx, registrar, pad("col-b"), 1n), 4n);
  assert.notEqual(
    Buffer.from(pureCircuits.lotIdentity(pad("col-a"), 1n)).toString("hex"),
    Buffer.from(pureCircuits.lotKey(registrar, pad("col-a"), 1n)).toString("hex"),
  );
});

test("ET rejects unregistered types, wrong schemas, wrong records, stale state, and unauthorized updates", async () => {
  const { contract, self, ctx: initial } = await boot();
  const bad = new Contract({ holderSecret: witness(pad("wrong-secret")) });
  await assert.rejects(
    () => contract.circuits.putRecord(initial, pad("deed"), 1n, pad("rec-1"), pad("meta-1"), prev(initial, registrar), nonce(initial, registrar), ...etEnv(self)),
    /unregistered/,
  );
  let ctx = (await contract.circuits.registerType(initial, pad("deed"), 1n, prev(initial, registrar), nonce(initial, registrar), ...etEnv(self))).context;
  await assert.rejects(
    () => contract.circuits.putRecord(ctx, pad("deed"), 2n, pad("rec-1"), pad("meta-1"), prev(ctx, registrar), nonce(ctx, registrar), ...etEnv(self)),
    /schema/,
  );
  await assert.rejects(
    () => contract.circuits.putRecord(ctx, pad("deed"), 1n, pad(""), pad("meta-1"), prev(ctx, registrar), nonce(ctx, registrar), ...etEnv(self)),
    /record/,
  );
  await assert.rejects(
    () => contract.circuits.putRecord(ctx, pad("deed"), 1n, pad("rec-1"), pad("meta-1"), pad("stale"), nonce(ctx, registrar), ...etEnv(self)),
    /stale/,
  );
  await assert.rejects(
    () => bad.circuits.putRecord(ctx, pad("deed"), 1n, pad("rec-1"), pad("meta-1"), prev(ctx, registrar), nonce(ctx, registrar), ...etEnv(self)),
    /auth/,
  );
  ctx = (await contract.circuits.putRecord(ctx, pad("deed"), 1n, pad("rec-1"), pad("meta-1"), prev(ctx, registrar), nonce(ctx, registrar), ...etEnv(self))).context;
  const first = pureCircuits.recordKey(pad("deed"), pad("rec-1"));
  ctx = (await contract.circuits.putRecord(ctx, pad("deed"), 1n, pad("rec-2"), pad("meta-2"), prev(ctx, registrar), nonce(ctx, registrar), ...etEnv(self))).context;
  const book = view(ledger, ctx).records;
  assert.equal(Buffer.from(book.lookup(first)).toString().replace(/\0+$/, ""), "meta-1");
  assert.equal(Buffer.from(book.lookup(pureCircuits.recordKey(pad("deed"), pad("rec-2")))).toString().replace(/\0+$/, ""), "meta-2");
});

test("an ET record is not a balance, cannot be moved, and retirement blocks a later write", async () => {
  const { contract, self, ctx: initial } = await boot();
  let ctx = (
    await contract.circuits.mintLot(initial, pad("col-a"), 1n, registrar, 5n, prev(initial, registrar), nonce(initial, registrar), ...lotEnv(self))
  ).context;
  ctx = (await contract.circuits.registerType(ctx, pad("deed"), 1n, prev(ctx, registrar), nonce(ctx, registrar), ...etEnv(self))).context;
  ctx = (
    await contract.circuits.putRecord(ctx, pad("deed"), 1n, pad("rec-1"), pad("meta-1"), prev(ctx, registrar), nonce(ctx, registrar), ...etEnv(self))
  ).context;
  assert.equal(lot(ctx, registrar, pad("col-a"), 1n), 5n);
  const record = pureCircuits.recordKey(pad("deed"), pad("rec-1"));
  assert.notEqual(Buffer.from(record).toString("hex"), Buffer.from(pureCircuits.lotKey(registrar, pad("col-a"), 1n)).toString("hex"));
  assert.equal(view(ledger, ctx).lifecycle.lookup(record), 1n);
  const held = lot(ctx, registrar, pad("col-a"), 1n);
  const commitment = Buffer.from(view(ledger, ctx).records.lookup(record)).toString("hex");
  await assert.rejects(
    () => contract.circuits.putRecord(ctx, pad("deed"), 1n, pad("rec-2"), pad("meta-1"), prev(ctx, registrar), nonce(ctx, registrar), ...etEnv(self)),
    /commitment/,
  );
  await assert.rejects(() => contract.circuits.moveRecord(ctx, pad("deed"), pad("rec-1"), user), /not transferable/);
  assert.equal(lot(ctx, registrar, pad("col-a"), 1n), held);
  assert.equal(Buffer.from(view(ledger, ctx).records.lookup(record)).toString("hex"), commitment);
  ctx = (await contract.circuits.retireRecord(ctx, pad("deed"), 1n, pad("rec-1"), prev(ctx, registrar), nonce(ctx, registrar), ...etEnv(self))).context;
  assert.equal(view(ledger, ctx).lifecycle.lookup(record), 2n);
  await assert.rejects(
    () => contract.circuits.putRecord(ctx, pad("deed"), 1n, pad("rec-1"), pad("meta-3"), prev(ctx, registrar), nonce(ctx, registrar), ...etEnv(self)),
    /retired/,
  );
  assert.equal(lot(ctx, registrar, pad("col-a"), 1n), 5n);
  assert.equal(Buffer.from(pureCircuits.familyLot()).toString().replace(/\0+$/, ""), "sft");
  assert.equal(Buffer.from(pureCircuits.familyRecord()).toString().replace(/\0+$/, ""), "et");
  assert.equal(Buffer.from(pureCircuits.retentionOf()).toString().replace(/\0+$/, ""), "no-deletion");
});
