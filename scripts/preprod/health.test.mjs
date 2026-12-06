import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { hostLooksLikePreview, loadConfig } from "./health.mjs";

const script = fileURLToPath(new URL("./health.mjs", import.meta.url));
const fixture = JSON.parse(readFileSync(new URL("./fixtures/preview-indexer.json", import.meta.url), "utf8"));

function run(args = [], env = {}) {
  const childEnv = { ...process.env };
  delete childEnv.PREPROD_INDEXER_URL;
  Object.assign(childEnv, env);
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8", env: childEnv });
}

test("missing PREPROD_INDEXER_URL is not-configured and does not fail", () => {
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /not-configured/);
  assert.match(result.stdout, /"network": "preprod"/);
  assert.match(result.stdout, /"status": "unconfirmed"/);
});

test("--broadcast exits non-zero and does not claim a probe", () => {
  const result = run(["--broadcast"], { PREPROD_INDEXER_URL: "http://127.0.0.1:9/do-not-call" });
  assert.notEqual(result.status, 0);
  assert.match(`${result.stdout}\n${result.stderr}`, /broadcast/i);
  assert.doesNotMatch(result.stdout, /probe-failed|status: ok/);
});

test("a preview fixture URL is rejected when network is preprod", () => {
  assert.equal(fixture.network, "preview");
  assert.equal(fixture.label, "preview");
  assert.equal(hostLooksLikePreview(fixture.indexer), true);
  assert.equal(hostLooksLikePreview(loadConfig().indexer), false);
  assert.notEqual(loadConfig().indexer, fixture.indexer);
  const result = run([], { PREPROD_INDEXER_URL: fixture.indexer });
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /rejected/);
  assert.match(result.stdout, /preview/i);
});
