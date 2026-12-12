import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { pad } from "./lib/circuit-session.mjs";

function hashDomain(name) {
  return Buffer.from(keccak_256(pad(name))).toString("hex");
}

const specDomains = [
  ["fungible", "qvitrn-asset-fungible", "specification only"],
  ["nft", "qvitrn-asset-nft", "specification only"],
  ["sft", "qvitrn-asset-sft", "specification only"],
  ["et", "qvitrn-asset-et", "specification only"],
  ["governance", "qvitrn-asset-governance", "not a circuit in this package"],
  ["migration", "qvitrn-asset-migration", "not a circuit in this package"],
  ["verifier-replacement", "qvitrn-asset-verifier", "not a circuit in this package"],
];

const circuitDomains = [
  ["fungible", "qvitrn-token-1-bal", "accept inside token-1 only"],
  ["fungible-local", "qvitrn-fungible-1-bal", "accept inside fungible-1 only"],
  ["nft", "qvitrn-nft-1-token", "accept inside nft-1 only"],
  ["sft", "qvitrn-sft-et-1-lot", "accept inside sft lot only"],
  ["sft-id", "qvitrn-sft-et-1-lotid", "close key, not a balance"],
  ["et", "qvitrn-sft-et-1-rec", "accept inside ET record only"],
];

test("spec domains and circuit domains are distinct", () => {
  const spec = specDomains.map((row) => hashDomain(row[1]));
  const circuit = circuitDomains.map((row) => hashDomain(row[1]));
  assert.equal(new Set(spec).size, spec.length);
  assert.equal(new Set(circuit).size, circuit.length);
  for (const hash of circuit) assert.equal(spec.includes(hash), false);
  const nft = hashDomain("qvitrn-nft-1-token");
  const et = hashDomain("qvitrn-sft-et-1-rec");
  const lot = hashDomain("qvitrn-sft-et-1-lot");
  assert.notEqual(nft, et);
  assert.notEqual(lot, et);
  assert.notEqual(hashDomain("qvitrn-asset-governance"), hashDomain("qvitrn-asset-verifier"));
});

test("cross-family source rules stay in their own files", () => {
  const nft = readFileSync(new URL("../contracts/qvitrn-nft-1.compact", import.meta.url), "utf8");
  const sft = readFileSync(new URL("../contracts/qvitrn-sft-et-1.compact", import.meta.url), "utf8");
  const token = readFileSync(new URL("../contracts/qvitrn-token-1.compact", import.meta.url), "utf8");
  assert.match(nft, /export circuit transfer/);
  assert.match(nft, /qvitrn-nft-1-token/);
  assert.doesNotMatch(nft, /qvitrn-sft-et-1-rec/);
  assert.match(sft, /export circuit moveRecord/);
  assert.match(sft, /not transferable/);
  assert.match(sft, /no-deletion/);
  assert.match(sft, /export circuit retireRecord/);
  assert.match(sft, /export circuit closeLot/);
  assert.match(token, /qvitrn-token-1-bal/);
  assert.doesNotMatch(token, /qvitrn-nft-1-token/);
  assert.doesNotMatch(token, /qvitrn-hybrid-7/);
});
