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

ensure("contracts/qvitrn-hybrid-6.compact", "hybrid6");
const hybrid6 = await import("../managed/hybrid6/contract/index.js");

const seed = new Uint8Array(32).fill(9);
const point = ed25519.Point.fromHex(ed25519.getPublicKey(seed));
const pk = { x: point.x, y: point.y };
const secret = pad("h6-secret");
const next = pad("h6-next");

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
  const contract = new hybrid6.Contract({ pqSecret: open(pq), nextSecret: open(nextSecret) });
  const account = hybrid6.pureCircuits.accountOf(pq);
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
  return hybrid6.pureCircuits.intentOf(
    pad("midnight-preview"),
    session.here,
    account,
    asset,
    token,
    previous,
    recipient,
    data,
    op,
    hybrid6.pureCircuits.wordOf(amount),
    previous,
    nextKey,
    pad("ed25519"),
  );
}

test("hybrid-6 circuit refuses a move to the same account", async () => {
  const session = await opened(secret, next);
  const key = hybrid6.pureCircuits.keyOf(session.here, session.account, secret);
  const message = hybrid6.pureCircuits.registerMessage(session.here, session.account, key);
  const registered = await session.contract.circuits.register(session.ctx, session.account, key, sign(message), pk);
  const chain = pad("midnight-preview");
  const empty = pad("");
  const token = pad("lot-1");
  const scheme = pad("ed25519");
  let current = secret;
  let upcoming = next;
  let ctx = registered.context;

  const mintKey = hybrid6.pureCircuits.keyOf(session.here, session.account, upcoming);
  const cursor0 = pad("cursor-0");
  const minted = await new hybrid6.Contract({ pqSecret: open(current), nextSecret: open(upcoming) }).circuits.spend(
    ctx, chain, session.here, session.account, pad("sft"), token, empty, empty, pad("sft-mint"), 7n, mintKey, scheme,
    sign(intent(session, session.account, pad("sft"), token, cursor0, empty, empty, pad("sft-mint"), 7n, mintKey)),
    pk,
  );
  ctx = minted.context;
  current = upcoming;
  upcoming = pad("h6-after-mint");

  const moveKey = hybrid6.pureCircuits.keyOf(session.here, session.account, upcoming);
  const afterMint = view(hybrid6.ledger, ctx).cursor.lookup(session.account);
  await assert.rejects(
    () => new hybrid6.Contract({ pqSecret: open(current), nextSecret: open(upcoming) }).circuits.spend(
      ctx, chain, session.here, session.account, pad("sft"), token, session.account, empty, pad("sft-move"), 3n, moveKey, scheme,
      sign(intent(session, session.account, pad("sft"), token, afterMint, session.account, empty, pad("sft-move"), 3n, moveKey)),
      pk,
    ),
    /same account/,
  );
});
