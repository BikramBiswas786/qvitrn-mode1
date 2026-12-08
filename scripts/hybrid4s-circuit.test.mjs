import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { ed25519 } from "@noble/curves/ed25519.js";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { pad, view } from "./lib/circuit-session.mjs";

function ensure(contract, out) {
  if (existsSync(new URL(`../managed/${out}/contract/index.js`, import.meta.url))) return;
  const compiled = spawnSync("compact", ["compile", "--skip-zk", contract, `managed/${out}`], { stdio: "inherit" });
  if (compiled.status !== 0) throw new Error(`compact compile failed for ${contract}`);
}

ensure("contracts/qvitrn-hybrid-4s.compact", "hybrid4s");
ensure("contracts/qvitrn-hybrid-5.compact", "hybrid5");

const hybrid4s = await import("../managed/hybrid4s/contract/index.js");
const hybrid5 = await import("../managed/hybrid5/contract/index.js");

const seed = new Uint8Array(32).fill(7);
const point = ed25519.Point.fromHex(ed25519.getPublicKey(seed));
const pk = { x: point.x, y: point.y };
const secret = pad("holder-secret");
const next = pad("holder-next");

function sign(message) {
  const raw = ed25519.sign(message, seed);
  const R = ed25519.Point.fromHex(raw.slice(0, 32));
  let s = 0n;
  for (let i = 0; i < 32; i += 1) s |= BigInt(raw[32 + i]) << (8n * BigInt(i));
  return { r: { x: R.x, y: R.y }, s };
}

function bytesOf(hex) {
  return Uint8Array.from(Buffer.from(hex, "hex"));
}

test("hybrid-5 accountOf matches hybrid-4s for the same secret", () => {
  const a = hybrid4s.pureCircuits.accountOf(secret);
  const b = hybrid5.pureCircuits.accountOf(secret);
  assert.deepEqual(a, b);
  assert.notDeepEqual(hybrid4s.pureCircuits.keyOf(pad("c"), a, secret), hybrid5.pureCircuits.keyOf(pad("c"), b, secret));
});

function open(secretBytes) {
  return (context) => [context.privateState, secretBytes];
}

async function opened(pq, nextSecret) {
  const contract = new hybrid4s.Contract({ pqSecret: open(pq), nextSecret: open(nextSecret) });
  const account = hybrid4s.pureCircuits.accountOf(pq);
  const init = await contract.initialState(runtime.createConstructorContext({}), pk, account);
  const address = runtime.sampleContractAddress();
  const here = bytesOf(address);
  const ctx = runtime.createCircuitContext({
    circuitId: "register",
    contractAddress: address,
    coinPublicKeyOrZswapState: address,
    contractState: init.currentContractState,
    privateState: init.currentPrivateState ?? {},
  });
  return { contract, here, account, ctx };
}

test("hybrid-4s register rejects a secret that does not open the account", async () => {
  const session = await opened(pad("other-secret"), next);
  const key = hybrid4s.pureCircuits.keyOf(session.here, session.account, secret);
  const message = hybrid4s.pureCircuits.registerMessage(session.here, session.account, key);
  await assert.rejects(
    () => session.contract.circuits.register(session.ctx, session.account, key, sign(message), pk),
    /account id|pq rejected/,
  );
});

test("hybrid-4s register accepts the opening secret and then rejects a second register", async () => {
  const session = await opened(secret, next);
  const key = hybrid4s.pureCircuits.keyOf(session.here, session.account, secret);
  const message = hybrid4s.pureCircuits.registerMessage(session.here, session.account, key);
  const registered = await session.contract.circuits.register(session.ctx, session.account, key, sign(message), pk);
  assert.ok(registered.context);
  await assert.rejects(
    () => session.contract.circuits.register(registered.context, session.account, key, sign(message), pk),
    /already registered/,
  );
});

test("hybrid-4s spend rejects a reused next key and an overflowing issue", async () => {
  const session = await opened(secret, secret);
  const key = hybrid4s.pureCircuits.keyOf(session.here, session.account, secret);
  const message = hybrid4s.pureCircuits.registerMessage(session.here, session.account, key);
  const registered = await session.contract.circuits.register(session.ctx, session.account, key, sign(message), pk);
  const reused = hybrid4s.pureCircuits.keyOf(session.here, session.account, secret);
  const chain = pad("preview");
  const asset = pad("fungible");
  const empty = pad("");
  const cursor = pad("cursor-0");
  const intent = hybrid4s.pureCircuits.intentOf(
    chain,
    session.here,
    session.account,
    asset,
    empty,
    cursor,
    empty,
    empty,
    pad("issue"),
    hybrid4s.pureCircuits.wordOf(1n),
    cursor,
    reused,
  );
  await assert.rejects(
    () => session.contract.circuits.spend(
      registered.context,
      chain,
      session.here,
      session.account,
      asset,
      empty,
      empty,
      empty,
      pad("issue"),
      1n,
      reused,
      sign(intent),
      pk,
    ),
    /reused key/,
  );

  const fresh = await opened(secret, next);
  const openKey = hybrid4s.pureCircuits.keyOf(fresh.here, fresh.account, secret);
  const openMessage = hybrid4s.pureCircuits.registerMessage(fresh.here, fresh.account, openKey);
  const ready = await fresh.contract.circuits.register(fresh.ctx, fresh.account, openKey, sign(openMessage), pk);
  const nextKey = hybrid4s.pureCircuits.keyOf(fresh.here, fresh.account, next);
  const max = (1n << 64n) - 1n;
  const firstIntent = hybrid4s.pureCircuits.intentOf(
    chain, fresh.here, fresh.account, asset, empty, cursor, empty, empty, pad("issue"),
    hybrid4s.pureCircuits.wordOf(max), cursor, nextKey,
  );
  const issued = await fresh.contract.circuits.spend(
    ready.context, chain, fresh.here, fresh.account, asset, empty, empty, empty, pad("issue"), max, nextKey, sign(firstIntent), pk,
  );
  const cursorNow = view(hybrid4s.ledger, issued.context).cursor.lookup(fresh.account);
  const rotated = hybrid4s.pureCircuits.keyOf(fresh.here, fresh.account, secret);
  const overflowIntent = hybrid4s.pureCircuits.intentOf(
    chain, fresh.here, fresh.account, asset, empty, cursorNow, empty, empty, pad("issue"),
    hybrid4s.pureCircuits.wordOf(1n), cursorNow, rotated,
  );
  const overflowContract = new hybrid4s.Contract({ pqSecret: open(next), nextSecret: open(secret) });
  await assert.rejects(
    () => overflowContract.circuits.spend(
      issued.context, chain, fresh.here, fresh.account, asset, empty, empty, empty, pad("issue"), 1n, rotated, sign(overflowIntent), pk,
    ),
    /overflow|greater than/,
  );
});
