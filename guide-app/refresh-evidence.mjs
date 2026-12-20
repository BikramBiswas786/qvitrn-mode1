// Read-only: resolves every transaction identifier in ../evidence/runs.json on the public
// Midnight Preview indexer and writes content/evidence-index.json (hash, block, time, entry points).
// It sends no transaction and needs no wallet, key or secret. The site still checks each row live.
import { readFileSync, writeFileSync } from "node:fs";

const INDEXER = process.env.INDEXER_URL || "https://indexer.preview.midnight.network/api/v4/graphql";
const FIELDS = "hash block { height timestamp } contractActions { __typename address ... on ContractCall { entryPoint } }";

async function query(kind, value) {
  const res = await fetch(INDEXER, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query: "query($v: HexEncoded!) { transactions(offset: { " + kind + ": $v }) { " + FIELDS + " } }", variables: { v: value } }),
  });
  if (!res.ok) throw new Error("indexer HTTP " + res.status);
  const body = await res.json();
  if (body.errors) throw new Error(body.errors.map((e) => e.message).join("; "));
  return body.data?.transactions?.[0] ?? null;
}

const runs = JSON.parse(readFileSync(new URL("../evidence/runs.json", import.meta.url), "utf8")).runs;
const ids = [];
for (const r of runs) {
  if (r.deployTx) ids.push(r.deployTx);
  for (const c of r.calls) if (c.tx) ids.push(c.tx);
}
const out = {};
let found = 0, missing = 0;
for (const id of ids) {
  let tx = null;
  try {
    tx = await query("identifier", id);
    if (!tx && /^[0-9a-f]{64}$/i.test(id)) tx = await query("hash", id);
  } catch (e) { console.error("lookup failed for " + id.slice(0, 10) + ": " + e.message); }
  if (!tx) { missing++; continue; }
  found++;
  out[id] = {
    hash: tx.hash,
    height: tx.block?.height ?? null,
    timestamp: tx.block?.timestamp ?? null,
    actions: (tx.contractActions ?? []).map((a) => ({ type: a.__typename, address: a.address, entryPoint: a.entryPoint ?? null })),
  };
}
writeFileSync(new URL("./content/evidence-index.json", import.meta.url),
  JSON.stringify({ source: INDEXER, note: "Recorded from the public indexer by refresh-evidence.mjs; the site re-checks each row live.", count: found, index: out }, null, 1) + "\n");
console.log("identifiers " + ids.length + ", found " + found + ", missing " + missing);
