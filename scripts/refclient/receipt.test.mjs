import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { ed25519 } from "@noble/curves/ed25519.js";
import { start, view, witness } from "../lib/circuit-session.mjs";
import { registerArgs } from "../lib/ed25519-pin.mjs";
import { canonical, pad32, receiptHash, refusal, serialize, wordOf } from "./receipt.mjs";

function compiled(source, out) {
  if (!existsSync(new URL(`../../${out}/contract/index.js`, import.meta.url))) {
    const result = spawnSync("compact", ["compile", "--skip-zk", source, out], { stdio: "inherit" });
    assert.equal(result.status, 0, source);
  }
}

compiled("contracts/qvitrn-token-1.compact", "managed/token1");
compiled("contracts/qvitrn-nft-1.compact", "managed/nft1");
compiled("contracts/qvitrn-sft-et-1.compact", "managed/sftet1");

const token = await import("../../managed/token1/contract/index.js");
const nft = await import("../../managed/nft1/contract/index.js");
const sft = await import("../../managed/sftet1/contract/index.js");
const fixtures = JSON.parse(readFileSync(new URL("./fixtures.json", import.meta.url), "utf8"));
const hex = (bytes) => Buffer.from(bytes).toString("hex");

function circuitHash(receipt) {
  return token.pureCircuits.receiptOf(...canonical(receipt).slice(1));
}

test("four receipt fixtures match an independent Keccak and every circuit", () => {
  assert.equal(fixtures.receipts.length, 4);
  for (const row of fixtures.receipts) {
    const hash = receiptHash(row.receipt);
    assert.equal(serialize(row.receipt).length, 512);
    assert.equal(hex(hash), row.expect);
    assert.equal(hex(hash), hex(circuitHash(row.receipt)));
    assert.equal(hex(hash), hex(nft.pureCircuits.receiptOf(...canonical(row.receipt).slice(1))));
    assert.equal(hex(hash), hex(sft.pureCircuits.receiptOf(...canonical(row.receipt).slice(1))));
    assert.equal(hex(wordOf(1n)), hex(token.pureCircuits.wordOf(1n)));
  }
  const hashes = fixtures.receipts.map((row) => row.expect);
  assert.equal(new Set(hashes).size, 4);
});

test("changing any canonical field changes the receipt", () => {
  const base = fixtures.receipts[0].receipt;
  for (const field of Object.keys(base)) {
    const next = structuredClone(base);
    const value = next[field];
    if (typeof value === "number") next[field] = value + 1;
    else if (typeof value === "string") next[field] = `${value}x`;
    else if (Object.hasOwn(value, "word")) next[field] = { word: value.word + 1 };
    else next[field] = { text: `${value.text}x` };
    assert.notEqual(hex(receiptHash(base)), hex(receiptHash(next)), field);
  }
});

test("a receipt for one family or profile does not authorize another", () => {
  const fungible = fixtures.receipts[0].receipt;
  const families = ["nft", "sft", "et"];
  for (const family of families) {
    const copied = { ...fungible, family };
    assert.equal(refusal(copied, fungible), "family");
    assert.notEqual(hex(receiptHash(copied)), hex(receiptHash(fungible)));
  }
  const otherProfile = { ...fungible, profile: "qvitrn-nft-1" };
  assert.equal(refusal(otherProfile, fungible), "profile");
  const faults = [
    ["protocol", "other"],
    ["version", 2],
    ["chain", "preprod"],
    ["contract", "other-contract"],
    ["verifier", "other"],
    ["issuer", "issuer-b"],
    ["state", "other-state"],
    ["nonce", 1],
  ];
  const words = {
    protocol: "protocol",
    version: "version",
    chain: "chain",
    contract: "contract",
    verifier: "verifier",
    issuer: "issuer",
    state: "stale",
    nonce: "replay",
  };
  for (const [field, value] of faults) {
    assert.equal(refusal({ ...fungible, [field]: value }, fungible), words[field], field);
  }
  assert.equal(refusal(fungible, fungible), "");
});

