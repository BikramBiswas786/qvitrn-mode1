import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { pad, start, view, witness } from "./lib/circuit-session.mjs";

if (!existsSync(new URL("../managed/nft1/contract/index.js", import.meta.url))) {
  const compiled = spawnSync("compact", ["compile", "--skip-zk", "contracts/qvitrn-nft-1.compact", "managed/nft1"], { stdio: "inherit" });
  assert.equal(compiled.status, 0);
}

const { Contract, pureCircuits, ledger } = await import("../managed/nft1/contract/index.js");
const secret = pad("nft-secret");
const minter = pad("minter-a");

async function boot() {
  const session = await start(Contract, { minterSecret: witness(secret) }, [minter]);
  const key = pureCircuits.keyOf(session.self, minter, secret);
  const ctx = (await session.contract.circuits.register(session.ctx, minter, key)).context;
  return { ...session, ctx };
}

const prev = (ctx) => view(ledger, ctx).stateOf.lookup(minter);
const nonce = (ctx) => view(ledger, ctx).nonceOf.lookup(minter);

test("collection zero is refused and two collections can both mint token 1", async () => {
  const { contract, ctx: initial } = await boot();
  await assert.rejects(() => contract.circuits.createCollection(initial, pad(""), 2n, prev(initial), nonce(initial)), /collection/);
  let ctx = (await contract.circuits.createCollection(initial, pad("col-a"), 2n, prev(initial), nonce(initial))).context;
  ctx = (await contract.circuits.createCollection(ctx, pad("col-b"), 2n, prev(ctx), nonce(ctx))).context;
  const keyA = pureCircuits.tokenKey(pad("col-a"), 1n);
  const keyB = pureCircuits.tokenKey(pad("col-b"), 1n);
  assert.notEqual(Buffer.from(keyA).toString("hex"), Buffer.from(keyB).toString("hex"));
  ctx = (await contract.circuits.mint(ctx, pad("col-a"), 1n, pad("owner-a"), prev(ctx), nonce(ctx))).context;
  ctx = (await contract.circuits.mint(ctx, pad("col-b"), 1n, pad("owner-b"), prev(ctx), nonce(ctx))).context;
  const owners = view(ledger, ctx).owners;
  assert.equal(Buffer.from(owners.lookup(keyA)).toString().replace(/\0+$/, ""), "owner-a");
  assert.equal(Buffer.from(owners.lookup(keyB)).toString().replace(/\0+$/, ""), "owner-b");
  assert.equal(view(ledger, ctx).collectionMinted.lookup(pad("col-a")), 1n);
  assert.equal(view(ledger, ctx).collectionMinted.lookup(pad("col-b")), 1n);
});

test("duplicate, supply, freeze, stale state, and overflow are refused without dropping an existing owner", async () => {
  const { contract, ctx: initial } = await boot();
  let ctx = (await contract.circuits.createCollection(initial, pad("col-a"), 1n, prev(initial), nonce(initial))).context;
  ctx = (await contract.circuits.mint(ctx, pad("col-a"), 1n, pad("owner-a"), prev(ctx), nonce(ctx))).context;
  const ownerBefore = Buffer.from(view(ledger, ctx).owners.lookup(pureCircuits.tokenKey(pad("col-a"), 1n))).toString("hex");
  await assert.rejects(() => contract.circuits.mint(ctx, pad("col-a"), 1n, pad("owner-b"), prev(ctx), nonce(ctx)), /duplicate/);
  await assert.rejects(() => contract.circuits.mint(ctx, pad("col-a"), 2n, pad("owner-b"), prev(ctx), nonce(ctx)), /supply/);
  await assert.rejects(() => contract.circuits.mint(ctx, pad("col-a"), 2n, pad("owner-b"), pad("stale-state"), nonce(ctx)), /stale/);
  ctx = (await contract.circuits.freeze(ctx, pad("col-a"), prev(ctx), nonce(ctx))).context;
  await assert.rejects(() => contract.circuits.mint(ctx, pad("col-a"), 2n, pad("owner-b"), prev(ctx), nonce(ctx)), /freeze|supply/);
  assert.equal(Buffer.from(view(ledger, ctx).owners.lookup(pureCircuits.tokenKey(pad("col-a"), 1n))).toString("hex"), ownerBefore);
  assert.throws(() => pureCircuits.checkedAdd((1n << 64n) - 1n, 1n), /overflow|greater than/);
});
