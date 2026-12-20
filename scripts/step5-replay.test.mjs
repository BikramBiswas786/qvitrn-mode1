import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { ed25519 } from "@noble/curves/ed25519.js";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { pad, start, view, witness } from "./lib/circuit-session.mjs";
import { receiptOf } from "./lib/receipt.mjs";
import { pinPoint, registerArgs } from "./lib/ed25519-pin.mjs";

function compiled(source, out) {
  if (!existsSync(new URL(`../${out}/contract/index.js`, import.meta.url))) {
    const result = spawnSync("compact", ["compile", "--skip-zk", source, out], { stdio: "inherit" });
    assert.equal(result.status, 0, source);
  }
}

compiled("contracts/qvitrn-token-1.compact", "managed/token1");
compiled("contracts/qvitrn-nft-1.compact", "managed/nft1");
compiled("contracts/qvitrn-sft-et-1.compact", "managed/sftet1");

const token = await import("../managed/token1/contract/index.js");
const nft = await import("../managed/nft1/contract/index.js");
const sft = await import("../managed/sftet1/contract/index.js");
const hex = (bytes) => Buffer.from(bytes).toString("hex");
const point = ed25519.Point.fromHex(ed25519.getPublicKey(new Uint8Array(32).fill(7)));
const minterKey = { x: point.x, y: point.y };

function tokenBook(ctx) {
  return view(token.ledger, ctx);
}

function held(ctx, account, name) {
  const asset = token.pureCircuits.assetId(pad("qvitrn-token-1"), pad(name));
  const slot = token.pureCircuits.balanceKey(account, asset);
  const book = tokenBook(ctx).balances;
  return book.member(slot) ? book.lookup(slot) : 0n;
}

function tokenSnap(ctx, account) {
  const book = tokenBook(ctx);
  const asset = token.pureCircuits.assetId(pad("qvitrn-token-1"), pad("alpha"));
  return {
    nonce: book.nonceOf.lookup(account),
    cursor: hex(book.cursor.lookup(account)),
    alpha: held(ctx, account, "alpha"),
    issued: book.issued.member(asset) ? book.issued.lookup(asset) : 0n,
    burned: book.burned.member(asset) ? book.burned.lookup(asset) : 0n,
    migration: book.migrationAuthorized,
  };
}

function nftSnap(ctx, account) {
  const book = view(nft.ledger, ctx);
  const key = nft.pureCircuits.tokenKey(pad("col-a"), 1n);
  return {
    nonce: book.nonceOf.lookup(account),
    state: hex(book.stateOf.lookup(account)),
    collection: book.collectionMax.member(pad("col-a")),
    owner: book.owners.member(key) ? hex(book.owners.lookup(key)) : "",
  };
}

function sftSnap(ctx, account) {
  const book = view(sft.ledger, ctx);
  const slot = sft.pureCircuits.lotKey(account, pad("col-a"), 1n);
  const record = sft.pureCircuits.recordKey(pad("deed"), pad("rec-1"));
  return {
    nonce: book.nonceOf.lookup(account),
    state: hex(book.stateOf.lookup(account)),
    lot: book.lots.member(slot) ? book.lots.lookup(slot) : 0n,
    type: book.types.member(pad("deed")),
    record: book.records.member(record) ? hex(book.records.lookup(record)) : "",
    lifecycle: book.lifecycle.member(record) ? book.lifecycle.lookup(record) : 0n,
  };
}

