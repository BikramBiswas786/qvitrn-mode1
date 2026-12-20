import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { receiptHtml, notFoundHtml, waitHtml, invalidHtml, rowNotFoundHtml, whenParts, TRUST_LINE } from "../src/receipt.js";

const MODE1 = "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c";
const HASH = "f956fff2225abdb2949af7e7b17abb0ada9818aa93a0e29dd7e01a0005cf8012";
const tx = (entryPoint, status = "SUCCESS", hash = HASH) => ({ hash, block: { height: 395627, timestamp: Date.UTC(2026, 11, 4, 14, 19) }, contractActions: [{ __typename: "ContractCall", address: MODE1, entryPoint }], transactionResult: { status } });

test("the one-time-lock trust line appears for a successful spend on an Ed25519-in-circuit profile", () => {
  const html = receiptHtml({ tx: tx("spend"), entered: { kind: "identifier", value: "00" + HASH }, recorded: { hash: HASH, height: 395627 }, call: { step: "spend", op: "issue" } });
  assert.ok(html.includes(TRUST_LINE));
  assert.equal(TRUST_LINE, "The Ed25519 signature and the one-time code both passed, inside the same proof. The code is now locked to a new one for next time.");
  assert.ok(html.includes("Issue on Mode 1"));
  assert.ok(html.includes("19:49 IST") && html.includes("(14:19 UTC)"));
  assert.ok(html.includes("In the Midnight proof") && html.includes("From the public indexer") && html.includes("Compared in this browser"));
  assert.ok(!/ML-DSA|post-quantum hash code/i.test(html));
});

test("no trust line for register, failed or mismatching transactions", () => {
  assert.ok(!receiptHtml({ tx: tx("register"), entered: { kind: "hash", value: HASH }, recorded: null, call: null }).includes(TRUST_LINE));
  assert.ok(!receiptHtml({ tx: tx("spend", "FAILURE"), entered: { kind: "hash", value: HASH }, recorded: null, call: null }).includes(TRUST_LINE));
  const bad = receiptHtml({ tx: tx("spend"), entered: { kind: "identifier", value: "00" + HASH }, recorded: { hash: "ab".repeat(32), height: 1 }, call: null });
  assert.ok(!bad.includes(TRUST_LINE) && bad.includes("verdict--bad"));
});

test("not found and waiting states are neutral, never red", () => {
  for (const h of [notFoundHtml("hash"), notFoundHtml("identifier"), invalidHtml(), rowNotFoundHtml()]) assert.ok(!/state--err|verdict--bad|pill--err|class="warn"/.test(h), h);
  assert.ok(waitHtml().includes("state--wait"));
});

test("UTC part shows its date only when it differs from the IST date", () => {
  assert.deepEqual(whenParts(Date.UTC(2026, 11, 4, 14, 19)), { ist: "4 Dec 2026, 19:49 IST", utc: "(14:19 UTC)" });
  assert.match(whenParts(Date.UTC(2026, 11, 4, 20, 0)).utc, /^\(4 Dec 2026, 20:00 UTC\)$/);
});

test("copy rules: positive wording in the shipped content", () => {
  for (const f of ["../content/GUIDE.md", "../src/app.js", "../src/profiles.js", "../src/receipt.js"]) {
    const t = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.ok(!/\btestnets?\b|\bonly testnet\b|\bburned\b|post-quantum hash code/i.test(t), f);
    assert.ok(!/\b(first (transfer|wallet|asset|pilot|run)|first secret)\b/i.test(t), f);
  }
});
