import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { ed25519 } from "@noble/curves/ed25519.js";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { pad, view } from "./lib/circuit-session.mjs";

function ensure() {
  if (existsSync(new URL("../managed/hybrid7/contract/index.js", import.meta.url))) return;
  const compiled = spawnSync("compact", ["compile", "--skip-zk", "contracts/qvitrn-hybrid-7.compact", "managed/hybrid7"], { stdio: "inherit" });
  if (compiled.status !== 0) throw new Error("compact compile failed for hybrid-7");
}

ensure();
const hybrid7 = await import("../managed/hybrid7/contract/index.js");

const seed = new Uint8Array(32).fill(9);
const point = ed25519.Point.fromHex(ed25519.getPublicKey(seed));
const pk = { x: point.x, y: point.y };
const secret = pad("h7-secret");
const next = pad("h7-next");
const MAX = 18446744073709551615n;

function sign(message) {
  const raw = ed25519.sign(message, seed);
  const R = ed25519.Point.fromHex(raw.slice(0, 32));
  let s = 0n;
  for (let i = 0; i < 32; i += 1) s |= BigInt(raw[32 + i]) << (8n * BigInt(i));
  return { r: { x: R.x, y: R.y }, s };
}

function open(secretBytes) {
  return (context) => [context.privateState, secretBytes];
}

async function opened(pq, nextSecret) {
  const contract = new hybrid7.Contract({ pqSecret: open(pq), nextSecret: open(nextSecret) });
  const account = hybrid7.pureCircuits.accountOf(pq);
  const init = await contract.initialState(runtime.createConstructorContext({}), pk, account);
  const address = runtime.sampleContractAddress();
  const here = Uint8Array.from(Buffer.from(address, "hex"));
  const ctx = runtime.createCircuitContext({
    circuitId: "register",
    contractAddress: address,
    coinPublicKeyOrZswapState: address,
    contractState: init.currentContractState,
    privateState: init.currentPrivateState ?? {},
  });
  return { contract, here, account, ctx };
}

function intent(session, account, asset, token, previous, recipient, data, op, amount, nextKey) {
  return hybrid7.pureCircuits.intentOf(
    pad("midnight-preview"),
    session.here,
    account,
    asset,
    token,
    previous,
    recipient,
    data,
    op,
    hybrid7.pureCircuits.wordOf(amount),
    previous,
    nextKey,
    pad("ed25519"),
  );
}

test("hybrid-7 circuit: overflow, wrong secret, and a holder exit", async () => {
  const session = await opened(secret, next);
  assert.equal(view(hybrid7.ledger, session.ctx).profileVersion, 1n);
  const key = hybrid7.pureCircuits.keyOf(session.here, session.account, secret);
  const message = hybrid7.pureCircuits.registerMessage(session.here, session.account, key);
  const registered = await session.contract.circuits.register(session.ctx, session.account, key, sign(message), pk);

  await assert.rejects(
    () => new hybrid7.Contract({ pqSecret: open(pad("other")), nextSecret: open(next) }).circuits.register(
      session.ctx, session.account, key, sign(message), pk,
    ),
    /account id|pq rejected|already registered/,
  );

  const chain = pad("midnight-preview");
  const empty = pad("");
  const scheme = pad("ed25519");
  const mintKey = hybrid7.pureCircuits.keyOf(session.here, session.account, next);
  const cursor0 = pad("cursor-0");
  const minted = await new hybrid7.Contract({ pqSecret: open(secret), nextSecret: open(next) }).circuits.spend(
    registered.context, chain, session.here, session.account, pad("fungible"), empty, empty, empty, pad("issue"), MAX, mintKey, scheme,
    sign(intent(session, session.account, pad("fungible"), empty, cursor0, empty, empty, pad("issue"), MAX, mintKey)),
    pk,
  );
  const after = pad("h7-after");
  const overflowKey = hybrid7.pureCircuits.keyOf(session.here, session.account, after);
  const cursor1 = view(hybrid7.ledger, minted.context).cursor.lookup(session.account);
  await assert.rejects(
    () => new hybrid7.Contract({ pqSecret: open(next), nextSecret: open(after) }).circuits.spend(
      minted.context, chain, session.here, session.account, pad("fungible"), empty, empty, empty, pad("issue"), 1n, overflowKey, scheme,
      sign(intent(session, session.account, pad("fungible"), empty, cursor1, empty, empty, pad("issue"), 1n, overflowKey)),
      pk,
    ),
    /overflow|greater than 18446744073709551615/,
  );

  const destination = pad("dest-contract");
  const commitment = pad("dest-commit");
  const exitIntent = hybrid7.pureCircuits.intentOf(
    chain, session.here, session.account, pad("fungible"), empty, cursor1, commitment, destination,
    pad("exit"), hybrid7.pureCircuits.wordOf(0n), cursor1, overflowKey, scheme,
  );
  await assert.rejects(
    () => new hybrid7.Contract({ pqSecret: open(next), nextSecret: open(after) }).circuits.exit(
      minted.context, chain, session.here, session.account, destination, session.account, pad("fungible"), empty, overflowKey, scheme,
      sign(exitIntent), pk,
    ),
    /same account/,
  );
  const left = await new hybrid7.Contract({ pqSecret: open(next), nextSecret: open(after) }).circuits.exit(
    minted.context, chain, session.here, session.account, destination, commitment, pad("fungible"), empty, overflowKey, scheme,
    sign(exitIntent), pk,
  );
  assert.equal(view(hybrid7.ledger, left.context).balances.lookup(session.account), 0n);
  const receipt = hybrid7.pureCircuits.exitReceiptId(session.account, destination, commitment, pad("fungible"), empty);
  assert.equal(Buffer.from(view(hybrid7.ledger, left.context).exitReceipt.lookup(receipt)).toString("hex"), Buffer.from(exitIntent).toString("hex"));
  assert.equal(view(hybrid7.ledger, left.context).reserved.size(), 0n);
  assert.equal(view(hybrid7.ledger, left.context).sigKeyHash.size(), 0n);
});
