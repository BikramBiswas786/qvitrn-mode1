// Schema check for evidence/negative.json. Does not look up positive runs and
// does not weaken scripts/check-evidence.mjs. A failed proof is not a chain result.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const SECRET_KEY = /secret|seed|preimage|passphrase|privatekey|private_key|(^|\.)open$/i;
const CONTRACT = "8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e";
const REQUIRED = [
  "wrong-secret-register",
  "different-secret-registered-account",
  "reused-next-key",
  "replayed-intent-stale-previous",
  "overflow-uint64",
];

function walk(value, path, problems) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, `${path}[${index}]`, problems));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, item] of Object.entries(value)) {
    if (SECRET_KEY.test(key)) problems.push(`${path}.${key} secret field`);
    if (typeof item === "string" && /^(0x)?[0-9a-fA-F]{64}$/.test(item) && SECRET_KEY.test(key)) {
      problems.push(`${path}.${key} secret value`);
    }
    walk(item, `${path}.${key}`, problems);
  }
}

function checkAttempt(attempt, path, problems) {
  if (!attempt || typeof attempt !== "object") {
    problems.push(`${path} missing attempt`);
    return;
  }
  if (attempt.layer !== "L3" && attempt.layer !== "L4") problems.push(`${path} layer must be L3 or L4`);
  if (attempt.chainResult !== false) problems.push(`${path} chainResult must be false`);
  if (typeof attempt.where !== "string" || !attempt.where.trim()) problems.push(`${path} where`);
  if (attempt.layer === "L3") {
    if (attempt.proofProduced !== false) problems.push(`${path} L3 must not claim a produced proof`);
    if (attempt.tx) problems.push(`${path} L3 must not carry a tx id`);
    if (typeof attempt.assert !== "string" || !attempt.assert.trim()) problems.push(`${path} L3 needs the assert text`);
  }
  if (attempt.layer === "L4") {
    if (typeof attempt.tx !== "string" || !/^[0-9a-f]{64}([0-9a-f]{2})?$/.test(attempt.tx)) problems.push(`${path} L4 needs the public tx identifier`);
    if (typeof attempt.nodeData !== "string" || !/Custom error: \d+/.test(attempt.nodeData)) {
      problems.push(`${path} L4 needs the node rejection`);
    }
    if (attempt.nodeCode !== 1010) problems.push(`${path} L4 node code`);
  }
}

export function negativeProblems(file) {
  const problems = [];
  if (file?.network !== "preview") problems.push("network");
  if (file?.contract !== CONTRACT) problems.push("contract");
  if (file?.profile !== "qvitrn-hybrid-5") problems.push("profile");
  if (!Array.isArray(file?.cases)) {
    problems.push("cases");
    return problems;
  }
  const ids = new Set();
  for (const [index, row] of file.cases.entries()) {
    if (typeof row?.id !== "string") {
      problems.push(`cases[${index}] id`);
      continue;
    }
    if (ids.has(row.id)) problems.push(`${row.id} duplicate`);
    ids.add(row.id);
    const attempts = Array.isArray(row.attempts) ? row.attempts : [];
    if (!attempts.length) problems.push(`${row.id} needs an attempt`);
    attempts.forEach((attempt, attemptIndex) => checkAttempt(attempt, `${row.id}[${attemptIndex}]`, problems));
  }
  for (const id of REQUIRED) {
    if (!ids.has(id)) problems.push(`missing ${id}`);
  }
  const byId = new Map(file.cases.map((row) => [row.id, row]));
  const assertOf = (id) => (byId.get(id)?.attempts ?? []).map((attempt) => attempt.assert ?? "").join(" ");
  if (byId.has("wrong-secret-register") && !/account id|pq rejected/.test(assertOf("wrong-secret-register"))) {
    problems.push("wrong-secret-register assert");
  }
  if (byId.has("different-secret-registered-account") && !/account id|already registered/.test(assertOf("different-secret-registered-account"))) {
    problems.push("different-secret-registered-account assert");
  }
  if (byId.has("reused-next-key") && !/reused key/.test(assertOf("reused-next-key"))) problems.push("reused-next-key assert");
  if (byId.has("overflow-uint64") && !/overflow|greater than/.test(assertOf("overflow-uint64"))) problems.push("overflow-uint64 assert");
  const replay = byId.get("replayed-intent-stale-previous");
  if (replay) {
    const layers = (replay.attempts ?? []).map((attempt) => attempt.layer);
    if (!layers.includes("L4")) problems.push("replayed intent needs the node rejection");
    if (!layers.includes("L3") || !/Ed25519 rejected/.test(assertOf("replayed-intent-stale-previous"))) {
      problems.push("stale previous needs the circuit rejection");
    }
  }
  walk(file, "negative", problems);
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = JSON.parse(readFileSync(new URL("../../evidence/negative.json", import.meta.url), "utf8"));
  const problems = negativeProblems(file);
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  const attempts = file.cases.reduce((count, row) => count + row.attempts.length, 0);
  console.log(`negative.json ok ${file.cases.length} cases, ${attempts} attempts, contract ${file.contract.slice(0, 8)}`);
}
