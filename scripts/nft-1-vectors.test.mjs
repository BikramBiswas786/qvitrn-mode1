import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { pad, start, view, witness } from "./lib/circuit-session.mjs";
import { pinPoint, registerArgs } from "./lib/ed25519-pin.mjs";

if (!existsSync(new URL("../managed/nft1/contract/index.js", import.meta.url))) {
  const compiled = spawnSync("compact", ["compile", "--skip-zk", "contracts/qvitrn-nft-1.compact", "managed/nft1"], { stdio: "inherit" });
  assert.equal(compiled.status, 0);
}

const { Contract, pureCircuits, ledger } = await import("../managed/nft1/contract/index.js");
const secret = pad("nft-secret");
const minter = pad("minter-a");
const env = (self) => [pad("qvitrn"), minter, pad("preprod"), self, pad("ed25519"), pad("nft"), 1n];

async function boot() {
  const session = await start(Contract, { minterSecret: witness(secret) }, [minter, pinPoint(), pad("preprod")]);
  const ctx = (await session.contract.circuits.register(session.ctx, ...registerArgs(pureCircuits, session.self, minter, secret))).context;
  return { ...session, ctx };
}

const prev = (ctx) => view(ledger, ctx).stateOf.lookup(minter);
const nonce = (ctx) => view(ledger, ctx).nonceOf.lookup(minter);

test("collection zero is refused and two collections can both mint token 1", async () => {
  const { contract, self, ctx: initial } = await boot();
  await assert.rejects(() => contract.circuits.createCollection(initial, pad(""), 2n, prev(initial), nonce(initial), ...env(self)), /collection/);
  let ctx = (await contract.circuits.createCollection(initial, pad("col-a"), 2n, prev(initial), nonce(initial), ...env(self))).context;
  ctx = (await contract.circuits.createCollection(ctx, pad("col-b"), 2n, prev(ctx), nonce(ctx), ...env(self))).context;
  const keyA = pureCircuits.tokenKey(pad("col-a"), 1n);
  const keyB = pureCircuits.tokenKey(pad("col-b"), 1n);
  assert.notEqual(Buffer.from(keyA).toString("hex"), Buffer.from(keyB).toString("hex"));
  ctx = (await contract.circuits.mint(ctx, pad("col-a"), 1n, pad("owner-a"), prev(ctx), nonce(ctx), ...env(self))).context;
  ctx = (await contract.circuits.mint(ctx, pad("col-b"), 1n, pad("owner-b"), prev(ctx), nonce(ctx), ...env(self))).context;
  const owners = view(ledger, ctx).owners;
  assert.equal(Buffer.from(owners.lookup(keyA)).toString().replace(/\0+$/, ""), "owner-a");
  assert.equal(Buffer.from(owners.lookup(keyB)).toString().replace(/\0+$/, ""), "owner-b");
  assert.equal(view(ledger, ctx).collectionMinted.lookup(pad("col-a")), 1n);
  assert.equal(view(ledger, ctx).collectionMinted.lookup(pad("col-b")), 1n);
});

test("duplicate, supply, freeze, stale state, and overflow are refused without dropping an existing owner", async () => {
  const { contract, self, ctx: initial } = await boot();
  let ctx = (await contract.circuits.createCollection(initial, pad("col-a"), 1n, prev(initial), nonce(initial), ...env(self))).context;
  ctx = (await contract.circuits.mint(ctx, pad("col-a"), 1n, pad("owner-a"), prev(ctx), nonce(ctx), ...env(self))).context;
  const ownerBefore = Buffer.from(view(ledger, ctx).owners.lookup(pureCircuits.tokenKey(pad("col-a"), 1n))).toString("hex");
  await assert.rejects(() => contract.circuits.mint(ctx, pad("col-a"), 1n, pad("owner-b"), prev(ctx), nonce(ctx), ...env(self)), /duplicate/);
  await assert.rejects(() => contract.circuits.mint(ctx, pad("col-a"), 2n, pad("owner-b"), prev(ctx), nonce(ctx), ...env(self)), /supply/);
  await assert.rejects(() => contract.circuits.mint(ctx, pad("col-a"), 2n, pad("owner-b"), pad("stale-state"), nonce(ctx), ...env(self)), /stale/);
  ctx = (await contract.circuits.freeze(ctx, pad("col-a"), prev(ctx), nonce(ctx), ...env(self))).context;
  await assert.rejects(() => contract.circuits.mint(ctx, pad("col-a"), 2n, pad("owner-b"), prev(ctx), nonce(ctx), ...env(self)), /freeze|supply/);
  assert.equal(Buffer.from(view(ledger, ctx).owners.lookup(pureCircuits.tokenKey(pad("col-a"), 1n))).toString("hex"), ownerBefore);
  assert.throws(() => pureCircuits.checkedAdd((1n << 64n) - 1n, 1n), /overflow|greater than/);
});

