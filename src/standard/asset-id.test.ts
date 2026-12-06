// These are L1 model tests of the encoding, not a Compact proof.
import assert from "node:assert/strict";
import { test } from "node:test";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { DATA, FUNGIBLE, NFT, SFT, assetId } from "./asset-id.ts";

const contract = new Uint8Array(32).fill(0x11);
const tokenId = new Uint8Array(32).fill(0x22);

function expected(idContract: Uint8Array, kind: number, idToken: Uint8Array): string {
  const input = new Uint8Array(97);
  input.set(new TextEncoder().encode("qvitrn-asset4"), 0);
  input.set(idContract, 32);
  input[64] = kind;
  input.set(idToken, 65);
  return Buffer.from(keccak_256(input)).toString("hex");
}

test("same inputs same id", () => {
  const id = assetId(contract, FUNGIBLE, tokenId);
  assert.equal(id, assetId(new Uint8Array(contract), FUNGIBLE, new Uint8Array(tokenId)));
  assert.equal(id, assetId(Buffer.from(contract).toString("hex"), FUNGIBLE, "0x" + Buffer.from(tokenId).toString("hex")));
  assert.equal(id, expected(contract, FUNGIBLE, tokenId));
  assert.match(id, /^[0-9a-f]{64}$/);
});

test("different kind different id", () => {
  const ids = [FUNGIBLE, NFT, SFT, DATA].map((kind) => assetId(contract, kind, tokenId));
  assert.equal(new Set(ids).size, ids.length);
});

test("different token id different id", () => {
  const other = new Uint8Array(tokenId);
  other[31] ^= 0x01;
  assert.notEqual(assetId(contract, FUNGIBLE, tokenId), assetId(contract, FUNGIBLE, other));
});

test("different contract different id", () => {
  const other = new Uint8Array(contract);
  other[0] ^= 0x01;
  assert.notEqual(assetId(contract, FUNGIBLE, tokenId), assetId(other, FUNGIBLE, tokenId));
});

test("kind out of range throws", () => {
  for (const kind of [0, 5, -1, 1.5, 99, Number.NaN]) {
    assert.throws(() => assetId(contract, kind, tokenId), /kind out of range/);
  }
});
