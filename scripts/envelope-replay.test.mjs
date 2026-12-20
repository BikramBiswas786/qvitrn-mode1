import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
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

function fields(overrides = {}) {
  const versionWord = token.pureCircuits.wordOf(1n);
  return {
    profile: pad("qvitrn-token-1"),
    versionWord,
    chain: pad("preprod"),
    contractId: pad("contract-a"),
    issuer: pad("issuer-a"),
    family: pad("fungible"),
    asset: pad("alpha"),
    collection: pad(""),
    object: pad(""),
    schemaWord: token.pureCircuits.wordOf(0n),
    owner: pad("minter-a"),
    previous: pad("state-0"),
    nonceWord: token.pureCircuits.wordOf(0n),
    verifier: pad("ed25519"),
    ...overrides,
  };
}

function list(row) {
  return [
    row.profile, row.versionWord, row.chain, row.contractId, row.issuer, row.family, row.asset,
    row.collection, row.object, row.schemaWord, row.owner, row.previous, row.nonceWord, row.verifier,
  ];
}

test("one receipt encoding is shared, and family or profile changes it", () => {
  const row = fields();
  const parts = list(row);
  const fromToken = token.pureCircuits.receiptOf(...parts);
  const fromNft = nft.pureCircuits.receiptOf(...parts);
  const fromSft = sft.pureCircuits.receiptOf(...parts);
  const fromJs = receiptOf(parts);
  assert.equal(hex(fromToken), hex(fromNft));
  assert.equal(hex(fromToken), hex(fromSft));
  assert.equal(hex(fromToken), hex(fromJs));
  const nftRow = fields({
    profile: pad("qvitrn-nft-1"),
    family: pad("nft"),
    asset: pad("col-a"),
    collection: pad("col-a"),
    object: token.pureCircuits.wordOf(1n),
    schemaWord: token.pureCircuits.wordOf(1n),
  });
  assert.notEqual(hex(fromToken), hex(token.pureCircuits.receiptOf(...list(nftRow))));
  assert.notEqual(hex(fromToken), hex(token.pureCircuits.receiptOf(...list(fields({ profile: pad("qvitrn-nft-1") })))));
  assert.notEqual(hex(fromToken), hex(token.pureCircuits.receiptOf(...list(fields({ contractId: pad("contract-b") })))));
  assert.notEqual(hex(fromToken), hex(nft.pureCircuits.tokenKey(pad("col-a"), 1n)));
  assert.notEqual(hex(fromToken), hex(sft.pureCircuits.recordKey(pad("deed"), pad("rec-1"))));
  assert.notEqual(hex(nft.pureCircuits.tokenKey(pad("col-a"), 1n)), hex(sft.pureCircuits.recordKey(pad("col-a"), pad("rec-1"))));
});

test("an NFT call refuses a fungible family and leaves the owner", async () => {
  const secret = pad("nft-secret");
  const minter = pad("minter-a");
  const session = await start(nft.Contract, { minterSecret: witness(secret) }, [minter, pinPoint(), pad("preprod")]);
  let ctx = (await session.contract.circuits.register(session.ctx, ...registerArgs(nft.pureCircuits, session.self, minter, secret))).context;
  const owner = pad("owner-a");
  ctx = (await session.contract.circuits.register(ctx, ...registerArgs(nft.pureCircuits, session.self, owner, secret))).context;
  const tail = [pad("qvitrn"), minter, pad("preprod"), session.self, pad("ed25519"), pad("nft"), 1n];
  const state = () => view(nft.ledger, ctx).stateOf.lookup(minter);
  const nonce = () => view(nft.ledger, ctx).nonceOf.lookup(minter);
  ctx = (await session.contract.circuits.createCollection(ctx, pad("col-a"), 2n, state(), nonce(), ...tail)).context;
  ctx = (await session.contract.circuits.mint(ctx, pad("col-a"), 1n, owner, state(), nonce(), ...tail)).context;
  const key = nft.pureCircuits.tokenKey(pad("col-a"), 1n);
  const before = hex(view(nft.ledger, ctx).owners.lookup(key));
  const badFamily = [pad("qvitrn"), minter, pad("preprod"), session.self, pad("ed25519"), pad("fungible"), 1n];
  await assert.rejects(
    () => session.contract.circuits.transfer(ctx, owner, minter, pad("col-a"), 1n, view(nft.ledger, ctx).stateOf.lookup(owner), view(nft.ledger, ctx).nonceOf.lookup(owner), ...badFamily),
    /family/,
  );
  assert.equal(hex(view(nft.ledger, ctx).owners.lookup(key)), before);
});

test("an SFT call refuses another chain word and an ET call refuses a collection", async () => {
  const secret = pad("sft-secret");
  const registrar = pad("registrar");
  const user = pad("user-a");
  const session = await start(sft.Contract, { holderSecret: witness(secret) }, [registrar, pinPoint(), pad("preprod")]);
  let ctx = session.ctx;
  ctx = (await session.contract.circuits.register(ctx, ...registerArgs(sft.pureCircuits, session.self, registrar, secret))).context;
  ctx = (await session.contract.circuits.register(ctx, ...registerArgs(sft.pureCircuits, session.self, user, secret))).context;
  const lots = [pad("qvitrn"), registrar, pad("preprod"), session.self, pad("ed25519"), pad("sft"), 1n];
  const state = () => view(sft.ledger, ctx).stateOf.lookup(registrar);
  const nonce = () => view(sft.ledger, ctx).nonceOf.lookup(registrar);
  ctx = (await session.contract.circuits.mintLot(ctx, pad("col-a"), 1n, registrar, 5n, state(), nonce(), ...lots)).context;
  const before = view(sft.ledger, ctx).lots.lookup(sft.pureCircuits.lotKey(registrar, pad("col-a"), 1n));
  const wrongChain = [pad("qvitrn"), registrar, pad("preview"), session.self, pad("ed25519"), pad("sft"), 1n];
  await assert.rejects(
    () => session.contract.circuits.transferLot(ctx, registrar, user, pad("col-a"), 1n, 1n, state(), nonce(), ...wrongChain),
    /chain/,
  );
  assert.equal(view(sft.ledger, ctx).lots.lookup(sft.pureCircuits.lotKey(registrar, pad("col-a"), 1n)), before);
  const et = [pad(""), pad("qvitrn"), registrar, pad("preprod"), session.self, pad("ed25519"), pad("et"), 1n];
  const asLot = [pad("col-a"), pad("qvitrn"), registrar, pad("preprod"), session.self, pad("ed25519"), pad("et"), 1n];
  await assert.rejects(
    () => session.contract.circuits.registerType(ctx, pad("deed"), 1n, state(), nonce(), ...asLot),
    /collection/,
  );
  ctx = (await session.contract.circuits.registerType(ctx, pad("deed"), 1n, state(), nonce(), ...et)).context;
  const fungibleFamily = [pad(""), pad("qvitrn"), registrar, pad("preprod"), session.self, pad("ed25519"), pad("fungible"), 1n];
  await assert.rejects(
    () => session.contract.circuits.putRecord(ctx, pad("deed"), 1n, pad("rec-1"), pad("meta-1"), state(), nonce(), ...fungibleFamily),
    /family/,
  );
  const id = sft.pureCircuits.recordKey(pad("deed"), pad("rec-1"));
  assert.equal(view(sft.ledger, ctx).records.member(id), false);
  assert.equal(view(sft.ledger, ctx).lots.lookup(sft.pureCircuits.lotKey(registrar, pad("col-a"), 1n)), before);
});
