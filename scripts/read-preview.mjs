// Read-only check of the deployed Preview contracts through the public indexer.
// It sends no transaction, needs no wallet and no secret, and does not touch a proof server.
import { createHash } from "node:crypto";
import { ContractState } from "@midnightntwrk/ledger-v9";

const INDEXER = process.env.INDEXER_URL || "https://indexer.preview.midnight.network/api/v4/graphql";
export const CONTRACTS = {
  mode1: "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c",
  mode2: "7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2",
  grade2: "8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a",
};
// Field order of the Mode 1 and Mode 2 ledgers (qvitrn-hybrid-3.compact and qvitrn-rev-3.compact).
const ACCOUNT_FIELDS = ["keyHash", "edPk", "nonceOf", "stateOf", "balances", "nfts", "lots", "records", "recordOwners", "minter", "minterPk"];

async function read(address) {
  const response = await fetch(INDEXER, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: "query($a: HexEncoded!) { contract(address: $a) { address state maintenanceAuthority { threshold counter committee { kind } } } }",
      variables: { a: address },
    }),
  });
  if (!response.ok) throw new Error(`indexer HTTP ${response.status}`);
  const body = await response.json();
  const contract = body.data?.contract;
  if (!contract?.state) throw new Error(`no state for ${address}`);
  return contract;
}

const nameOf = (bytes) => {
  const end = bytes.indexOf(0);
  return new TextDecoder().decode(end === -1 ? bytes : bytes.subarray(0, end));
};
const leUint = (bytes) => {
  let n = 0n;
  for (let i = bytes.length - 1; i >= 0; i -= 1) n = (n << 8n) | BigInt(bytes[i]);
  return n;
};

function accountRows(stateHex) {
  const state = ContractState.deserialize(Uint8Array.from(Buffer.from(stateHex, "hex")));
  const fields = state.data.state.asArray() ?? [];
  if (fields.length !== ACCOUNT_FIELDS.length) throw new Error(`expected ${ACCOUNT_FIELDS.length} account-ledger fields, got ${fields.length}`);
  const map = (index) => {
    const out = {};
    const m = fields[index].asMap();
    for (const key of m.keys()) out[nameOf(key.value[0])] = m.get(key).asCell().value[0] ?? new Uint8Array();
    return out;
  };
  const keyHash = map(0);
  const balances = map(4);
  const minter = nameOf(fields[9].asCell().value[0] ?? new Uint8Array());
  const accounts = Object.keys(keyHash).sort().map((name) => ({
    account: name,
    commitment: Buffer.from(keyHash[name]).toString("hex"),
    balance: balances[name] ? leUint(balances[name]).toString() : "0",
  }));
  return { minter, accounts };
}

export async function readPreview() {
  const out = {};
  for (const [id, address] of Object.entries(CONTRACTS)) {
    const contract = await read(address);
    const authority = contract.maintenanceAuthority ?? {};
    out[id] = {
      address,
      committeeLength: authority.committee?.length ?? null,
      threshold: authority.threshold ?? null,
      counter: authority.counter ?? null,
      stateSha256: createHash("sha256").update(Buffer.from(contract.state, "hex")).digest("hex"),
    };
    if (id === "mode1" || id === "mode2") Object.assign(out[id], accountRows(contract.state));
  }
  return out;
}

const result = await readPreview();
for (const [id, row] of Object.entries(result)) {
  console.log(`${id} ${row.address}`);
  console.log(`  maintenance committee length ${row.committeeLength} (threshold ${row.threshold}, counter ${row.counter})`);
  console.log(`  state sha256 ${row.stateSha256}`);
  if (row.accounts) {
    console.log(`  minter ${row.minter}`);
    for (const a of row.accounts) console.log(`  account ${a.account} balance ${a.balance} commitment ${a.commitment}`);
  }
}
