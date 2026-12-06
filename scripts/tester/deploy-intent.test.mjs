// L1 model.
// node --test scripts/tester/deploy-intent.test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { STATUSES, createIntent, markSubmitted, refuseRedeploy, resolve } from "./deploy-intent.mjs";

const profile = "qvitrn-token-1";
const constructorArgsHash = "ab".repeat(32);
const walletAddress = "cd".repeat(32);
const address = "ef".repeat(32);
const input = () => ({ profile, constructorArgsHash, walletAddress });
const sha = (profileText, args, wallet) => createHash("sha256").update(profileText + args + wallet).digest("hex");

test("createIntent is prepared, offline, and the same inputs are the same id", () => {
  const intent = createIntent(input());
  assert.deepEqual(intent, {
    id: sha(profile, constructorArgsHash, walletAddress),
    profile,
    constructorArgsHash,
    walletAddress,
    status: "prepared",
    txId: null,
  });
  assert.equal(createIntent(input()).id, intent.id);
  assert.notEqual(createIntent({ ...input(), walletAddress: "11".repeat(32) }).id, intent.id);
  assert.deepEqual(STATUSES, ["prepared", "submitted", "confirmed"]);
  assert.equal(STATUSES.includes("timeout"), false);
  assert.equal(refuseRedeploy(intent), false);
});

test("the same tx id is idempotent and a different tx id is a duplicate deploy", () => {
  const intent = createIntent(input());
  assert.equal(markSubmitted(intent, "tx-1"), intent);
  assert.equal(intent.status, "submitted");
  assert.equal(intent.txId, "tx-1");
  assert.equal(refuseRedeploy(intent), true);
  markSubmitted(intent, "tx-1");
  assert.equal(intent.status, "submitted");
  assert.equal(intent.txId, "tx-1");
  assert.throws(() => markSubmitted(intent, "tx-2"), (err) => err instanceof Error && err.message === "duplicate-deploy");
  assert.equal(intent.txId, "tx-1");
  assert.equal(intent.status, "submitted");
  assert.equal(intent.id, sha(profile, constructorArgsHash, walletAddress));
});

test("not indexed, including a timeout, stays submitted and does not redeploy", () => {
  const intent = markSubmitted(createIntent(input()), "tx-1");
  resolve(intent, { indexed: false });
  assert.equal(intent.status, "submitted");
  assert.equal(intent.txId, "tx-1");
  assert.equal(intent.indexed, false);
  assert.equal("address" in intent, false);
  assert.equal(refuseRedeploy(intent), true);
  resolve(intent, { indexed: false, timeout: true });
  assert.equal(intent.status, "submitted");
  assert.notEqual(intent.status, "timeout");
  assert.equal(intent.txId, "tx-1");
  assert.equal(refuseRedeploy(intent), true);
  assert.throws(() => markSubmitted(intent, "tx-retry"), (err) => err.message === "duplicate-deploy");
});

test("indexed true confirms the address and no longer refuses", () => {
  const intent = markSubmitted(createIntent(input()), "tx-1");
  resolve(intent, { indexed: true, address });
  assert.equal(intent.status, "confirmed");
  assert.equal(intent.address, address);
  assert.equal(intent.indexed, true);
  assert.equal(intent.txId, "tx-1");
  assert.equal(refuseRedeploy(intent), false);
  markSubmitted(intent, "tx-1");
  assert.equal(intent.status, "confirmed");
  assert.equal(intent.txId, "tx-1");
  resolve(intent, { indexed: false, timeout: true });
  assert.equal(intent.status, "confirmed");
  assert.equal(refuseRedeploy(intent), false);
});

test("the module imports no network stack", () => {
  const src = readFileSync(new URL("./deploy-intent.mjs", import.meta.url), "utf8");
  assert.match(src, /^\/\/ L1 model\./);
  const imports = src.split("\n").filter((line) => line.startsWith("import "));
  assert.deepEqual(imports, ['import { createHash } from "node:crypto";']);
});
