import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { accountOf } from "./hybrid5/seed-chain.mjs";
import { keccak_256 } from "@noble/hashes/sha3.js";

const exit1 = readFileSync(new URL("../contracts/qvitrn-exit-1.compact", import.meta.url), "utf8");
const hybrid7 = readFileSync(new URL("../contracts/qvitrn-hybrid-7.compact", import.meta.url), "utf8");

function pad32(text) {
  const raw = new TextEncoder().encode(text);
  const out = new Uint8Array(32);
  out.set(raw);
  return out;
}

test("exit-1 keeps the hybrid-7 account id and drops the curve check", () => {
  assert.match(exit1, /qvitrn-account-seed4/);
  assert.match(exit1, /qvitrn-account4/);
  assert.match(exit1, /pad\(32, "hash-lock"\)/);
  assert.match(exit1, /qvitrn-exit-key1/);
  assert.match(exit1, /does not call an Ed25519 verify/);
  assert.match(exit1, /no mlDsa65Verify/);
  assert.match(exit1, /export circuit bindKeel/);
  assert.match(exit1, /keelBound = true/);
  assert.match(exit1, /not a bridge/);
  assert.doesNotMatch(exit1, /ed25519Verify/);
  assert.doesNotMatch(exit1, /Ed25519Signature/);
  assert.doesNotMatch(exit1, /Curve25519Point/);
  assert.match(hybrid7, /ed25519Verify/);
  assert.match(exit1, /qvitrn-hybrid-exit7/);
  assert.doesNotMatch(exit1, /automatic transition/);
});

test("exit-1 accountOf matches the hybrid-4s formula for the same secret", () => {
  const secret = new Uint8Array(32).fill(0x11);
  const fromHelper = accountOf(secret);
  const seed = keccak_256(Buffer.concat([pad32("qvitrn-account-seed4"), secret]));
  const again = keccak_256(Buffer.concat([pad32("qvitrn-account4"), seed]));
  assert.deepEqual(Buffer.from(fromHelper), Buffer.from(again));
  assert.equal(fromHelper.length, 32);
});

test("admit does not read another contract and issue stays on the minter account", () => {
  const admit = exit1.slice(exit1.indexOf("export circuit admit("));
  assert.match(admit, /accountOf\(pqSecret\(\)\) == accountPublic, "account id"/);
  assert.match(admit, /admitted\.insert/);
  assert.doesNotMatch(admit, /kernel\.other|Contract\.call|foreign/);
  assert.match(exit1, /accountPublic == minterAccount, "not minter"/);
  assert.match(exit1, /recipientPublic != accountPublic, "same account"/);
  assert.match(exit1, /held \+ amountPublic >= held, "overflow"/);
});

test("admit is keyed by receipt id, not by account, and does not move value", () => {
  const admit = exit1.slice(exit1.indexOf("export circuit admit("), exit1.indexOf("export circuit bindKeel"));
  const issue = exit1.slice(exit1.indexOf("export circuit issue("), exit1.indexOf("export circuit transfer("));
  assert.match(admit, /admitted\.member\(receipt\), "replay"/);
  assert.match(admit, /admitted\.insert\(receipt, disclose\(accountPublic\)\)/);
  assert.doesNotMatch(admit, /admitted\.member\(accountPublic\)/);
  assert.doesNotMatch(admit, /balances\.insert/);
  assert.doesNotMatch(issue, /admitted/);
  assert.doesNotMatch(issue, /admitId/);
  assert.doesNotMatch(exit1, /export circuit burn/);
  assert.doesNotMatch(exit1, /export circuit freeze/);
  assert.match(exit1, /It does not move a balance/);
  assert.match(exit1, /Not a hybrid profile/);
  assert.match(exit1, /not that bytecode/);
});

test("two assets on one account are two receipt ids, and the same inputs replay", () => {
  const account = new Uint8Array(32).fill(0x21);
  const destination = new Uint8Array(32).fill(0x22);
  const commitment = new Uint8Array(32).fill(0x23);
  const assetA = pad32("fungible");
  const assetB = pad32("nft");
  const tokenA = new Uint8Array(32);
  const tokenB = new Uint8Array(32).fill(0x44);
  const id = (asset, token) =>
    keccak_256(
      Buffer.concat([
        pad32("qvitrn-hybrid-exit7"),
        account,
        destination,
        commitment,
        asset,
        token,
      ]),
    );
  const first = id(assetA, tokenA);
  const second = id(assetB, tokenB);
  assert.equal(first.length, 32);
  assert.notDeepEqual(Buffer.from(first), Buffer.from(second));
  assert.deepEqual(Buffer.from(first), Buffer.from(id(assetA, tokenA)));
});
