import test from "node:test";
import assert from "node:assert/strict";
import { assertPreprodTarget } from "./qualify.mjs";

test("Preprod refuses a missing credential, a Preview endpoint, and mainnet", () => {
  assert.equal(assertPreprodTarget({}).ok, false);
  assert.match(assertPreprodTarget({}).blocker, /no Preprod indexer credential/);
  assert.match(
    assertPreprodTarget({ indexer: "https://indexer.preview.midnight.network", rpc: "wss://rpc.preprod.midnight.network", wallet: "x" }).blocker,
    /Preview/,
  );
  assert.match(
    assertPreprodTarget({ indexer: "https://indexer.mainnet.midnight.network", rpc: "wss://rpc.mainnet.midnight.network", wallet: "x" }).blocker,
    /mainnet/,
  );
  const unnamed = assertPreprodTarget({ indexer: "https://indexer.example", rpc: "wss://rpc.example", wallet: "x" });
  assert.equal(unnamed.ok, false);
  assert.match(unnamed.blocker, /not preprod/);
});