test("a copied authorization does not replay across profiles or families", async () => {
  const secret = pad("secret");
  const minter = pad("minter-a");
  const tokenSession = await start(
    token.Contract,
    { pqSecret: witness(secret), nextSecret: witness(pad("next")) },
    [pad("qvitrn-token-1"), 1n, pad("issuer-a"), minterKey, minter, pad("preprod")],
  );
  let tokenCtx = (
    await tokenSession.contract.circuits.register(tokenSession.ctx, ...registerArgs(token.pureCircuits, tokenSession.self, minter, secret))
  ).context;
  const nftSession = await start(nft.Contract, { minterSecret: witness(secret) }, [minter, pinPoint(), pad("preprod")]);
  let nftCtx = (
    await nftSession.contract.circuits.register(nftSession.ctx, ...registerArgs(nft.pureCircuits, nftSession.self, minter, secret))
  ).context;
  const registrar = pad("registrar");
  const sftSession = await start(sft.Contract, { holderSecret: witness(secret) }, [registrar, pinPoint(), pad("preprod")]);
  let sftCtx = (
    await sftSession.contract.circuits.register(sftSession.ctx, ...registerArgs(sft.pureCircuits, sftSession.self, registrar, secret))
  ).context;

  assert.notEqual(hex(token.pureCircuits.profileOf()), hex(nft.pureCircuits.profileOf()));
  assert.notEqual(hex(token.pureCircuits.profileOf()), hex(sft.pureCircuits.profileOf()));
  assert.notEqual(hex(nft.pureCircuits.profileOf()), hex(sft.pureCircuits.profileOf()));
  const bare = new token.Contract({ pqSecret: witness(secret), nextSecret: witness(pad("next")) });
  await assert.rejects(
    () => bare.initialState(runtime.createConstructorContext({}), pad("qvitrn-nft-1"), 1n, pad("issuer-a"), minterKey, minter, pad("preprod")),
    /profile/,
  );
  await assert.rejects(
    () => bare.initialState(runtime.createConstructorContext({}), pad("qvitrn-sft-et-1"), 1n, pad("issuer-a"), minterKey, minter, pad("preprod")),
    /profile/,
  );

  const previous = pad("state-0");
  const nonceWord = token.pureCircuits.wordOf(0n);
  const versionWord = token.pureCircuits.wordOf(1n);
  const shared = (profile, family, contractId) => [
    pad(profile), versionWord, pad("preprod"), contractId, pad("issuer-a"), pad(family),
    pad("alpha"), pad(""), pad(""), token.pureCircuits.wordOf(0n), minter, previous, nonceWord, pad("ed25519"),
  ];
  const fungibleReceipt = token.pureCircuits.receiptOf(...shared("qvitrn-token-1", "fungible", tokenSession.self));
  const nftReceipt = nft.pureCircuits.receiptOf(...shared("qvitrn-nft-1", "nft", nftSession.self));
  const sftReceipt = sft.pureCircuits.receiptOf(...shared("qvitrn-sft-et-1", "sft", sftSession.self));
  assert.equal(hex(fungibleReceipt), hex(receiptOf(shared("qvitrn-token-1", "fungible", tokenSession.self))));
  assert.notEqual(hex(fungibleReceipt), hex(nftReceipt));
  assert.notEqual(hex(fungibleReceipt), hex(sftReceipt));
  assert.notEqual(hex(nftReceipt), hex(sftReceipt));

  const tokenCursor = () => tokenBook(tokenCtx).cursor.lookup(minter);
  const tokenNonce = () => tokenBook(tokenCtx).nonceOf.lookup(minter);
  const beforeToken = tokenSnap(tokenCtx, minter);
  await assert.rejects(
    () => tokenSession.contract.circuits.issue(
      tokenCtx, pad("alpha"), 1n, 10n, pad("issuer-a"), pad("preprod"), tokenSession.self, pad("ed25519"), pad("nft"), 1n, tokenCursor(), tokenNonce(),
    ),
    /family/,
  );
  assert.deepEqual(tokenSnap(tokenCtx, minter), beforeToken);
  await assert.rejects(
    () => tokenSession.contract.circuits.issue(
      tokenCtx, pad("alpha"), 1n, 10n, pad("issuer-a"), pad("preprod"), nftSession.self, pad("ed25519"), pad("fungible"), 1n, tokenCursor(), tokenNonce(),
    ),
    /contract/,
  );
  assert.deepEqual(tokenSnap(tokenCtx, minter), beforeToken);
  await assert.rejects(
    () => tokenSession.contract.circuits.issue(
      tokenCtx, pad("alpha"), 1n, 10n, minter, pad("preprod"), tokenSession.self, pad("ed25519"), pad("fungible"), 1n, tokenCursor(), tokenNonce(),
    ),
    /issuer/,
  );
  assert.deepEqual(tokenSnap(tokenCtx, minter), beforeToken);

  tokenCtx = (
    await tokenSession.contract.circuits.issue(
      tokenCtx, pad("alpha"), 1n, 10n, pad("issuer-a"), pad("preprod"), tokenSession.self, pad("ed25519"), pad("fungible"), 1n, tokenCursor(), tokenNonce(),
    )
  ).context;
  const issued = tokenSnap(tokenCtx, minter);
  assert.equal(issued.alpha, 1n);
  assert.equal(issued.nonce, 1n);
  await assert.rejects(
    () => tokenSession.contract.circuits.issue(
      tokenCtx, pad("alpha"), 1n, 10n, pad("issuer-a"), pad("preprod"), tokenSession.self, pad("ed25519"), pad("fungible"), 1n, previous, 0n,
    ),
    /replay|stale/,
  );
  assert.deepEqual(tokenSnap(tokenCtx, minter), issued);

  const beforeNft = nftSnap(nftCtx, minter);
  assert.equal(beforeNft.nonce, 0n);
  const nftCursor = () => view(nft.ledger, nftCtx).stateOf.lookup(minter);
  const nftNonce = () => view(nft.ledger, nftCtx).nonceOf.lookup(minter);
  await assert.rejects(
    () => nftSession.contract.circuits.createCollection(
      nftCtx, pad("col-a"), 2n, previous, 0n, pad("qvitrn"), pad("issuer-a"), pad("preprod"), tokenSession.self, pad("ed25519"), pad("fungible"), 1n,
    ),
    /contract/,
  );
  assert.deepEqual(nftSnap(nftCtx, minter), beforeNft);
  await assert.rejects(
    () => nftSession.contract.circuits.createCollection(
      nftCtx, pad("col-a"), 2n, previous, 0n, pad("qvitrn"), minter, pad("preprod"), nftSession.self, pad("ed25519"), pad("fungible"), 1n,
    ),
    /family/,
  );
  assert.deepEqual(nftSnap(nftCtx, minter), beforeNft);
  await assert.rejects(
    () => nftSession.contract.circuits.createCollection(
      nftCtx, pad("col-a"), 2n, previous, 0n, pad("qvitrn"), pad("issuer-a"), pad("preprod"), nftSession.self, pad("ed25519"), pad("nft"), 1n,
    ),
    /issuer/,
  );
  assert.deepEqual(nftSnap(nftCtx, minter), beforeNft);
  nftCtx = (
    await nftSession.contract.circuits.createCollection(nftCtx, pad("col-a"), 2n, nftCursor(), nftNonce(), pad("qvitrn"), minter, pad("preprod"), nftSession.self, pad("ed25519"), pad("nft"), 1n)
  ).context;
  assert.equal(nftSnap(nftCtx, minter).collection, true);
  assert.equal(nftSnap(nftCtx, minter).nonce, 1n);
  assert.deepEqual(tokenSnap(tokenCtx, minter), issued);

  const beforeSft = sftSnap(sftCtx, registrar);
  await assert.rejects(
    () => sftSession.contract.circuits.mintLot(
      sftCtx, pad("col-a"), 1n, registrar, 5n, previous, 0n, pad("qvitrn"), registrar, pad("preprod"), tokenSession.self, pad("ed25519"), pad("sft"), 1n,
    ),
    /contract/,
  );
  assert.deepEqual(sftSnap(sftCtx, registrar), beforeSft);
  await assert.rejects(
    () => sftSession.contract.circuits.mintLot(
      sftCtx, pad("col-a"), 1n, registrar, 5n, previous, 0n, pad("qvitrn"), registrar, pad("preprod"), sftSession.self, pad("ed25519"), pad("et"), 1n,
    ),
    /family/,
  );
  assert.deepEqual(sftSnap(sftCtx, registrar), beforeSft);
  await assert.rejects(
    () => sftSession.contract.circuits.registerType(
      sftCtx, pad("deed"), 1n, previous, 0n, pad(""), pad("qvitrn"), registrar, pad("preprod"), sftSession.self, pad("ed25519"), pad("sft"), 1n,
    ),
    /family/,
  );
  assert.deepEqual(sftSnap(sftCtx, registrar), beforeSft);
  assert.equal(beforeSft.nonce, 0n);
  assert.deepEqual(tokenSnap(tokenCtx, minter), issued);
  assert.equal(nftSnap(nftCtx, minter).nonce, 1n);
});

