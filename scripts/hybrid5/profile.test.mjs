import test from "node:test";
import assert from "node:assert/strict";
import { profileFromFile } from "./profile.mjs";

const file = new URL("../../contracts/qvitrn-hybrid-5.compact", import.meta.url);

test("hybrid-5 sft and data ops are spend branches, read from the compact file", () => {
  const profile = profileFromFile(file);
  assert.deepEqual(profile.exportCircuits, ["register", "spend"]);
  for (const op of ["sft-mint", "sft-move", "data-set", "data-move", "nft-mint", "nft-move", "issue", "transfer"]) {
    assert.equal(profile.ops[op], "branch of export circuit spend, not its own circuit");
  }
  assert.equal(profile.ops["sft-mint"].includes("not a circuit on this profile"), false);
});
