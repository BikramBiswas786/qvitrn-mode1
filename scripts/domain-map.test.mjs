import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { pad } from "./lib/circuit-session.mjs";

const root = new URL("..", import.meta.url);
const spec = readFileSync(new URL("docs/ASSET-ENVELOPE.md", root), "utf8");
const start = spec.indexOf("<!-- domain-map-v1 -->");
const end = spec.indexOf("<!-- /domain-map-v1 -->");
const json = spec.slice(start, end).replace(/<!-- domain-map-v1 -->/, "").replace(/```json/, "").replace(/```/, "");
const map = JSON.parse(json);

function hashDomain(name) {
  return Buffer.from(keccak_256(pad(name))).toString("hex");
}

test("domain map version 1 binds public names to circuit labels", () => {
  assert.equal(map.mapping_version, 1);
  assert.equal(map.entries.length, 7);
  const bound = map.entries.filter((row) => row.circuit);
  assert.deepEqual(bound.map((row) => [row.public, row.circuit]), [
    ["qvitrn-asset-fungible", "qvitrn-token-1-bal"],
    ["qvitrn-asset-nft", "qvitrn-nft-1-token"],
    ["qvitrn-asset-sft", "qvitrn-sft-et-1-lot"],
    ["qvitrn-asset-et", "qvitrn-sft-et-1-rec"],
  ]);
  const unbound = map.entries.filter((row) => row.circuit === null).map((row) => row.public);
  assert.deepEqual(unbound, ["qvitrn-asset-governance", "qvitrn-asset-migration", "qvitrn-asset-verifier"]);
  for (const row of bound) {
    const source = readFileSync(new URL(row.file, root), "utf8");
    assert.match(source, new RegExp(`pad\\(32, "${row.circuit}"\\)`));
    assert.doesNotMatch(source, new RegExp(`pad\\(32, "${row.public}"\\)`));
    assert.notEqual(hashDomain(row.public), hashDomain(row.circuit));
    assert.match(spec, new RegExp(`\\| \`${row.public}\` \\| \`${row.circuit}\` \\|`));
  }
  for (const row of map.not_public) {
    const source = readFileSync(new URL(row.file, root), "utf8");
    assert.match(source, new RegExp(`pad\\(32, "${row.circuit}"\\)`));
    assert.equal(bound.some((item) => item.circuit === row.circuit), false);
  }
  assert.match(spec, /unregistered → active → retired/);
  assert.match(spec, /no-deletion/);
  assert.match(spec, /Mapping version 1/);
});