test("ET stays unregistered, then active, then retired, and is not deleted", async () => {
  const secret = pad("secret");
  const registrar = pad("registrar");
  const session = await start(sft.Contract, { holderSecret: witness(secret) }, [registrar, pinPoint(), pad("preprod")]);
  let ctx = (
    await session.contract.circuits.register(session.ctx, ...registerArgs(sft.pureCircuits, session.self, registrar, secret))
  ).context;
  const cursor = () => view(sft.ledger, ctx).stateOf.lookup(registrar);
  const nonce = () => view(sft.ledger, ctx).nonceOf.lookup(registrar);
  const et = () => [pad(""), pad("qvitrn"), registrar, pad("preprod"), session.self, pad("ed25519"), pad("et"), 1n];
  const id = sft.pureCircuits.recordKey(pad("deed"), pad("rec-1"));
  assert.equal(view(sft.ledger, ctx).types.member(pad("deed")), false);
  assert.equal(view(sft.ledger, ctx).lifecycle.member(id), false);
  ctx = (await session.contract.circuits.registerType(ctx, pad("deed"), 1n, cursor(), nonce(), ...et())).context;
  const beforeWrite = sftSnap(ctx, registrar);
  await assert.rejects(
    () => session.contract.circuits.putRecord(
      ctx, pad("deed"), 1n, pad("rec-1"), pad("meta-1"), cursor(), nonce(), pad(""), pad("qvitrn"), registrar, pad("preprod"), session.self, pad("ed25519"), pad("sft"), 1n,
    ),
    /family/,
  );
  assert.deepEqual(sftSnap(ctx, registrar), beforeWrite);
  ctx = (
    await session.contract.circuits.putRecord(ctx, pad("deed"), 1n, pad("rec-1"), pad("meta-1"), cursor(), nonce(), ...et())
  ).context;
  assert.equal(view(sft.ledger, ctx).lifecycle.lookup(id), 1n);
  const active = hex(view(sft.ledger, ctx).records.lookup(id));
  await assert.rejects(() => session.contract.circuits.moveRecord(ctx, pad("deed"), pad("rec-1"), pad("")), /not transferable/);
  assert.equal(view(sft.ledger, ctx).lifecycle.lookup(id), 1n);
  assert.equal(hex(view(sft.ledger, ctx).records.lookup(id)), active);
  ctx = (await session.contract.circuits.retireRecord(ctx, pad("deed"), 1n, pad("rec-1"), cursor(), nonce(), ...et())).context;
  assert.equal(view(sft.ledger, ctx).lifecycle.lookup(id), 2n);
  assert.equal(hex(view(sft.ledger, ctx).records.lookup(id)), active);
  assert.equal(view(sft.ledger, ctx).records.member(id), true);
  const retired = sftSnap(ctx, registrar);
  await assert.rejects(
    () => session.contract.circuits.putRecord(ctx, pad("deed"), 1n, pad("rec-1"), pad("meta-2"), cursor(), nonce(), ...et()),
    /retired/,
  );
  assert.deepEqual(sftSnap(ctx, registrar), retired);
  assert.equal(Buffer.from(sft.pureCircuits.retentionOf()).toString().replace(/\0+$/, ""), "no-deletion");
});

