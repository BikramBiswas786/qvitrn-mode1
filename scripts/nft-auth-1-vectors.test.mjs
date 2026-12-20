import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { ed25519 } from "@noble/curves/ed25519.js";
import { cellWitness, pad, start, view } from "./lib/circuit-session.mjs";
import { pinPoint, registerArgs } from "./lib/ed25519-pin.mjs";

if (!existsSync(new URL("../managed/nftauth1/contract/index.js", import.meta.url))) {
  const compiled = spawnSync("compact", ["compile", "--skip-zk", "contracts/qvitrn-nft-auth-1.compact", "managed/nftauth1"], { stdio: "inherit" });
  assert.equal(compiled.status, 0);
}

const { Contract, pureCircuits, ledger } = await import("../managed/nftauth1/contract/index.js");
const seed = new Uint8Array(32).fill(9);
const point = ed25519.Point.fromHex(ed25519.getPublicKey(seed));
const pk = { x: point.x, y: point.y };

function sign(message) {
  const raw = ed25519.sign(message, seed);
  const R = ed25519.Point.fromHex(raw.slice(0, 32));
  let s = 0n;
  for (let i = 0; i < 32; i += 1) s |= BigInt(raw[32 + i]) << (8n * BigInt(i));
  return { r: { x: R.x, y: R.y }, s };
}

function intent(self, asset, collection, tokenId, source, destination, previous, nextCommitment, op, nonce) {
  return pureCircuits.intentOf(
    pad("qvitrn-nft-auth-1"),
    self,
    asset,
    collection,
    pureCircuits.tokenKey(collection, tokenId),
    source,
    destination,
    previous,
    nextCommitment,
    pad(op),
    pureCircuits.wordOf(nonce),
  );
}

async function boot() {
  const cell = { current: pad("auth-secret"), next: pad("auth-next") };
  const witnesses = { holderSecret: cellWitness(cell, "current"), nextSecret: cellWitness(cell, "next") };
  const session = await start(Contract, witnesses, [pad("minter-a"), pk, pad("preprod")]);
  let ctx = session.ctx;
  for (const account of ["minter-a", "owner-a", "dest-a"]) {
    const key = pureCircuits.keyOf(session.self, pad(account), cell.current);
    const sig = sign(pureCircuits.registerMessage(session.self, pad(account), key));
    ctx = (await session.contract.circuits.register(ctx, pad(account), key, sig, pk)).context;
  }
  ctx = (await session.contract.circuits.grant(ctx, pad("col-a"), 1n, pad("owner-a"), pad("preprod"))).context;
  ctx = (await session.contract.circuits.grant(ctx, pad("col-b"), 1n, pad("owner-a"), pad("preprod"))).context;
  return { ...session, cell, ctx };
}

const prev = (ctx) => view(ledger, ctx).stateOf.lookup(pad("owner-a"));
const nonce = (ctx) => view(ledger, ctx).nonceOf.lookup(pad("owner-a"));
const attachment = (ctx, collection, tokenId) => {
  const book = view(ledger, ctx).attached;
  const key = pureCircuits.tokenKey(collection, tokenId);
  return book.member(key) ? Buffer.from(book.lookup(key)).toString("hex") : "";
};

