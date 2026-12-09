// Local circuit refusals for the deployed hybrid-5 source.
// These run in compact-runtime before any proof is built. A refusal here is L3,
// not a chain result. No wallet seed, preimage, or signing key is read.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { ed25519 } from "@noble/curves/ed25519.js";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { pad, view } from "../lib/circuit-session.mjs";

function ensure() {
  if (existsSync(new URL("../../managed/hybrid5/contract/index.js", import.meta.url))) return;
  const compiled = spawnSync("compact", ["compile", "--skip-zk", "contracts/qvitrn-hybrid-5.compact", "managed/hybrid5"], { stdio: "inherit" });
  if (compiled.status !== 0) throw new Error("compact compile failed for hybrid-5");
}

ensure();
const hybrid5 = await import("../../managed/hybrid5/contract/index.js");

const seed = new Uint8Array(32).fill(7);
const point = ed25519.Point.fromHex(ed25519.getPublicKey(seed));
const pk = { x: point.x, y: point.y };
const secret = pad("holder-secret");
const next = pad("holder-next");
const other = pad("other-secret");
const chain = pad("midnight-preview");
const fungible = pad("fungible");
const empty = pad("");
const cursor0 = pad("cursor-0");
const issue = pad("issue");
const scheme = pad("ed25519");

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

function open(secretBytes) {
  return (context) => [context.privateState, secretBytes];
}

async function opened(pq, nextSecret) {
  const contract = new hybrid5.Contract({ pqSecret: open(pq), nextSecret: open(nextSecret) });
  const account = hybrid5.pureCircuits.accountOf(pq);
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

async function observed(label, fn) {
  try {
    await fn();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(`OBSERVED ${label} ${message.split("\n")[0].slice(0, 240)}`);
    return message;
  }
  throw new Error(`${label} produced a result; no proof was expected`);
}

function intentFor(here, account, previous, amount, nextKey) {
  return hybrid5.pureCircuits.intentOf(
    chain,
    here,
    account,
    fungible,
    empty,
    previous,
    empty,
    empty,
    issue,
    hybrid5.pureCircuits.wordOf(amount),
    previous,
    nextKey,
    scheme,
  );
}

async function registered(pq, nextSecret) {
  const session = await opened(pq, nextSecret);
  const key = hybrid5.pureCircuits.keyOf(session.here, session.account, pq);
  const message = hybrid5.pureCircuits.registerMessage(session.here, session.account, key);
  const registeredState = await session.contract.circuits.register(session.ctx, session.account, key, sign(message), pk);
  return { ...session, ctx: registeredState.context, key };
}

test("hybrid-5 register rejects a wrong secret", async () => {
  const session = await opened(other, next);
  const key = hybrid5.pureCircuits.keyOf(session.here, session.account, secret);
  const message = hybrid5.pureCircuits.registerMessage(session.here, session.account, key);
  const messageText = await observed("wrong-secret-register", () =>
    session.contract.circuits.register(session.ctx, session.account, key, sign(message), pk),
  );
  assert.match(messageText, /account id|pq rejected/);
});

test("hybrid-5 register rejects a different secret for an already registered account", async () => {
  const session = await registered(secret, next);
  const intruder = new hybrid5.Contract({ pqSecret: open(other), nextSecret: open(next) });
  const key = hybrid5.pureCircuits.keyOf(session.here, session.account, other);
  const message = hybrid5.pureCircuits.registerMessage(session.here, session.account, key);
  const messageText = await observed("different-secret-registered-account", () =>
    intruder.circuits.register(session.ctx, session.account, key, sign(message), pk),
  );
  assert.match(messageText, /account id|already registered/);
});

test("hybrid-5 spend rejects a reused next key", async () => {
  const session = await registered(secret, secret);
  const reused = hybrid5.pureCircuits.keyOf(session.here, session.account, secret);
  const intent = intentFor(session.here, session.account, cursor0, 1n, reused);
  const messageText = await observed("reused-next-key", () =>
    session.contract.circuits.spend(
      session.ctx,
      chain,
      session.here,
      session.account,
      fungible,
      empty,
      empty,
      empty,
      issue,
      1n,
      reused,
      scheme,
      sign(intent),
      pk,
    ),
  );
  assert.match(messageText, /reused key/);
});

test("hybrid-5 spend rejects a signature over a stale previous cursor", async () => {
  const session = await registered(secret, next);
  const nextKey = hybrid5.pureCircuits.keyOf(session.here, session.account, next);
  const firstIntent = intentFor(session.here, session.account, cursor0, 1n, nextKey);
  const issued = await session.contract.circuits.spend(
    session.ctx,
    chain,
    session.here,
    session.account,
    fungible,
    empty,
    empty,
    empty,
    issue,
    1n,
    nextKey,
    scheme,
    sign(firstIntent),
    pk,
  );
  const cursorNow = view(hybrid5.ledger, issued.context).cursor.lookup(session.account);
  assert.notDeepEqual(cursorNow, cursor0);
  const rotated = hybrid5.pureCircuits.keyOf(session.here, session.account, secret);
  const staleIntent = intentFor(session.here, session.account, cursor0, 1n, rotated);
  const moved = new hybrid5.Contract({ pqSecret: open(next), nextSecret: open(secret) });
  const messageText = await observed("stale-previous", () =>
    moved.circuits.spend(
      issued.context,
      chain,
      session.here,
      session.account,
      fungible,
      empty,
      empty,
      empty,
      issue,
      1n,
      rotated,
      scheme,
      sign(staleIntent),
      pk,
    ),
  );
  assert.match(messageText, /Ed25519 rejected/);
});

test("hybrid-5 spend rejects an issue of 2^64-1 once any balance is held", async () => {
  const session = await registered(secret, next);
  const nextKey = hybrid5.pureCircuits.keyOf(session.here, session.account, next);
  const firstIntent = intentFor(session.here, session.account, cursor0, 1n, nextKey);
  const issued = await session.contract.circuits.spend(
    session.ctx,
    chain,
    session.here,
    session.account,
    fungible,
    empty,
    empty,
    empty,
    issue,
    1n,
    nextKey,
    scheme,
    sign(firstIntent),
    pk,
  );
  const cursorNow = view(hybrid5.ledger, issued.context).cursor.lookup(session.account);
  const rotated = hybrid5.pureCircuits.keyOf(session.here, session.account, secret);
  const max = (1n << 64n) - 1n;
  const overflowIntent = intentFor(session.here, session.account, cursorNow, max, rotated);
  const moved = new hybrid5.Contract({ pqSecret: open(next), nextSecret: open(secret) });
  const messageText = await observed("overflow-uint64", () =>
    moved.circuits.spend(
      issued.context,
      chain,
      session.here,
      session.account,
      fungible,
      empty,
      empty,
      empty,
      issue,
      max,
      rotated,
      scheme,
      sign(overflowIntent),
      pk,
    ),
  );
  assert.match(messageText, /overflow|greater than/);
});
