import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { ed25519 } from "@noble/curves/ed25519.js";
import { keccak_256 } from "@noble/hashes/sha3.js";
import * as runtime from "@midnight-ntwrk/compact-runtime";
import { ContractOperation, ContractState } from "@midnightntwrk/onchain-runtime-v4";

import { COMPACT_SKIP, hasCompact, skipUnless } from "./lib/tools.mjs";

const targets = [
  ["contracts/qvitrn-exit-book.compact", "managed/exit-book"],
  ["contracts/qvitrn-exit-link.compact", "managed/exit-link"],
  ["contracts/qvitrn-spend-pin.compact", "managed/spend-pin"],
];
const allBuilt = targets.every(([, out]) => existsSync(new URL(`../${out}/contract/index.js`, import.meta.url)));
const skip = allBuilt ? false : skipUnless(hasCompact, COMPACT_SKIP);

function compile(source, out) {
  if (existsSync(new URL(`../${out}/contract/index.js`, import.meta.url))) return;
  const compiled = spawnSync("compact", ["compile", source, out], { stdio: "inherit" });
  assert.equal(compiled.status, 0, `${source} did not compile`);
}

if (!skip) {
  for (const [source, out] of targets) compile(source, out);
}

const book = skip ? null : await import("../managed/exit-book/contract/index.js");
const link = skip ? null : await import("../managed/exit-link/contract/index.js");
const pin = skip ? null : await import("../managed/spend-pin/contract/index.js");

function pad(text) {
  const out = new Uint8Array(32);
  out.set(new TextEncoder().encode(text));
  return out;
}

const seed = new Uint8Array(32).fill(4);
const point = ed25519.Point.fromHex(ed25519.getPublicKey(seed));
const pk = { x: point.x, y: point.y };

function sign(message) {
  const raw = ed25519.sign(message, seed);
  const R = ed25519.Point.fromHex(raw.slice(0, 32));
  let s = 0n;
  for (let i = 0; i < 32; i += 1) s |= BigInt(raw[i + 32]) << (8n * BigInt(i));
  return { r: { x: R.x, y: R.y }, s };
}

function context(state, address, extra = {}) {
  return runtime.createCircuitContext({
    circuitId: "record",
    contractAddress: address,
    coinPublicKeyOrZswapState: address,
    contractState: state,
    privateState: {},
    parentBlockHash: "00".repeat(32),
    ...extra,
  });
}

test("the link recomputes the hybrid-7 exit receipt id", { skip }, () => {
  const fields = [pad("acct"), pad("dest"), pad("commit"), pad("fungible"), pad("token")];
  const fromCircuit = link.pureCircuits.admitId(...fields);
  const local = keccak_256(Buffer.concat([pad("qvitrn-hybrid-exit7"), ...fields]));
  assert.equal(Buffer.from(fromCircuit).toString("hex"), Buffer.from(local).toString("hex"));
});

test("admitFrom reads the receipt from the other contract", { skip }, async () => {
  const bookContract = new book.Contract({});
  const linkContract = new link.Contract({});
  const bookInit = await bookContract.initialState(runtime.createConstructorContext({}));
  const bookState = bookInit.currentContractState;
  for (const name of ["record", "stored"]) {
    const op = new ContractOperation();
    op.verifierKey = readFileSync(new URL(`../managed/exit-book/keys/${name}.verifier`, import.meta.url));
    bookState.setOperation(name, op);
  }
  const linkInit = await linkContract.initialState(runtime.createConstructorContext({}));
  const bookAddress = runtime.sampleContractAddress();
  const linkAddress = runtime.sampleContractAddress();
  const account = pad("holder");
  const destination = pad("exit-1");
  const commitment = pad("next-key");
  const asset = pad("fungible");
  const token = pad("");
  const receipt = link.pureCircuits.admitId(account, destination, commitment, asset, token);

  const recorded = await bookContract.circuits.record(
    context(bookState, bookAddress),
    receipt,
    receipt,
  );
  const deployed = ContractState.deserialize(bookState.serialize());
  deployed.data = recorded.context.queryContexts[bookAddress].state;

  const crossContract = {
    stateProvider: {
      async getContractState(_block, address) {
        return address === bookAddress ? deployed : undefined;
      },
    },
    moduleProvider: {
      resolve(address) {
        if (address !== bookAddress) return undefined;
        return async () => book;
      },
    },
  };
  const admitted = await linkContract.circuits.admitFrom(
    context(linkInit.currentContractState, linkAddress, { crossContract }),
    { bytes: runtime.encodeContractAddress(bookAddress) },
    account,
    destination,
    commitment,
    asset,
    token,
  );
  assert.equal(link.ledger(admitted.context.queryContexts[linkAddress].state).admitted.lookup(account).length, 32);

  await assert.rejects(
    () => linkContract.circuits.admitFrom(
      context(linkInit.currentContractState, linkAddress, { crossContract }),
      { bytes: runtime.encodeContractAddress(bookAddress) },
      pad("other"),
      destination,
      commitment,
      asset,
      token,
    ),
    /no receipt|receipt/,
  );
});

test("a spend pin refuses a bad Ed25519 signature and a bad preimage", { skip }, async () => {
  const secret = pad("pin-secret");
  const open = (context) => [context.privateState, secret];
  const contract = new pin.Contract({ pqSecret: open });
  const init = await contract.initialState(runtime.createConstructorContext({}));
  const address = runtime.sampleContractAddress();
  const here = Uint8Array.from(Buffer.from(address, "hex"));
  const account = pad("pin-account");
  let ctx = context(init.currentContractState, address);
  const key = pin.pureCircuits.keyOf(here, account, secret);
  const registered = await contract.circuits.register(ctx, account, key);
  ctx = registered.context;
  const message = pin.pureCircuits.spendMessage(here, account, 1n);
  const spent = await contract.circuits.spend(ctx, account, 1n, sign(message), pk);
  assert.ok(spent.result);

  await assert.rejects(
    () => contract.circuits.spend(ctx, account, 2n, sign(message), pk),
    /signature/,
  );
  const other = new pin.Contract({ pqSecret: (context) => [context.privateState, pad("other")] });
  await assert.rejects(
    () => other.circuits.spend(ctx, account, 1n, sign(message), pk),
    /auth/,
  );
});
