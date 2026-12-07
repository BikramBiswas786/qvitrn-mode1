import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { diffPins } from "./dependency-pins.mjs";
import { scanText } from "./secret-scan.mjs";

test("the asset-namespace checker matches the compiled fungible profile", () => {
  const python = spawnSync("python3", ["checker/check-asset-namespace.py"], { encoding: "utf8" });
  assert.equal(python.status, 0, python.stderr);
  const key = spawnSync("python3", ["checker/check-keyof.py"], { encoding: "utf8" });
  assert.equal(key.status, 0, key.stderr);
});

test("secret scan rejects an assigned seed and pins match the manifest", () => {
  assert.ok(scanText("x", 'wallet_seed="00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff"').length > 0);
  assert.deepEqual(scanText("x", "public tx ab".repeat(20)), []);
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const pins = JSON.parse(readFileSync(new URL("../supply/pins.json", import.meta.url), "utf8"));
  assert.deepEqual(diffPins(pkg, pins), []);
});