test("a token cannot move across collections and a failed authorization leaves the owner", async () => {
  const { contract, self, ctx: initial } = await boot();
  const ownerA = pad("owner-a");
  const ownerB = pad("owner-b");
  let ctx = (await contract.circuits.register(initial, ...registerArgs(pureCircuits, self, ownerA, secret))).context;
  ctx = (await contract.circuits.register(ctx, ...registerArgs(pureCircuits, self, ownerB, secret))).context;
  ctx = (await contract.circuits.createCollection(ctx, pad("col-a"), 2n, prev(ctx), nonce(ctx), ...env(self))).context;
  ctx = (await contract.circuits.createCollection(ctx, pad("col-b"), 2n, prev(ctx), nonce(ctx), ...env(self))).context;
  assert.equal(view(ledger, ctx).collectionSchema.lookup(pad("col-a")), 1n);
  assert.equal(Buffer.from(pureCircuits.familyOf()).toString().replace(/\0+$/, ""), "nft");
  ctx = (await contract.circuits.mint(ctx, pad("col-a"), 1n, ownerA, prev(ctx), nonce(ctx), ...env(self))).context;
  ctx = (await contract.circuits.mint(ctx, pad("col-b"), 1n, ownerB, prev(ctx), nonce(ctx), ...env(self))).context;
  const keyA = pureCircuits.tokenKey(pad("col-a"), 1n);
  const keyB = pureCircuits.tokenKey(pad("col-b"), 1n);
  const ownerBefore = Buffer.from(view(ledger, ctx).owners.lookup(keyA)).toString("hex");
  const ownerState = () => view(ledger, ctx).stateOf.lookup(ownerA);
  const ownerNonce = () => view(ledger, ctx).nonceOf.lookup(ownerA);
  await assert.rejects(
    () => contract.circuits.transfer(ctx, ownerA, ownerB, pad("col-b"), 1n, ownerState(), ownerNonce(), ...env(self)),
    /owner/,
  );
  const wrong = new Contract({ minterSecret: witness(pad("wrong-secret")) });
  await assert.rejects(
    () => wrong.circuits.transfer(ctx, ownerA, ownerB, pad("col-a"), 1n, ownerState(), ownerNonce(), ...env(self)),
    /auth/,
  );
  await assert.rejects(
    () => contract.circuits.transfer(ctx, ownerA, ownerB, pad("col-a"), 1n, pad("stale-state"), ownerNonce(), ...env(self)),
    /stale/,
  );
  assert.equal(Buffer.from(view(ledger, ctx).owners.lookup(keyA)).toString("hex"), ownerBefore);
  assert.equal(Buffer.from(view(ledger, ctx).owners.lookup(keyB)).toString().replace(/\0+$/, ""), "owner-b");
  ctx = (await contract.circuits.transfer(ctx, ownerA, ownerB, pad("col-a"), 1n, ownerState(), ownerNonce(), ...env(self))).context;
  assert.equal(Buffer.from(view(ledger, ctx).owners.lookup(keyA)).toString().replace(/\0+$/, ""), "owner-b");
  await assert.rejects(
    () => contract.circuits.transfer(ctx, ownerA, ownerB, pad("col-a"), 1n, view(ledger, ctx).stateOf.lookup(ownerA), view(ledger, ctx).nonceOf.lookup(ownerA), ...env(self)),
    /owner/,
  );
  assert.equal(Buffer.from(view(ledger, ctx).owners.lookup(keyB)).toString().replace(/\0+$/, ""), "owner-b");
});