test("failed attachment does not move ownership, and a good attachment does not touch the other token", async () => {
  const session = await boot();
  const { contract, cell, self } = session;
  let ctx = session.ctx;
  const asset = pad("asset-a");
  const next = pureCircuits.keyOf(self, pad("owner-a"), cell.next);
  const good = sign(intent(self, asset, pad("col-a"), 1n, pad("owner-a"), pad("dest-a"), prev(ctx), next, "attach", nonce(ctx)));
  const wrongSig = { ...good, s: good.s ^ 1n };
  const before = nonce(ctx);
  await assert.rejects(
    () => contract.circuits.attach(ctx, asset, pad("col-a"), 1n, pad("owner-a"), pad("dest-a"), next, wrongSig, pk, prev(ctx), nonce(ctx)),
    /signature/,
  );
  assert.equal(attachment(ctx, pad("col-a"), 1n), "");
  assert.equal(nonce(ctx), before);
  await assert.rejects(
    () => contract.circuits.attach(ctx, asset, pad("col-a"), 1n, pad("dest-a"), pad("owner-a"), next, good, pk, prev(ctx), nonce(ctx)),
    /owner|auth/,
  );
  cell.current = pad("wrong-secret");
  await assert.rejects(
    () => contract.circuits.attach(ctx, asset, pad("col-a"), 1n, pad("owner-a"), pad("dest-a"), next, good, pk, prev(ctx), nonce(ctx)),
    /auth/,
  );
  cell.current = pad("auth-secret");
  await assert.rejects(
    () => contract.circuits.attach(ctx, asset, pad("col-a"), 1n, pad("owner-a"), pad("dest-a"), next, good, pk, pad("stale"), nonce(ctx)),
    /stale/,
  );
  await assert.rejects(
    () => contract.circuits.attach(ctx, asset, pad("col-b"), 2n, pad("owner-a"), pad("dest-a"), next, good, pk, prev(ctx), nonce(ctx)),
    /token|owner/,
  );
  ctx = (await contract.circuits.attach(ctx, asset, pad("col-a"), 1n, pad("owner-a"), pad("dest-a"), next, good, pk, prev(ctx), nonce(ctx))).context;
  assert.equal(attachment(ctx, pad("col-a"), 1n), Buffer.from(pad("dest-a")).toString("hex"));
  assert.equal(attachment(ctx, pad("col-b"), 1n), "");
  await assert.rejects(
    () => contract.circuits.attach(ctx, asset, pad("col-a"), 1n, pad("owner-a"), pad("dest-a"), next, good, pk, prev(ctx), 0n),
    /replay|attached|auth/,
  );
  assert.equal(attachment(ctx, pad("col-a"), 1n), Buffer.from(pad("dest-a")).toString("hex"));
});

test("detach rolls back when the attachment does not match and clears it when the signature matches", async () => {
  const session = await boot();
  const { contract, cell, self } = session;
  let ctx = session.ctx;
  const asset = pad("asset-a");
  const next = pureCircuits.keyOf(self, pad("owner-a"), cell.next);
  const opened = sign(intent(self, asset, pad("col-a"), 1n, pad("owner-a"), pad("dest-a"), prev(ctx), next, "attach", nonce(ctx)));
  ctx = (await contract.circuits.attach(ctx, asset, pad("col-a"), 1n, pad("owner-a"), pad("dest-a"), next, opened, pk, prev(ctx), nonce(ctx))).context;
  cell.current = cell.next;
  cell.next = pad("auth-next-2");
  const rotate = pureCircuits.keyOf(self, pad("owner-a"), cell.next);
  const bad = sign(intent(self, asset, pad("col-a"), 1n, pad("owner-a"), pad("minter-a"), prev(ctx), rotate, "detach", nonce(ctx)));
  await assert.rejects(
    () => contract.circuits.detach(ctx, asset, pad("col-a"), 1n, pad("owner-a"), pad("minter-a"), rotate, bad, pk, prev(ctx), nonce(ctx)),
    /attached/,
  );
  assert.equal(attachment(ctx, pad("col-a"), 1n), Buffer.from(pad("dest-a")).toString("hex"));
  const good = sign(intent(self, asset, pad("col-a"), 1n, pad("owner-a"), pad("dest-a"), prev(ctx), rotate, "detach", nonce(ctx)));
  ctx = (await contract.circuits.detach(ctx, asset, pad("col-a"), 1n, pad("owner-a"), pad("dest-a"), rotate, good, pk, prev(ctx), nonce(ctx))).context;
  assert.equal(attachment(ctx, pad("col-a"), 1n), Buffer.from(pad("")).toString("hex"));
  assert.equal(attachment(ctx, pad("col-b"), 1n), "");
});
