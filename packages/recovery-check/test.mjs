import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { joinRecovery, recompute } from "./index.js";

const vault = JSON.parse(readFileSync(new URL("./cases/keel-preprod.json", import.meta.url), "utf8"));
const mithril = JSON.parse(readFileSync(new URL("../../evidence/mithril-light-preprod.json", import.meta.url), "utf8"));
const midnight = JSON.parse(readFileSync(new URL("../../evidence/zk-bridge-preview.json", import.meta.url), "utf8"));

test("the published Keel recovery joins", () => {
  const report = joinRecovery({ vault, mithril, midnight });
  assert.equal(report.ok, true);
  assert.equal(report.journal, "f503313edda9a1a55261a4e9df78b859fc2be4c3643ed6a78b731d0c6bd4000e");
  assert.equal(report.midnightBound, "08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4");
  assert.ok(report.depth >= report.cardanoK);
});

test("a different keel digest is a different journal and is refused", () => {
  const other = { ...vault, keelDigest: "11".repeat(32) };
  const again = recompute(other);
  assert.notEqual(again.journal, recompute(vault).journal);
  const report = joinRecovery({ vault: other, mithril, midnight });
  assert.equal(report.ok, false);
});

test("a mithril file that only edits the journal is refused", () => {
  const report = joinRecovery({
    vault,
    mithril: { ...mithril, journal: "00".repeat(32) },
    midnight,
  });
  assert.equal(report.ok, false);
  assert.ok(report.errors.some((line) => line.includes("journal")));
});

test("a file that lowers k or claims mainnet is refused", () => {
  assert.equal(joinRecovery({ vault, mithril: { ...mithril, cardano_k: 1, depth: 1, latest_certified_block: 5535996 }, midnight }).ok, false);
  assert.equal(joinRecovery({ vault: { ...vault, network: "mainnet" }, mithril, midnight }).ok, false);
  assert.equal(joinRecovery({ vault, mithril: { ...mithril, verified: false }, midnight }).ok, false);
});

test("different block and transaction certificates still join when each depth holds", () => {
  const report = joinRecovery({
    vault,
    mithril: {
      ...mithril,
      block_certificate_hash: mithril.certificate_hash,
      transaction_certificate_hash: "ab".repeat(32),
      same_certificate: false,
    },
    midnight,
  });
  assert.equal(report.ok, true);
});

test("a swapped genesis key is refused", () => {
  const report = joinRecovery({
    vault,
    mithril: { ...mithril, genesis_verification_key: "00" },
    midnight,
  });
  assert.equal(report.ok, false);
});
