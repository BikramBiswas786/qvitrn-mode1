import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { pad, start, view, witness } from "./lib/circuit-session.mjs";

function ensure(contract, out) {
  if (existsSync(new URL(`../managed/${out}/contract/index.js`, import.meta.url))) return;
  const compiled = spawnSync("compact", ["compile", "--skip-zk", contract, `managed/${out}`], { stdio: "inherit" });
  if (compiled.status !== 0) throw new Error(`compact compile failed for ${contract}`);
}

ensure("contracts/qvitrn-fungible-1.compact", "fungible1");
ensure("contracts/qvitrn-nft-1.compact", "nft1");
ensure("contracts/qvitrn-token-1.compact", "token1");

const fungible = await import("../managed/fungible1/contract/index.js");
const nft = await import("../managed/nft1/contract/index.js");
const token1 = await import("../managed/token1/contract/index.js");
const MAX = (1n << 64n) - 1n;

test("profiles and contracts do not share a key commitment", () => {
  const contractId = pad("contract");
  const other = pad("other-contract");
  const account = pad("account-a");
  const secret = pad("secret");
  const mode1 = token1.pureCircuits.keyOf(contractId, account, secret);
  const fungibleKey = fungible.pureCircuits.keyOf(contractId, account, secret);
  const nftKey = nft.pureCircuits.keyOf(contractId, account, secret);
  assert.notEqual(Buffer.from(mode1).toString("hex"), Buffer.from(fungibleKey).toString("hex"));
  assert.notEqual(Buffer.from(fungibleKey).toString("hex"), Buffer.from(nftKey).toString("hex"));
  assert.notEqual(
    Buffer.from(fungible.pureCircuits.keyOf(contractId, account, secret)).toString("hex"),
    Buffer.from(fungible.pureCircuits.keyOf(other, account, secret)).toString("hex"),
  );
  assert.notEqual(
    Buffer.from(fungible.pureCircuits.assetId(pad("alpha"))).toString("hex"),
    Buffer.from(fungible.pureCircuits.assetId(pad("beta"))).toString("hex"),
  );
});

test("a reordered or duplicate fungible nonce fails before the balance changes", async () => {
  const secret = pad("fungible-secret");
  const witnesses = { minterSecret: witness(secret), holderSecret: witness(secret) };
  const session = await start(fungible.Contract, witnesses, [pad("qvitrn-fungible-1"), 1n, pad("issuer-a"), pad("minter-a")]);
  const key = fungible.pureCircuits.keyOf(session.self, pad("minter-a"), secret);
  let ctx = (await session.contract.circuits.register(session.ctx, pad("minter-a"), key)).context;
  const book = () => fungible.ledger(Object.values(ctx.queryContexts)[0].state);
  await assert.rejects(() => session.contract.circuits.issue(ctx, pad("alpha"), 1n, 5n, pad("state-0"), 1n), /replay/);
  assert.equal(book().issued.isEmpty(), true);
  ctx = (await session.contract.circuits.issue(ctx, pad("alpha"), 1n, 5n, pad("state-0"), 0n)).context;
  const issued = book().issued.lookup(fungible.pureCircuits.assetId(pad("alpha")));
  await assert.rejects(() => session.contract.circuits.issue(ctx, pad("alpha"), 1n, 5n, pad("state-0"), 0n), /replay|stale/);
  assert.equal(book().issued.lookup(fungible.pureCircuits.assetId(pad("alpha"))), issued);
  assert.throws(() => fungible.pureCircuits.checkedAdd(MAX, 1n), /overflow|greater than/);
  assert.equal(fungible.pureCircuits.checkedAdd(MAX - 1n, 1n), MAX);
  void view;
});
