import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const hybrid6 = readFileSync(new URL("../contracts/qvitrn-hybrid-6.compact", import.meta.url), "utf8");
const hybrid5 = readFileSync(new URL("../contracts/qvitrn-hybrid-5.compact", import.meta.url), "utf8");

function branch(source, op) {
  const start = source.indexOf(`if (opPublic == ${op})`);
  const end = source.indexOf("if (opPublic ==", start + 10);
  return source.slice(start, end === -1 ? source.length : end);
}

test("hybrid-6 rejects a move to the same account and chains the intent", () => {
  assert.match(hybrid6, /qvitrn-hybrid-key6/);
  assert.match(hybrid6, /qvitrn-hybrid-reg6/);
  assert.match(hybrid6, /pad\(32, "qvitrn-hybrid-6"\)/);
  assert.doesNotMatch(hybrid6, /8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e/);
  assert.match(hybrid6, /cursor\.insert\(accountPublic, disclose\(intent\)\)/);
  assert.doesNotMatch(hybrid6, /cursor\.insert\(accountPublic, disclose\(nextKeyPublic\)\)/);
  for (const op of ["nftMove", "sftMove", "dataMove"]) {
    assert.match(branch(hybrid6, op), /recipientPublic != accountPublic, "same account"/);
  }
  assert.match(branch(hybrid6, "dataSet"), /accountPublic == minterAccount, "not minter"/);
  assert.match(branch(hybrid6, "issue"), /held \+ amountPublic >= held, "overflow"/);
});

test("deployed hybrid-5 is unchanged: cursor is the next key, and the three moves have no same-account assert", () => {
  assert.match(hybrid5, /8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e/);
  assert.match(hybrid5, /cursor\.insert\(accountPublic, disclose\(nextKeyPublic\)\)/);
  assert.doesNotMatch(hybrid5, /cursor\.insert\(accountPublic, disclose\(intent\)\)/);
  for (const op of ["nftMove", "sftMove", "dataMove"]) {
    assert.doesNotMatch(branch(hybrid5, op), /assert\(recipientPublic != accountPublic, "same account"\)/);
  }
  assert.match(branch(hybrid5, "transfer"), /same account/);
});
