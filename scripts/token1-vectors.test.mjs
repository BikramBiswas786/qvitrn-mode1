import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { ed25519 } from "@noble/curves/ed25519.js";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { start, view, witness } from "./lib/circuit-session.mjs";

if (!existsSync(new URL("../managed/token1/contract/index.js", import.meta.url))) {
  const compiled = spawnSync("compact", ["compile", "--skip-zk", "contracts/qvitrn-token-1.compact", "managed/token1"], { stdio: "inherit" });
  assert.equal(compiled.status, 0, "token-1 profile did not compile");
}

const { Contract, pureCircuits, ledger } = await import("../managed/token1/contract/index.js");
const pad = (text) => {
  const out = new Uint8Array(32);
  out.set(new TextEncoder().encode(text));
  return out;
};
const point = ed25519.Point.fromHex(ed25519.getPublicKey(new Uint8Array(32).fill(7)));
const minterKey = { x: point.x, y: point.y };
const contract = new Contract({
  pqSecret: () => pad("secret"),
  nextSecret: () => pad("next"),
});

test("profileOf is qvitrn-token-1 and assets are namespaced", () => {
  assert.equal(Buffer.from(pureCircuits.profileOf()).toString().replace(/\0+$/, ""), "qvitrn-token-1");
  const fungible = pureCircuits.assetId(pad("qvitrn-token-1"), pad("fungible"));
  const otherProfile = pureCircuits.assetId(pad("qvitrn-token-0"), pad("fungible"));
  const otherName = pureCircuits.assetId(pad("qvitrn-token-1"), pad("nft"));
  assert.notEqual(Buffer.from(fungible).toString("hex"), Buffer.from(otherProfile).toString("hex"));
  assert.notEqual(Buffer.from(fungible).toString("hex"), Buffer.from(otherName).toString("hex"));
});

test("keyOf binds contract, account, and secret", () => {
  const contractId = pad("contract");
  const account = pad("account-a");
  const secret = pad("secret");
  const key = pureCircuits.keyOf(contractId, account, secret);
  assert.notEqual(Buffer.from(key).toString("hex"), Buffer.from(pureCircuits.keyOf(pad("other"), account, secret)).toString("hex"));
  assert.notEqual(Buffer.from(key).toString("hex"), Buffer.from(pureCircuits.keyOf(contractId, pad("account-b"), secret)).toString("hex"));
  assert.notEqual(Buffer.from(key).toString("hex"), Buffer.from(pureCircuits.keyOf(contractId, account, pad("other"))).toString("hex"));
});

test("constructor accepts only profile qvitrn-token-1 version 1", async () => {
  const accepted = await contract.initialState(runtime.createConstructorContext({}), pad("qvitrn-token-1"), 1n, pad("issuer-a"), minterKey, pad("minter-a"));
  assert.ok(accepted);
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad(""), 1n, pad("issuer-a"), minterKey, pad("minter-a")),
    /profile/,
  );
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad("qvitrn-token-0"), 1n, pad("issuer-a"), minterKey, pad("minter-a")),
    /profile/,
  );
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad("qvitrn-token-1"), 0n, pad("issuer-a"), minterKey, pad("minter-a")),
    /version/,
  );
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad("qvitrn-token-1"), 1n, pad(""), minterKey, pad("minter-a")),
    /issuer/,
  );
});

test("two assets do not share a balance key", () => {
  const account = pad("minter-a");
  const alpha = pureCircuits.assetId(pad("qvitrn-token-1"), pad("alpha"));
  const beta = pureCircuits.assetId(pad("qvitrn-token-1"), pad("beta"));
  assert.notEqual(
    Buffer.from(pureCircuits.balanceKey(account, alpha)).toString("hex"),
    Buffer.from(pureCircuits.balanceKey(account, beta)).toString("hex"),
  );
  const otherAccount = pad("user-a");
  assert.notEqual(
    Buffer.from(pureCircuits.balanceKey(account, alpha)).toString("hex"),
    Buffer.from(pureCircuits.balanceKey(otherAccount, alpha)).toString("hex"),
  );
});

