// Read-only: look up every transaction identifier in evidence/runs.json on the Preview indexer
// and print block height, time, indexer transaction hash, the contract each action touched,
// and for a ContractCall, the circuit name in entryPoint.
// After the listed lookups, each contract in runs.json is compared with contract.actions
// so an indexed action missing from the file is reported as UNLISTED.
// Then re-verify every tester run file evidence/runs-<YYYY-MM-DD>.json written by
// `npm run tester:run` / `npm run spend`: each tx must be on the indexer with the recorded
// hash and block, and contract calls must touch the recorded contract. Labels
// ("deploy": "tester, non-canonical", "conforming", "feeWallets": 1, "token": "fungible") are checked too.
// Usage: node scripts/check-evidence.mjs [runId]
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { ContractState } from "@midnightntwrk/ledger-v9";
import { indexerAuthorityLookup, verifyRunsFile } from "./evidence-verify.mjs";
import { recordProblems } from "./maintenance-record.mjs";
import { negativeProblems } from "./probes/check-negative.mjs";
import { governedProblems } from "./probes/check-governed.mjs";
import { rehearsalProblems } from "./check-rehearsal.mjs";

const INDEXER = process.env.INDEXER_URL || "https://indexer.preview.midnight.network/api/v4/graphql";
const ACTION_LIMIT = 200;
const { runs } = JSON.parse(readFileSync(new URL("../evidence/runs.json", import.meta.url), "utf8"));
const only = process.argv[2];
let missing = 0;
let other = 0;
let found = 0;
let unlisted = 0;

async function graphql(query, variables) {
  const response = await fetch(INDEXER, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const body = await response.json();
  if (body.errors) throw new Error(body.errors.map((e) => e.message).join("; "));
  return body.data;
}

async function lookup(identifier) {
  const data = await graphql(
    `query($i: HexEncoded!) {
      transactions(offset: { identifier: $i }) {
        hash
        block { height hash timestamp }
        contractActions {
          __typename
          address
          ... on ContractCall { entryPoint }
        }
      }
    }`,
    { i: identifier },
  );
  return data?.transactions?.[0] ?? null;
}

async function contractActions(address) {
  const data = await graphql(
    `query($a: HexEncoded!, $lim: Int!) {
      contract(address: $a) {
        actions(limit: $lim) {
          __typename
          address
          ... on ContractCall { entryPoint }
          transaction {
            hash
            ... on RegularTransaction { identifiers }
          }
        }
      }
    }`,
    { a: address, lim: ACTION_LIMIT },
  );
  return data?.contract?.actions ?? [];
}

function actionLabel(action) {
  if (action.__typename === "ContractCall" && action.entryPoint) {
    return `${action.__typename}:${action.address.slice(0, 8)} entryPoint ${action.entryPoint}`;
  }
  return `${action.__typename}:${action.address.slice(0, 8)}`;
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
    const kinds = [...new Set(actions.map(actionLabel))].join(",");
    const ok = !run.contract || actions.some((a) => a.address === run.contract);
    if (!ok) other += 1;
    const when = new Date(tx.block.timestamp).toISOString();
    const what = [call.step, call.account, call.op, call.amount && `amount ${call.amount}`, call.to && `to ${call.to}`].filter(Boolean).join(" ");
    console.log(`  ${ok ? "ok" : "OTHER-CONTRACT"} ${what} | block ${tx.block.height} | ${when} | hash ${tx.hash} | ${kinds}`);
  }
}

const listed = new Set();
const contracts = new Set();
for (const run of runs) {
  if (run.contract) contracts.add(run.contract);
  if (run.deployTx) listed.add(run.deployTx.toLowerCase());
  for (const call of run.calls ?? []) listed.add(call.tx.toLowerCase());
}

console.log("indexed actions vs evidence/runs.json");
for (const address of contracts) {
  const actions = await contractActions(address);
  if (actions.length === ACTION_LIMIT) {
    console.log(`  NOTE ${address.slice(0, 8)} returned ${ACTION_LIMIT} actions (the query limit); a later action could be missing from this comparison`);
  }
  console.log(`  contract ${address.slice(0, 8)} ${actions.length} indexed action(s)`);
  for (const action of actions) {
    const idents = (action.transaction?.identifiers ?? []).map((i) => i.toLowerCase());
    const hit = idents.some((i) => listed.has(i));
    if (hit) continue;
    unlisted += 1;
    const whenHash = action.transaction?.hash ?? "?";
    const kind = action.__typename === "ContractCall" && action.entryPoint
      ? `${action.__typename} ${action.entryPoint}`
      : action.__typename;
    console.log(`  UNLISTED ${kind} hash ${whenHash} ${address.slice(0, 8)}`);
  }
}

