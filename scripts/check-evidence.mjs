// Read-only: look up every transaction identifier in evidence/runs.json on the Preview indexer
// and print block height, time, indexer transaction hash and the contract each call touched.
// Then re-verify every tester run file evidence/runs-<YYYY-MM-DD>.json written by
// `npm run five-wallet` / `npm run spend`: each tx must be on the indexer with the recorded
// hash and block, and contract calls must touch the recorded contract.
// Usage: node scripts/check-evidence.mjs [runId]
import { readFileSync, readdirSync } from "node:fs";
import { indexerAuthorityLookup, verifyRunsFile } from "./evidence-verify.mjs";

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
      query: "query($i: HexEncoded!) { transactions(offset: { identifier: $i }) { hash block { height hash timestamp } contractActions { __typename address } } }",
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

let testerProblems = 0;
const dir = new URL("../evidence/", import.meta.url);
for (const name of readdirSync(dir).filter((f) => /^runs-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort()) {
  const result = await verifyRunsFile(JSON.parse(readFileSync(new URL(name, dir), "utf8")), lookup, indexerAuthorityLookup(INDEXER));
  console.log(`tester file ${name}: ${result.rows.length} tx found, ${result.problems.length} problem(s)`);
  for (const row of result.rows) console.log(`  ok ${row.label} | block ${row.block} | hash ${row.hash}`);
  for (const problem of result.problems) console.log(`  FAIL ${problem}`);
  testerProblems += result.problems.length;
}
process.exit(missing || other || testerProblems ? 1 : 0);
