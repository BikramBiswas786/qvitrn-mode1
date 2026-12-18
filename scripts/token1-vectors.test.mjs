import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { ed25519 } from "@noble/curves/ed25519.js";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { start, view, witness } from "./lib/circuit-session.mjs";
import { registerArgs, pinPoint, signPin } from "./lib/ed25519-pin.mjs";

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

test("constructor accepts only profile qvitrn-token-1 version 1 and a non-empty network word", async () => {
  const accepted = await contract.initialState(runtime.createConstructorContext({}), pad("qvitrn-token-1"), 1n, pad("issuer-a"), minterKey, pad("minter-a"), pad("preprod"));
  assert.ok(accepted);
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad(""), 1n, pad("issuer-a"), minterKey, pad("minter-a"), pad("preprod")),
    /profile/,
  );
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad("qvitrn-token-0"), 1n, pad("issuer-a"), minterKey, pad("minter-a"), pad("preprod")),
    /profile/,
  );
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad("qvitrn-token-1"), 0n, pad("issuer-a"), minterKey, pad("minter-a"), pad("preprod")),
    /version/,
  );
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad("qvitrn-token-1"), 1n, pad(""), minterKey, pad("minter-a"), pad("preprod")),
    /issuer/,
  );
  await assert.rejects(
    () => contract.initialState(runtime.createConstructorContext({}), pad("qvitrn-token-1"), 1n, pad("issuer-a"), minterKey, pad("minter-a"), pad("")),
    /network/,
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
  const session = await start(Contract, witnesses, [pad("qvitrn-token-1"), 1n, pad("issuer-a"), minterKey, pad("minter-a"), pad("preprod")]);
  const minter = pad("minter-a");
  const user = pad("user-a");
  let ctx = (await session.contract.circuits.register(session.ctx, ...registerArgs(pureCircuits, session.self, minter, secret))).context;
  ctx = (await session.contract.circuits.register(ctx, ...registerArgs(pureCircuits, session.self, user, secret))).context;
  const base = [pad("issuer-a"), pad("preprod"), session.self, pad("ed25519"), pad("fungible"), 1n];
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
  await assert.rejects(() => call("alpha", 1n, 10n, pad("state-0"), 0n, { chain: pad("preview") }), /chain/);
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
    pad("issuer-a"), pad("preprod"), session.self, pad("ed25519"), pad("fungible"), 1n,
    previous(), nonce(),
  )).context;
  assert.equal(held(minter, "alpha"), 3n);
  assert.equal(held(user, "alpha"), 1n);
  assert.equal(held(minter, "beta"), 7n);
  await assert.rejects(
    () =>
      session.contract.circuits.transfer(
        ctx, user, minter, pad("beta"), 1n,
        pad("issuer-a"), pad("preprod"), session.self, pad("ed25519"), pad("fungible"), 1n,
        view(ledger, ctx).cursor.lookup(user), view(ledger, ctx).nonceOf.lookup(user),
      ),
    /underflow/,
  );
  assert.equal(held(minter, "beta"), 7n);
  ctx = (
    await session.contract.circuits.burn(
      ctx, minter, pad("alpha"), 1n,
      pad("issuer-a"), pad("preprod"), session.self, pad("ed25519"), pad("fungible"), 1n,
      previous(), nonce(),
    )
  ).context;
  assert.equal(held(minter, "alpha"), 2n);
  assert.equal(held(user, "alpha"), 1n);
  assert.equal(held(minter, "beta"), 7n);
  assert.equal(view(ledger, ctx).burned.lookup(pureCircuits.assetId(pad("qvitrn-token-1"), pad("alpha"))), 1n);
  await assert.rejects(() => call("alpha", 9n, 10n, previous(), nonce()), /supply/);
  await assert.rejects(() => call("alpha", 1n, 9n, previous(), nonce()), /cap/);
  await assert.rejects(() => session.contract.circuits.authorizeMigration(ctx, 1n, pad("qvitrn-token-1"), signPin(pureCircuits.migrationMessage(pad("qvitrn-token-1"), 1n)), minterKey), /downgrade/);
  await assert.rejects(() => session.contract.circuits.authorizeMigration(ctx, 2n, pad("qvitrn-token-0"), signPin(pureCircuits.migrationMessage(pad("qvitrn-token-0"), 2n)), minterKey), /profile/);
  assert.equal(view(ledger, ctx).migrationAuthorized, false);
  ctx = (await session.contract.circuits.authorizeMigration(ctx, 2n, pad("qvitrn-token-1"), signPin(pureCircuits.migrationMessage(pad("qvitrn-token-1"), 2n)), minterKey)).context;
  assert.equal(view(ledger, ctx).migrationAuthorized, true);
  assert.equal(held(minter, "alpha"), 2n);
  assert.equal(held(minter, "beta"), 7n);
  assert.equal(held(user, "alpha"), 1n);
});

