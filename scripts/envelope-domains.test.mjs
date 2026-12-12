import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const files = {
  fungible: "contracts/qvitrn-fungible-1.compact",
  nft: "contracts/qvitrn-nft-1.compact",
  sft: "contracts/qvitrn-sft-et-1.compact",
  token: "contracts/qvitrn-token-1.compact",
};

function domains(path) {
  const text = readFileSync(new URL("../" + path, import.meta.url), "utf8");
  return [...text.matchAll(/pad\(32, "([^"]+)"\)/g)].map((hit) => hit[1]);
}

test("asset family domains do not collide", () => {
  const byFile = Object.fromEntries(Object.entries(files).map(([name, path]) => [name, new Set(domains(path))]));
  assert.ok(byFile.token.has("qvitrn-token-1-bal"));
  assert.ok(byFile.token.has("fungible"));
  assert.ok(byFile.fungible.has("qvitrn-fungible-1-bal"));
  assert.ok(byFile.nft.has("qvitrn-nft-1-token"));
  assert.ok(byFile.sft.has("qvitrn-sft-et-1-lot"));
  assert.ok(byFile.sft.has("qvitrn-sft-et-1-rec"));
  const shared = [...byFile.token].filter((domain) => domain.startsWith("qvitrn-") && domain !== "qvitrn-receipt-v1" && (byFile.nft.has(domain) || byFile.sft.has(domain) || byFile.fungible.has(domain)));
  assert.deepEqual(shared, []);
  assert.ok(byFile.token.has("qvitrn-receipt-v1"));
  assert.ok(byFile.nft.has("qvitrn-receipt-v1"));
  assert.ok(byFile.sft.has("qvitrn-receipt-v1"));
  assert.equal(byFile.fungible.has("qvitrn-receipt-v1"), false);
});
