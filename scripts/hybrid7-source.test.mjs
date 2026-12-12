import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

const hybrid7 = readFileSync(new URL("../contracts/qvitrn-hybrid-7.compact", import.meta.url), "utf8");
const hybrid6 = readFileSync(new URL("../contracts/qvitrn-hybrid-6.compact", import.meta.url), "utf8");

const LAYOUT = `qvitrn-hybrid-7-layout-v1
profileVersion:Uint<64>
keyHash:Map<Bytes<32>,Bytes<32>>
edPk:Map<Bytes<32>,Curve25519Point>
schemeOf:Map<Bytes<32>,Bytes<32>>
sigKeyHash:Map<Bytes<32>,Bytes<32>>
cursor:Map<Bytes<32>,Bytes<32>>
balances:Map<Bytes<32>,Uint<64>>
nfts:Map<Bytes<32>,Bytes<32>>
lots:Map<Bytes<32>,Uint<64>>
records:Map<Bytes<32>,Bytes<32>>
recordOwners:Map<Bytes<32>,Bytes<32>>
exitReceipt:Map<Bytes<32>,Bytes<32>>
accountExit:Map<Bytes<32>,Bytes<32>>
reserved:Map<Bytes<32>,Bytes<32>>
minterPk:Curve25519Point
minterAccount:Bytes<32>
`;

export const HYBRID7_LAYOUT_SHA256 = createHash("sha256").update(LAYOUT).digest("hex");

function branch(source, op) {
  const start = source.indexOf(`if (opPublic == ${op})`);
  const end = source.indexOf("if (opPublic ==", start + 10);
  return source.slice(start, end === -1 ? source.length : end);
}

test("hybrid-7 keeps the account-id formula and does not edit hybrid-6", () => {
  assert.equal(HYBRID7_LAYOUT_SHA256, "45e66db3f9ea1e611e57b2839578f138d79060af3dcefe3d31f09aa9640354b1");
  assert.match(hybrid7, /qvitrn-account-seed4/);
  assert.match(hybrid7, /qvitrn-account4/);
  assert.match(hybrid7, /qvitrn-hybrid-key7/);
  assert.match(hybrid7, /qvitrn-hybrid-reg7/);
  assert.match(hybrid7, /pad\(32, "qvitrn-hybrid-7"\)/);
  assert.doesNotMatch(hybrid7, /58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df/);
  assert.match(hybrid6, /qvitrn-hybrid-key6/);
  assert.doesNotMatch(hybrid6, /qvitrn-hybrid-key7/);
  assert.match(hybrid7, /cursor\.insert\(accountPublic, disclose\(intent\)\)/);
  assert.match(hybrid7, /no mlDsa65Verify/);
  assert.match(hybrid7, /ed25519Verify/);
});

test("hybrid-7 spend keeps the hybrid-6 guards", () => {
  for (const op of ["nftMove", "sftMove", "dataMove", "transfer"]) {
    assert.match(branch(hybrid7, op), /recipientPublic != accountPublic, "same account"/);
  }
  assert.match(branch(hybrid7, "dataSet"), /accountPublic == minterAccount, "not minter"/);
  assert.match(branch(hybrid7, "issue"), /held \+ amountPublic >= held, "overflow"/);
  assert.match(branch(hybrid7, "transfer"), /dest \+ amountPublic >= dest, "overflow"/);
  assert.match(hybrid7, /accountOf\(pqSecret\(\)\) == accountPublic, "account id"/);
  assert.match(hybrid7, /assert\(pk == minterPk, "minter key"\)/);
});

test("reserved and sigKeyHash are layout only", () => {
  assert.doesNotMatch(hybrid7, /reserved\.insert/);
  assert.doesNotMatch(hybrid7, /sigKeyHash\.insert/);
  assert.match(hybrid7, /export ledger reserved/);
  assert.match(hybrid7, /export ledger sigKeyHash/);
  assert.match(hybrid7, /profileVersion = 1/);
});

test("exit is holder-signed and has no issuer branch", () => {
  const start = hybrid7.indexOf("export circuit exit(");
  assert.notEqual(start, -1);
  const body = hybrid7.slice(start);
  assert.match(body, /keyOf\(here, accountPublic, pqSecret\(\)\) == current, "pq rejected"/);
  assert.match(body, /Ed25519 rejected/);
  assert.match(body, /commitmentPublic != accountPublic, "same account"/);
  assert.match(body, /exitReceipt\.insert/);
  assert.doesNotMatch(body, /minterAccount/);
  assert.doesNotMatch(body, /minterPk/);
});
