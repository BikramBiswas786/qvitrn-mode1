// Read-only: look up every transaction identifier in evidence/runs.json on the Preview indexer
// and print block height, time, indexer transaction hash and the contract each call touched.
// Usage: node scripts/check-evidence.mjs [runId]
import { readFileSync } from "node:fs";

const INDEXER = process.env.INDEXER_URL || "https://indexer.preview.midnight.network/api/v4/graphql";
const { runs } = JSON.parse(readFileSync(new URL("../evidence/runs.json", import.meta.url), "utf8"));
const only = process.argv[2];
let missing = 0;
let other = 0;
let found = 0;

async function lookup(identifier) {
  const response = await fetch(INDEXER, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: "query($i: HexEncoded!) { transactions(offset: { identifier: $i }) { hash block { height timestamp } contractActions { __typename address } } }",
      variables: { i: identifier },
    }),
  });
  const body = await response.json();
  return body.data?.transactions?.[0] ?? null;
}

for (const run of runs) {
  if (only && run.run !== only) continue;
  console.log(`run ${run.run} | ${run.label} | contract ${run.contract ?? "?"}`);
  const items = run.deployTx ? [{ step: "deploy", tx: run.deployTx }, ...run.calls] : run.calls;
  for (const call of items) {
    const tx = await lookup(call.tx);
    if (!tx) {
      missing += 1;
      console.log(`  MISSING ${call.step} ${call.tx}`);
      continue;
    }
    found += 1;
    const actions = tx.contractActions ?? [];
    const kinds = [...new Set(actions.map((a) => `${a.__typename}:${a.address.slice(0, 8)}`))].join(",");
    const ok = !run.contract || actions.some((a) => a.address === run.contract);
    if (!ok) other += 1;
    const when = new Date(tx.block.timestamp).toISOString();
    const what = [call.step, call.account, call.op, call.amount && `amount ${call.amount}`, call.to && `to ${call.to}`].filter(Boolean).join(" ");
    console.log(`  ${ok ? "ok" : "OTHER-CONTRACT"} ${what} | block ${tx.block.height} | ${when} | hash ${tx.hash} | ${kinds}`);
  }
}
console.log(`found ${found}, missing ${missing}, other-contract ${other}`);
process.exit(missing || other ? 1 : 0);
