import assert from "node:assert/strict";
import test from "node:test";
import {
  DOMAIN,
  INTENT_ISSUE_25,
  MODE2_DOMAIN,
  PROFILES,
  WORKED,
  activeProfiles,
  keyOf,
  hybrid5SelfMoveRefused,
  lockName,
  maintenanceRecord,
  mode1IssueIntent,
  pad,
  readMaintenance,
} from "../index.js";

const fromHex = (text) => Uint8Array.from(Buffer.from(text, "hex"));

test("worked keyOf vector", () => {
  const contract = fromHex("11".repeat(32));
  const account = pad("account-a");
  const secret = fromHex("07".repeat(32));
  assert.equal(Buffer.from(keyOf(contract, account, secret)).toString("hex"), WORKED);
  assert.equal(DOMAIN, "qvitrn-hybrid-key3");
  const next = fromHex("22".repeat(32));
  assert.equal(Buffer.from(mode1IssueIntent(contract, account, next)).toString("hex"), INTENT_ISSUE_25);
});

test("a Mode 1 commitment does not open the Mode 2 domain string", () => {
  const contract = fromHex("11".repeat(32));
  const account = pad("account-a");
  const secret = fromHex("07".repeat(32));
  const mode1 = Buffer.from(keyOf(contract, account, secret)).toString("hex");
  const other = Buffer.from(keyOf(contract, account, secret, MODE2_DOMAIN)).toString("hex");
  assert.notEqual(mode1, other);
  assert.equal(MODE2_DOMAIN, "qvitrn-rev-key3");
});

test("hybrid-6 is the active deployed profile; hybrid-5 is legacy", () => {
  assert.deepEqual(activeProfiles().map((row) => row.id), ["hybrid-6"]);
  assert.equal(PROFILES.find((row) => row.id === "hybrid-6").status, "active");
  assert.equal(PROFILES.find((row) => row.id === "hybrid-5").status, "legacy");
  assert.equal(PROFILES.find((row) => row.id === "hybrid-4s").status, "legacy");
  assert.equal(PROFILES.find((row) => row.id === "hybrid-4").status, "refused");
});

test("hybrid-5 self-move is refused by the client, not by the deployed circuit", () => {
  const account = pad("alice");
  assert.equal(hybrid5SelfMoveRefused("sft-move", account, account), true);
  assert.equal(hybrid5SelfMoveRefused("nft-move", account, account), true);
  assert.equal(hybrid5SelfMoveRefused("data-move", account, account), true);
  assert.equal(hybrid5SelfMoveRefused("transfer", account, account), false);
  assert.equal(hybrid5SelfMoveRefused("sft-move", account, pad("bob")), false);
});

test("lock names match the maintenance record", () => {
  assert.equal(lockName(0, 1), "immutable lock");
  assert.equal(lockName(3, 2), "governed lock");
  assert.equal(lockName(1, 1), "one-key committee");
  assert.equal(lockName(2, 2), "not an allowed maintenance state");
  assert.equal(maintenanceRecord({ length: 1, threshold: 1, counter: 0 }).lock, "one-key committee");
});

test("readMaintenance formats a fake indexer body and does not copy a contract", async () => {
  const address = "8b".repeat(32);
  const record = await readMaintenance(address, {
    fetchImpl: async () => ({
      json: async () => ({
        data: { contract: { maintenanceAuthority: { threshold: 1, counter: 1, committee: [] } } },
      }),
    }),
  });
  assert.equal(record.lock, "immutable lock");
  assert.equal(record.length, 0);
  assert.equal(record.counter, 1);
  assert.deepEqual(record.verifierKeys, []);
});