let maintenanceProblems = 0;
const maintenance = JSON.parse(readFileSync(new URL("../evidence/maintenance.json", import.meta.url), "utf8"));
console.log("maintenance readback vs evidence/maintenance.json");
for (const address of contracts) {
  const record = maintenance.contracts?.[address];
  const problems = recordProblems(record);
  for (const problem of problems) {
    maintenanceProblems += 1;
    console.log(`  FAIL ${address.slice(0, 8)} ${problem}`);
  }
  if (problems.length) continue;
  const data = await graphql(
    `query($a: HexEncoded!) { contract(address: $a) { state maintenanceAuthority { threshold counter committee { kind } } } }`,
    { a: address },
  );
  const live = data?.contract;
  const auth = live?.maintenanceAuthority ?? {};
  const length = auth.committee?.length ?? null;
  if (length !== record.length || auth.threshold !== record.threshold || auth.counter !== record.counter) {
    maintenanceProblems += 1;
    console.log(`  FAIL ${address.slice(0, 8)} live length ${length} threshold ${auth.threshold} counter ${auth.counter} != recorded ${record.length}/${record.threshold}/${record.counter}`);
  }
  const state = ContractState.deserialize(Uint8Array.from(Buffer.from(live.state, "hex")));
  const liveKeys = new Map();
  for (const op of state.operations()) {
    liveKeys.set(op, createHash("sha256").update(Buffer.from(state.operation(op).verifierKey)).digest("hex"));
  }
  for (const key of record.verifierKeys) {
    if (liveKeys.get(key.op) !== key.sha256) {
      maintenanceProblems += 1;
      console.log(`  FAIL ${address.slice(0, 8)} verifier ${key.op} sha256 changed`);
    }
  }
  if (liveKeys.size !== record.verifierKeys.length) {
    maintenanceProblems += 1;
    console.log(`  FAIL ${address.slice(0, 8)} verifier op count ${liveKeys.size} != recorded ${record.verifierKeys.length}`);
  }
  console.log(`  ${record.lock} ${address.slice(0, 8)} length ${record.length} threshold ${record.threshold} counter ${record.counter} verifier keys ${record.verifierKeys.length}`);
}

console.log(`found ${found}, missing ${missing}, other-contract ${other}, unlisted ${unlisted}`);

let testerProblems = 0;
const dir = new URL("../evidence/", import.meta.url);
for (const name of readdirSync(dir).filter((f) => /^runs-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort()) {
  const result = await verifyRunsFile(JSON.parse(readFileSync(new URL(name, dir), "utf8")), lookup, indexerAuthorityLookup(INDEXER));
  console.log(`tester file ${name}: ${result.rows.length} tx found, ${result.problems.length} problem(s)`);
  for (const row of result.rows) console.log(`  ok ${row.label} | block ${row.block} | hash ${row.hash}`);
  for (const problem of result.problems) console.log(`  FAIL ${problem}`);
  testerProblems += result.problems.length;
}
let negativeCount = 0;
const negativePath = new URL("../evidence/negative.json", import.meta.url);
if (existsSync(negativePath)) {
  const problems = negativeProblems(JSON.parse(readFileSync(negativePath, "utf8")));
  if (problems.length) {
    negativeCount = problems.length;
    for (const problem of problems) console.log(`  FAIL negative ${problem}`);
  } else {
    console.log("negative.json ok");
  }
}
let governedCount = 0;
const governedPath = new URL("../evidence/governed-lock.json", import.meta.url);
if (existsSync(governedPath)) {
  const problems = governedProblems(JSON.parse(readFileSync(governedPath, "utf8")));
  if (problems.length) {
    governedCount = problems.length;
    for (const problem of problems) console.log(`  FAIL governed ${problem}`);
  } else {
    console.log("governed-lock.json ok");
  }
}
let rehearsalCount = 0;
const rehearsalPath = new URL("../evidence/rehearsal.json", import.meta.url);
if (existsSync(rehearsalPath)) {
  const problems = rehearsalProblems(JSON.parse(readFileSync(rehearsalPath, "utf8")));
  if (problems.length) {
    rehearsalCount = problems.length;
    for (const problem of problems) console.log(`  FAIL rehearsal ${problem}`);
  } else {
    console.log("rehearsal.json ok");
  }
}
process.exit(missing || other || unlisted || testerProblems || maintenanceProblems || negativeCount || governedCount || rehearsalCount ? 1 : 0);