test("issue isolates assets and a refusal leaves the balances unchanged", async () => {
  const secret = pad("secret");
  const witnesses = { pqSecret: witness(secret), nextSecret: witness(pad("next")) };
  const session = await start(Contract, witnesses, [pad("qvitrn-token-1"), 1n, pad("issuer-a"), minterKey, pad("minter-a")]);
  const minter = pad("minter-a");
  const user = pad("user-a");
  let ctx = (await session.contract.circuits.register(session.ctx, minter, pureCircuits.keyOf(session.self, minter, secret))).context;
  ctx = (await session.contract.circuits.register(ctx, user, pureCircuits.keyOf(session.self, user, secret))).context;
  const base = [pad("issuer-a"), pad("preview"), session.self, pad("ed25519"), pad("fungible"), 1n];
  const call = (name, amount, cap, previous, nonce, replace = {}) => {
    const fields = {
      issuer: base[0],
      chain: base[1],
      contract: base[2],
      verifier: base[3],
      family: base[4],
      version: base[5],
      ...replace,
    };
    return session.contract.circuits.issue(
      ctx,
      pad(name),
      amount,
      cap,
      fields.issuer,
      fields.chain,
      fields.contract,
      fields.verifier,
      fields.family,
      fields.version,
      previous,
      nonce,
    );
  };
  const previous = () => view(ledger, ctx).cursor.lookup(minter);
  const nonce = () => view(ledger, ctx).nonceOf.lookup(minter);
  const held = (account, name) => {
    const asset = pureCircuits.assetId(pad("qvitrn-token-1"), pad(name));
    const slot = pureCircuits.balanceKey(account, asset);
    const book = view(ledger, ctx).balances;
    return book.member(slot) ? book.lookup(slot) : 0n;
  };
  await assert.rejects(() => call("alpha", 1n, 10n, pad("state-0"), 0n, { chain: pad("preprod") }), /chain/);
  await assert.rejects(() => call("alpha", 1n, 10n, pad("state-0"), 0n, { family: pad("nft") }), /family/);
  await assert.rejects(() => call("alpha", 1n, 10n, pad("state-0"), 0n, { issuer: pad("issuer-b") }), /issuer/);
  await assert.rejects(() => call("alpha", 1n, 10n, pad("state-0"), 0n, { version: 0n }), /version/);
  await assert.rejects(() => call("alpha", 1n, 10n, pad("state-0"), 0n, { contract: pad("other-contract") }), /contract/);
  await assert.rejects(() => call("alpha", 1n, 10n, pad("state-0"), 0n, { verifier: pad("ml-dsa-65") }), /verifier/);
  assert.equal(held(minter, "alpha"), 0n);
  ctx = (await call("alpha", 4n, 10n, pad("state-0"), 0n)).context;
  assert.equal(held(minter, "alpha"), 4n);
  ctx = (await call("beta", 7n, 10n, previous(), nonce())).context;
  assert.equal(held(minter, "alpha"), 4n);
  assert.equal(held(minter, "beta"), 7n);
  await assert.rejects(() => call("alpha", 1n, 10n, pad("state-0"), nonce()), /stale/);
  await assert.rejects(() => call("alpha", 1n, 10n, previous(), 0n), /replay/);
  assert.equal(held(minter, "alpha"), 4n);
  assert.equal(held(minter, "beta"), 7n);
  ctx = (await session.contract.circuits.transfer(
    ctx, minter, user, pad("alpha"), 1n,
    pad("issuer-a"), pad("preview"), session.self, pad("ed25519"), pad("fungible"), 1n,
    previous(), nonce(),
  )).context;
  assert.equal(held(minter, "alpha"), 3n);
  assert.equal(held(user, "alpha"), 1n);
  assert.equal(held(minter, "beta"), 7n);
  await assert.rejects(
    () =>
      session.contract.circuits.transfer(
        ctx, user, minter, pad("beta"), 1n,
        pad("issuer-a"), pad("preview"), session.self, pad("ed25519"), pad("fungible"), 1n,
        view(ledger, ctx).cursor.lookup(user), view(ledger, ctx).nonceOf.lookup(user),
      ),
    /underflow/,
  );
  assert.equal(held(minter, "beta"), 7n);
  ctx = (
    await session.contract.circuits.burn(
      ctx, minter, pad("alpha"), 1n,
      pad("issuer-a"), pad("preview"), session.self, pad("ed25519"), pad("fungible"), 1n,
      previous(), nonce(),
    )
  ).context;
  assert.equal(held(minter, "alpha"), 2n);
  assert.equal(held(user, "alpha"), 1n);
  assert.equal(held(minter, "beta"), 7n);
  assert.equal(view(ledger, ctx).burned.lookup(pureCircuits.assetId(pad("qvitrn-token-1"), pad("alpha"))), 1n);
  await assert.rejects(() => call("alpha", 9n, 10n, previous(), nonce()), /supply/);
  await assert.rejects(() => call("alpha", 1n, 9n, previous(), nonce()), /cap/);
  await assert.rejects(() => session.contract.circuits.authorizeMigration(ctx, 1n, pad("qvitrn-token-1")), /downgrade/);
  await assert.rejects(() => session.contract.circuits.authorizeMigration(ctx, 2n, pad("qvitrn-token-0")), /profile/);
  assert.equal(view(ledger, ctx).migrationAuthorized, false);
  ctx = (await session.contract.circuits.authorizeMigration(ctx, 2n, pad("qvitrn-token-1"))).context;
  assert.equal(view(ledger, ctx).migrationAuthorized, true);
  assert.equal(held(minter, "alpha"), 2n);
  assert.equal(held(minter, "beta"), 7n);
  assert.equal(held(user, "alpha"), 1n);
});
