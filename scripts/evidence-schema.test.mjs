import test from "node:test";
import assert from "node:assert/strict";
import { evidenceDir, validateSet } from "./evidence-schema.mjs";

const tx = "ab".repeat(32);

function row(over = {}) {
  return {
    profile: "qvitrn-fungible-1",
    verifierVersion: 1,
    network: "preview",
    assetDomain: "qvitrn-fungible-1-asset",
    nonce: 1,
    stateBefore: "state-0",
    stateAfter: "state-1",
    proofStatus: "verified",
    live: false,
    tx,
    contract: "cc".repeat(32),
    identity: { kind: "fungible" },
    ...over,
  };
}

test("preview and preprod stay separate, and compile-only or secret fields are refused", () => {
  assert.equal(evidenceDir("preview"), "evidence/schema/preview");
  assert.equal(evidenceDir("preprod"), "evidence/schema/preprod");
  assert.notEqual(evidenceDir("preview"), evidenceDir("preprod"));
  assert.deepEqual(validateSet([row()], "preview", "cc".repeat(32)), []);
  assert.ok(validateSet([row()], "preprod", "cc".repeat(32)).some((line) => line.includes("labeled preview")));
  assert.ok(validateSet([row({ proofStatus: "compile-only" })], "preview").some((line) => line.includes("compile-only")));
  assert.ok(validateSet([row({ secret: "11" })], "preview").some((line) => line.includes("secret")));
  assert.ok(validateSet([row({ stateAfter: "state-0" })], "preview").some((line) => line.includes("state")));
  assert.ok(validateSet([row(), row()], "preview").some((line) => line.includes("duplicate nonce")));
  assert.ok(validateSet([row({ contract: "dd".repeat(32) })], "preview", "cc".repeat(32)).some((line) => line.includes("wrong contract")));
  assert.ok(validateSet([row({ identity: { kind: "nft" } })], "preview").some((line) => line.includes("nft")));
});