test("token-1 refuses the field the reference client names and leaves the balance", async () => {
  const secret = pad32("secret");
  const minter = pad32("minter-a");
  const point = ed25519.Point.fromHex(ed25519.getPublicKey(new Uint8Array(32).fill(7)));
  const session = await start(
    token.Contract,
    { pqSecret: witness(secret), nextSecret: witness(pad32("next")) },
    [pad32("qvitrn-token-1"), 1n, pad32("issuer-a"), { x: point.x, y: point.y }, minter, pad32("preprod")],
  );
  let ctx = (await session.contract.circuits.register(session.ctx, ...registerArgs(token.pureCircuits, session.self, minter, secret))).context;
  const book = () => view(token.ledger, ctx);
  const asset = token.pureCircuits.assetId(pad32("qvitrn-token-1"), pad32("alpha"));
  const slot = token.pureCircuits.balanceKey(minter, asset);
  const snap = () => {
    const balances = book().balances;
    return {
      nonce: book().nonceOf.lookup(minter),
      cursor: hex(book().cursor.lookup(minter)),
      alpha: balances.member(slot) ? balances.lookup(slot) : 0n,
      issued: book().issued.member(asset) ? book().issued.lookup(asset) : 0n,
    };
  };
  const live = () => ({
    protocol: "qvitrn",
    profile: "qvitrn-token-1",
    version: 1,
    chain: "preprod",
    contract: session.self,
    issuer: "issuer-a",
    family: "fungible",
    asset: "alpha",
    collection: "",
    object: "",
    schema: 0,
    holder: "minter-a",
    state: book().cursor.lookup(minter),
    nonce: book().nonceOf.lookup(minter),
    verifier: "ed25519",
  });
  const call = (receipt) => session.contract.circuits.issue(
    ctx, pad32("alpha"), 1n, 10n,
    pad32(receipt.issuer), pad32(receipt.chain), receipt.contract, pad32(receipt.verifier), pad32(receipt.family),
    BigInt(receipt.version), receipt.state, BigInt(receipt.nonce),
  );
  assert.equal(hex(receiptHash(live())), hex(circuitHash(live())));
  const before = snap();
  const faults = [
    ["version", 2, "version", /version/],
    ["chain", "preview", "chain", /chain/],
    ["contract", pad32("other-contract"), "contract", /contract/],
    ["verifier", "other", "verifier", /verifier/],
    ["family", "nft", "family", /family/],
    ["issuer", "issuer-b", "issuer", /issuer/],
    ["state", pad32("other-state"), "stale", /stale/],
    ["nonce", 1, "replay", /replay/],
  ];
  for (const [field, value, word, pattern] of faults) {
    const bad = { ...live(), [field]: value };
    assert.equal(refusal(bad, live()), word, field);
    await assert.rejects(() => call(bad), pattern);
    assert.deepEqual(snap(), before, field);
  }
  ctx = (await call(live())).context;
  const issued = snap();
  assert.equal(issued.alpha, 1n);
  assert.equal(issued.nonce, 1n);
  const replay = { ...live(), nonce: 0 };
  assert.equal(refusal(replay, live()), "replay");
  await assert.rejects(() => call(replay), /replay/);
  assert.deepEqual(snap(), issued);
});

test("historical profiles are unchanged and the Step 6 record is local", () => {
  const root = new URL("../..", import.meta.url);
  const historical = [
    "contracts/qvitrn-hybrid-3.compact",
    "contracts/qvitrn-rev-3.compact",
    "contracts/qvitrn-grade2.compact",
    "contracts/qvitrn-hybrid-4.compact",
    "contracts/qvitrn-hybrid-4s.compact",
    "contracts/qvitrn-hybrid-5.compact",
    "contracts/qvitrn-hybrid-6.compact",
    "contracts/qvitrn-hybrid-7.compact",
    "contracts/qvitrn-hybrid-7b.compact",
    "contracts/qvitrn-approval-7.compact",
  ];
  for (const file of historical) {
    assert.equal(readFileSync(new URL(file, root), "utf8").includes("qvitrn-receipt-v1"), false, file);
  }
  const ops = readFileSync(new URL("docs/ENVELOPE-OPS.md", root), "utf8");
  assert.match(ops, /little-endian/);
  assert.match(ops, /no length prefix/);
  const spec = readFileSync(new URL("docs/ASSET-ENVELOPE.md", root), "utf8");
  assert.match(spec, /Mapping version 1/);
  const manifest = JSON.parse(readFileSync(new URL("docs/step6-receipt-manifest.json", root), "utf8"));
  assert.equal(manifest.gate, "step-6");
  assert.equal(manifest.network, "local");
  assert.equal(manifest.deployment, "none");
  assert.equal(manifest.transactions_sent, "none");
  assert.equal(manifest.preview_evidence, false);
  assert.equal(manifest.lattice_verification, "none");
  assert.equal(manifest.base_commit.startsWith("6ed4402"), true);
  assert.equal(manifest.result_commit, "e0f9e4ffff074f2119b1fb11aefa8e6bb93ce6a3");
  assert.deepEqual(manifest.profiles, ["qvitrn-token-1", "qvitrn-nft-1", "qvitrn-sft-et-1"]);
});