test("checked arithmetic refuses overflow and underflow", () => {
  assert.throws(() => pureCircuits.checkedAdd((1n << 64n) - 1n, 1n), /overflow|greater than/);
  assert.throws(() => pureCircuits.checkedSub(0n, 1n), /underflow/);
});

test("the Step 4 manifest stays a local record", async () => {
  const { readFileSync } = await import("node:fs");
  const manifest = JSON.parse(readFileSync(new URL("../docs/step4-token1-manifest.json", import.meta.url), "utf8"));
  assert.equal(manifest.profile, "qvitrn-token-1");
  assert.equal(manifest.version, 1);
  assert.equal(manifest.network, "local");
  assert.equal(manifest.deployment, "none");
  assert.equal(manifest.transactions_sent, "none");
  assert.equal(manifest.lattice_verification, "none");
  assert.equal(manifest.preview_evidence, false);
  assert.equal(manifest.base_commit.startsWith("24b42b4"), true);
  assert.equal(manifest.result_commit.startsWith("da7db51"), true);
});

test("rejected token-1 operations leave balances, supply, cursor, and nonce unchanged", async () => {
  const secret = pad("secret");
  const witnesses = { pqSecret: witness(secret), nextSecret: witness(pad("next")) };
  const session = await start(Contract, witnesses, [pad("qvitrn-token-1"), 1n, pad("issuer-a"), minterKey, pad("minter-a"), pad("preprod")]);
  const minter = pad("minter-a");
  const user = pad("user-a");
  const stranger = pad("user-b");
  let ctx = (await session.contract.circuits.register(session.ctx, ...registerArgs(pureCircuits, session.self, minter, secret))).context;
  ctx = (await session.contract.circuits.register(ctx, ...registerArgs(pureCircuits, session.self, user, secret))).context;
  const alpha = pureCircuits.assetId(pad("qvitrn-token-1"), pad("alpha"));
  const fields = () => [
    pad("issuer-a"), pad("preprod"), session.self, pad("ed25519"), pad("fungible"), 1n,
    view(ledger, ctx).cursor.lookup(minter), view(ledger, ctx).nonceOf.lookup(minter),
  ];
  const held = (account, name) => {
    const asset = pureCircuits.assetId(pad("qvitrn-token-1"), pad(name));
    const slot = pureCircuits.balanceKey(account, asset);
    const book = view(ledger, ctx).balances;
    return book.member(slot) ? book.lookup(slot) : 0n;
  };
  const snap = () => {
    const book = view(ledger, ctx);
    return {
      alpha: held(minter, "alpha"),
      beta: held(minter, "beta"),
      userAlpha: held(user, "alpha"),
      issued: book.issued.member(alpha) ? book.issued.lookup(alpha) : 0n,
      burned: book.burned.member(alpha) ? book.burned.lookup(alpha) : 0n,
      cap: book.maxSupply.member(alpha) ? book.maxSupply.lookup(alpha) : 0n,
      minterNonce: book.nonceOf.lookup(minter),
      userNonce: book.nonceOf.lookup(user),
      minterCursor: Buffer.from(book.cursor.lookup(minter)).toString("hex"),
      userCursor: Buffer.from(book.cursor.lookup(user)).toString("hex"),
      migration: book.migrationAuthorized,
    };
  };
  const unchanged = async (run, pattern) => {
    const before = snap();
    await assert.rejects(run, pattern);
    assert.deepEqual(snap(), before);
  };
  await unchanged(
    () => session.contract.circuits.register(ctx, ...registerArgs(pureCircuits, session.self, minter, secret)),
    /registered/,
  );
  await unchanged(() => session.contract.circuits.issue(ctx, pad(""), 1n, 10n, ...fields()), /asset/);
  await unchanged(() => session.contract.circuits.issue(ctx, pad("alpha"), 0n, 10n, ...fields()), /amount/);
  await unchanged(() => session.contract.circuits.issue(ctx, pad("alpha"), 1n, 0n, ...fields()), /cap/);
  ctx = (await session.contract.circuits.issue(ctx, pad("alpha"), 4n, 10n, ...fields())).context;
  ctx = (await session.contract.circuits.issue(ctx, pad("beta"), 7n, 8n, ...fields())).context;
  const auth = (cursor, nonce) => [pad("issuer-a"), pad("preprod"), session.self, pad("ed25519"), pad("fungible"), 1n, cursor, nonce];
  const minterCursor = () => view(ledger, ctx).cursor.lookup(minter);
  const minterNonce = () => view(ledger, ctx).nonceOf.lookup(minter);
  const userCursor = () => view(ledger, ctx).cursor.lookup(user);
  const userNonce = () => view(ledger, ctx).nonceOf.lookup(user);
  await unchanged(
    () => session.contract.circuits.transfer(ctx, minter, minter, pad("alpha"), 1n, ...auth(minterCursor(), minterNonce())),
    /same account/,
  );
  await unchanged(
    () => session.contract.circuits.transfer(ctx, minter, stranger, pad("alpha"), 1n, ...auth(minterCursor(), minterNonce())),
    /recipient/,
  );
  await unchanged(
    () => session.contract.circuits.transfer(ctx, stranger, user, pad("alpha"), 1n, ...auth(minterCursor(), minterNonce())),
    /not registered/,
  );
  await unchanged(
    () => session.contract.circuits.transfer(ctx, minter, user, pad("alpha"), 0n, ...auth(minterCursor(), minterNonce())),
    /amount/,
  );
  await unchanged(
    () => session.contract.circuits.transfer(ctx, user, minter, pad("beta"), 1n, ...auth(userCursor(), userNonce())),
    /underflow/,
  );
  await unchanged(
    () => session.contract.circuits.transfer(
      ctx, minter, user, pad("alpha"), 1n,
      pad("issuer-b"), pad("preprod"), session.self, pad("ed25519"), pad("fungible"), 1n, minterCursor(), minterNonce(),
    ),
    /issuer/,
  );
  await unchanged(
    () => session.contract.circuits.burn(
      ctx, minter, pad("alpha"), 1n,
      pad("issuer-a"), pad("preview"), session.self, pad("ed25519"), pad("fungible"), 1n, minterCursor(), minterNonce(),
    ),
    /chain/,
  );
  await unchanged(
    () => session.contract.circuits.burn(
      ctx, minter, pad("alpha"), 1n,
      pad("issuer-a"), pad("preprod"), session.self, pad("ml-dsa-65"), pad("fungible"), 1n, minterCursor(), minterNonce(),
    ),
    /verifier/,
  );
  await unchanged(
    () => session.contract.circuits.transfer(
      ctx, minter, user, pad("alpha"), 1n,
      pad("issuer-a"), pad("preprod"), session.self, pad("ed25519"), pad("nft"), 1n, minterCursor(), minterNonce(),
    ),
    /family/,
  );
  await unchanged(
    () => session.contract.circuits.transfer(
      ctx, minter, user, pad("alpha"), 1n,
      pad("issuer-a"), pad("preprod"), session.self, pad("ed25519"), pad("fungible"), 0n, minterCursor(), minterNonce(),
    ),
    /version/,
  );
  await unchanged(
    () => session.contract.circuits.transfer(
      ctx, minter, user, pad("alpha"), 1n,
      pad("issuer-a"), pad("preprod"), pad("other-contract"), pad("ed25519"), pad("fungible"), 1n, minterCursor(), minterNonce(),
    ),
    /contract/,
  );
  await unchanged(
    () => session.contract.circuits.transfer(
      ctx, minter, user, pad("alpha"), 1n,
      ...auth(pad("state-0"), minterNonce()),
    ),
    /stale/,
  );
  await unchanged(
    () => session.contract.circuits.transfer(
      ctx, minter, user, pad("alpha"), 1n,
      ...auth(minterCursor(), 0n),
    ),
    /replay/,
  );
  await unchanged(
    () => session.contract.circuits.burn(ctx, minter, pad("missing"), 1n, ...auth(minterCursor(), minterNonce())),
    /underflow/,
  );
  const wrong = new Contract({ pqSecret: witness(pad("other-secret")), nextSecret: witness(pad("next")) });
  await unchanged(
    () => wrong.circuits.transfer(ctx, minter, user, pad("alpha"), 1n, ...auth(minterCursor(), minterNonce())),
    /auth/,
  );
  ctx = (await session.contract.circuits.burn(ctx, minter, pad("alpha"), 1n, ...auth(minterCursor(), minterNonce()))).context;
  assert.equal(view(ledger, ctx).issued.lookup(alpha), 4n);
  assert.equal(view(ledger, ctx).burned.lookup(alpha), 1n);
  assert.equal(view(ledger, ctx).maxSupply.lookup(alpha), 10n);
  assert.equal(held(minter, "alpha"), 3n);
  assert.equal(held(minter, "beta"), 7n);
  await unchanged(() => session.contract.circuits.issue(ctx, pad("alpha"), 7n, 10n, ...fields()), /supply/);
  const beforeMigration = snap();
  ctx = (await session.contract.circuits.authorizeMigration(ctx, 2n, pad("qvitrn-token-1"), signPin(pureCircuits.migrationMessage(pad("qvitrn-token-1"), 2n)), minterKey)).context;
  ctx = (await session.contract.circuits.authorizeMigration(ctx, 3n, pad("qvitrn-token-1"), signPin(pureCircuits.migrationMessage(pad("qvitrn-token-1"), 3n)), minterKey)).context;
  const afterMigration = snap();
  assert.equal(afterMigration.migration, true);
  assert.equal(afterMigration.alpha, beforeMigration.alpha);
  assert.equal(afterMigration.beta, beforeMigration.beta);
  assert.equal(afterMigration.issued, beforeMigration.issued);
  assert.equal(afterMigration.burned, beforeMigration.burned);
  assert.equal(afterMigration.minterNonce, beforeMigration.minterNonce);
  assert.equal(afterMigration.minterCursor, beforeMigration.minterCursor);
});

test("a stranger key cannot register the minter account or set the migration flag", async () => {
  const secret = pad("secret");
  const witnesses = { pqSecret: witness(secret), nextSecret: witness(pad("next")) };
  const session = await start(Contract, witnesses, [pad("qvitrn-token-1"), 1n, pad("issuer-a"), minterKey, pad("minter-a"), pad("preprod")]);
  const minter = pad("minter-a");
  const strangerSeed = new Uint8Array(32).fill(9);
  const stranger = pinPoint(strangerSeed);
  const key = pureCircuits.keyOf(session.self, minter, secret);
  const message = pureCircuits.registerMessage(session.self, minter, key);
  await assert.rejects(
    () => session.contract.circuits.register(session.ctx, minter, key, signPin(message, strangerSeed), stranger),
    /minter key/,
  );
  const registered = await session.contract.circuits.register(session.ctx, ...registerArgs(pureCircuits, session.self, minter, secret));
  await assert.rejects(
    () => session.contract.circuits.authorizeMigration(
      registered.context, 2n, pad("qvitrn-token-1"),
      signPin(pureCircuits.migrationMessage(pad("qvitrn-token-1"), 2n), new Uint8Array(32).fill(9)),
      stranger,
    ),
    /minter key/,
  );
});

