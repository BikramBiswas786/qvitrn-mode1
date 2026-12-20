import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { pad, start, view, witness } from "./lib/circuit-session.mjs";
import { pinPoint, registerArgs } from "./lib/ed25519-pin.mjs";
import * as runtime from "@midnight-ntwrk/compact-runtime";

if (!existsSync(new URL("../managed/fungible1/contract/index.js", import.meta.url))) {
  const compiled = spawnSync("compact", ["compile", "--skip-zk", "contracts/qvitrn-fungible-1.compact", "managed/fungible1"], { stdio: "inherit" });
  assert.equal(compiled.status, 0, "fungible-1 did not compile");
}

const { Contract, pureCircuits, ledger } = await import("../managed/fungible1/contract/index.js");
const MAX = (1n << 64n) - 1n;
const secret = pad("fungible-secret");
const witnesses = { minterSecret: witness(secret), holderSecret: witness(secret) };
const wrong = { minterSecret: witness(pad("wrong-secret")), holderSecret: witness(pad("wrong-secret")) };

async function registered() {
  const session = await start(Contract, witnesses, [pad("qvitrn-fungible-1"), 1n, pad("issuer-a"), pad("minter-a"), pinPoint(), pad("preprod")]);
  let ctx = (await session.contract.circuits.register(session.ctx, ...registerArgs(pureCircuits, session.self, pad("minter-a"), secret))).context;
  ctx = (await session.contract.circuits.register(ctx, ...registerArgs(pureCircuits, session.self, pad("user-a"), secret))).context;
  return { ...session, ctx };
}

test("asset ids are namespaced and balances do not share a key", () => {
  const alpha = pureCircuits.assetId(pad("alpha"));
  const beta = pureCircuits.assetId(pad("beta"));
  assert.notEqual(Buffer.from(alpha).toString("hex"), Buffer.from(beta).toString("hex"));
  const account = pad("minter-a");
  assert.notEqual(
    Buffer.from(pureCircuits.balanceKey(account, alpha)).toString("hex"),
    Buffer.from(pureCircuits.balanceKey(account, beta)).toString("hex"),
  );
});

test("constructor refuses a missing, unknown, or downgraded fungible profile", async () => {
  const contract = new Contract(witnesses);
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad(""), 1n, pad("issuer-a"), pad("minter-a"), pinPoint(), pad("preprod")),
    /profile/,
  );
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad("qvitrn-token-1"), 1n, pad("issuer-a"), pad("minter-a"), pinPoint(), pad("preprod")),
    /profile/,
  );
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad("qvitrn-fungible-1"), 0n, pad("issuer-a"), pad("minter-a"), pinPoint(), pad("preprod")),
    /version/,
  );
});

test("issue one, the maximum, then reject zero, overflow, wrong asset bleed, stale state, replay, and wrong authorization", async () => {
  const session = await registered();
  const { contract } = session;
  let ctx = session.ctx;
  const previous = () => view(ledger, ctx).stateOf.lookup(pad("minter-a"));
  const nonce = () => view(ledger, ctx).nonceOf.lookup(pad("minter-a"));
  const held = (name) => {
    const asset = pureCircuits.assetId(pad(name));
    const slot = pureCircuits.balanceKey(pad("minter-a"), asset);
    const book = view(ledger, ctx).balances;
    return book.member(slot) ? book.lookup(slot) : 0n;
  };

  await assert.rejects(() => contract.circuits.issue(ctx, pad("alpha"), 0n, 10n, previous(), nonce(), pad("preprod")), /amount/);
  ctx = (await contract.circuits.issue(ctx, pad("alpha"), 1n, 10n, previous(), nonce(), pad("preprod"))).context;
  assert.equal(held("alpha"), 1n);

  ctx = (await contract.circuits.issue(ctx, pad("beta"), MAX, MAX, previous(), nonce(), pad("preprod"))).context;
  assert.equal(held("beta"), MAX);
  assert.equal(held("alpha"), 1n, "beta issue must not change alpha");

  const staleCtx = ctx;
  await assert.rejects(() => contract.circuits.issue(staleCtx, pad("alpha"), 1n, 10n, pad("state-0"), nonce(), pad("preprod")), /stale/);
  await assert.rejects(() => contract.circuits.issue(ctx, pad("alpha"), 1n, 10n, previous(), 0n, pad("preprod")), /replay/);
  await assert.rejects(() => contract.circuits.issue(ctx, pad("beta"), 1n, MAX, previous(), nonce(), pad("preprod")), /overflow|supply|greater than/);
  await assert.rejects(() => contract.circuits.issue(ctx, pad("alpha"), 1n, 9n, previous(), nonce(), pad("preprod")), /cap/);

  const bad = new Contract(wrong);
  await assert.rejects(() => bad.circuits.issue(ctx, pad("alpha"), 1n, 10n, previous(), nonce(), pad("preprod")), /auth/);
  assert.equal(held("alpha"), 1n);
  assert.equal(view(ledger, ctx).issued.lookup(pureCircuits.assetId(pad("alpha"))), 1n);
});

test("transfer and burn reject underflow and do not move the other asset", async () => {
  const session = await registered();
  const { contract } = session;
  let ctx = (await contract.circuits.issue(session.ctx, pad("alpha"), 5n, 10n, pad("state-0"), 0n, pad("preprod"))).context;
  const previous = () => view(ledger, ctx).stateOf.lookup(pad("minter-a"));
  const nonce = () => view(ledger, ctx).nonceOf.lookup(pad("minter-a"));
  const slot = (account, name) => pureCircuits.balanceKey(pad(account), pureCircuits.assetId(pad(name)));
  const balance = (account, name) => {
    const book = view(ledger, ctx).balances;
    const key = slot(account, name);
    return book.member(key) ? book.lookup(key) : 0n;
  };

  await assert.rejects(
    () => contract.circuits.transfer(ctx, pad("minter-a"), pad("user-a"), pad("alpha"), 6n, previous(), nonce()),
    /underflow/,
  );
  assert.equal(balance("minter-a", "alpha"), 5n);
  ctx = (await contract.circuits.transfer(ctx, pad("minter-a"), pad("user-a"), pad("alpha"), 2n, previous(), nonce())).context;
  assert.equal(balance("minter-a", "alpha"), 3n);
  assert.equal(balance("user-a", "alpha"), 2n);

  ctx = (await contract.circuits.issue(ctx, pad("beta"), 4n, 10n, previous(), nonce(), pad("preprod"))).context;
  const betaBefore = balance("minter-a", "beta");
  ctx = (await contract.circuits.burn(ctx, pad("minter-a"), pad("alpha"), 1n, previous(), nonce())).context;
  assert.equal(balance("minter-a", "alpha"), 2n);
  assert.equal(balance("minter-a", "beta"), betaBefore);
  assert.equal(view(ledger, ctx).burned.lookup(pureCircuits.assetId(pad("alpha"))), 1n);
  await assert.rejects(() => contract.circuits.burn(ctx, pad("minter-a"), pad("alpha"), 3n, previous(), nonce()), /underflow/);
});

test("checked addition and subtraction match the uint64 bounds", () => {
  assert.equal(pureCircuits.checkedAdd(0n, 0n), 0n);
  assert.equal(pureCircuits.checkedAdd(MAX - 1n, 1n), MAX);
  assert.equal(pureCircuits.checkedSub(1n, 1n), 0n);
  assert.throws(() => pureCircuits.checkedAdd(MAX, 1n), /overflow|greater than/);
  assert.throws(() => pureCircuits.checkedSub(0n, 1n), /underflow|greater than/);
});
