// The tester spend path builds keyOf, registerMessage and the spend intent with the Compact
// runtime. These must match the published vectors, or every proof would be refused.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { keyOf, registerMessage, intentOf, pad } from "./encoding.mjs";

const w = JSON.parse(readFileSync(new URL("../../checker/vectors-hybrid3.json", import.meta.url), "utf8")).worked_example;
const b = (h) => Uint8Array.from(Buffer.from(h, "hex"));
const h = (x) => Buffer.from(x).toString("hex");

test("tester keyOf / registerMessage / intent match vectors-hybrid3.json", () => {
  const contractId = b(w.contract);
  const account = b(w.account);
  assert.equal(h(keyOf(contractId, account, b(w.secret))), w.keyOf);
  assert.equal(h(registerMessage(contractId, account, b(w.keyOf))), w.registerMessage);
  const intent = intentOf({
    contractId, account, tokenId: pad("fungible"), previous: pad("state-0"), recipient: b(w.recipient),
    data: b(w.data), op: pad("issue"), amount: 25n, nonce: pad("nonce-0"), nextKey: b(w.nextKey),
  });
  assert.equal(h(intent), w.intent_issue_25);
});