test("the Step 5 record stays local and leaves three domains unimplemented", () => {
  const root = new URL("..", import.meta.url);
  const ops = readFileSync(new URL("docs/ENVELOPE-OPS.md", root), "utf8");
  const spec = readFileSync(new URL("docs/ASSET-ENVELOPE.md", root), "utf8");
  const manifest = JSON.parse(readFileSync(new URL("docs/step5-envelope-manifest.json", root), "utf8"));
  assert.match(ops, /no circuit in this package/);
  assert.match(ops, /unregistered → active → retired/);
  assert.match(ops, /no-deletion/);
  assert.match(spec, /unregistered → active → retired/);
  assert.match(spec, /no-deletion/);
  assert.match(spec, /Mapping version 1/);
  const startMark = spec.indexOf("<!-- domain-map-v1 -->");
  const endMark = spec.indexOf("<!-- /domain-map-v1 -->");
  const map = JSON.parse(spec.slice(startMark, endMark).replace(/<!-- domain-map-v1 -->/, "").replace(/```json/, "").replace(/```/, ""));
  assert.equal(map.mapping_version, 1);
  const unbound = map.entries.filter((row) => row.circuit === null).map((row) => row.public);
  assert.deepEqual(unbound, ["qvitrn-asset-governance", "qvitrn-asset-migration", "qvitrn-asset-verifier"]);
  for (const name of unbound) {
    for (const file of ["contracts/qvitrn-token-1.compact", "contracts/qvitrn-nft-1.compact", "contracts/qvitrn-sft-et-1.compact"]) {
      assert.equal(readFileSync(new URL(file, root), "utf8").includes(name), false);
    }
  }
  assert.equal(manifest.gate, "step-5");
  assert.equal(manifest.network, "local");
  assert.equal(manifest.deployment, "none");
  assert.equal(manifest.transactions_sent, "none");
  assert.equal(manifest.lattice_verification, "none");
  assert.equal(manifest.preview_evidence, false);
  assert.equal(manifest.preprod, false);
  assert.equal(manifest.mainnet, false);
  assert.equal(manifest.domain_map_version, 1);
  assert.equal(manifest.receipt_label, "qvitrn-receipt-v1");
  assert.equal(manifest.chain_word, "preview");
  assert.equal(manifest.verifier_word, "ed25519");
  assert.equal(manifest.et_lifecycle, "unregistered → active → retired");
  assert.equal(manifest.et_retention, "no-deletion");
  assert.deepEqual(manifest.unimplemented, unbound);
  assert.equal(manifest.base_commit.startsWith("d378416"), true);
  assert.equal(manifest.integration_commit.startsWith("efb6423"), true);
  assert.equal(manifest.merge_commit.startsWith("0f9b043"), true);
  assert.deepEqual(manifest.profiles, ["qvitrn-token-1", "qvitrn-nft-1", "qvitrn-sft-et-1"]);
});
