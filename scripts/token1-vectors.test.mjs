import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { ed25519 } from "@noble/curves/ed25519.js";
import * as runtime from "@midnight-ntwrk/compact-runtime";

if (!existsSync(new URL("../managed/token1/contract/index.js", import.meta.url))) {
  const compiled = spawnSync("compact", ["compile", "--skip-zk", "contracts/qvitrn-token-1.compact", "managed/token1"], { stdio: "inherit" });
  assert.equal(compiled.status, 0, "token-1 profile did not compile");
}

const { Contract, pureCircuits } = await import("../managed/token1/contract/index.js");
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
