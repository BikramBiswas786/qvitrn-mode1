// Structural check for evidence/rehearsal.json. No network. No secret is printed.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const RUN15 = 48614647270;
const RUN15_ARTIFACT = "27f50871a8cf700d771b08b0a11e89aec7473d31be6a8bf91d9cf008173a930f";
const RUN15_ORIGINAL = "15151664b0edcd799a3b368c06f332ed2927874c47e3be7f0fedcc323def8d6b";
const FORBIDDEN_KEYS = new Set(["seed", "mnemonic", "signingkey", "passphrase", "preimage", "privatekey", "share", "secret"]);

function walkKeys(node, path, problems) {
  if (!node || typeof node !== "object") return;
  for (const key of Object.keys(node)) {
    const lower = key.toLowerCase();
    if (FORBIDDEN_KEYS.has(lower)) {
      problems.push(`forbidden field ${path.concat(key).join(".")}`);
    }
    walkKeys(node[key], path.concat(key), problems);
  }
}

export function rehearsalProblems(record) {
  const problems = [];
  if (!record || typeof record !== "object") return ["record missing"];
  if (!["pass", "blocked", "fail"].includes(record.status)) problems.push("status must be pass, blocked, or fail");
  if (record.secrets !== "none") problems.push("secrets field is not none");
  walkKeys(record, [], problems);
  if (record.status !== "pass") return problems;
  for (const key of ["address", "deployTx", "block", "steps", "provenance", "balances"]) {
    if (record[key] == null) problems.push(`pass record missing ${key}`);
  }
  const steps = Array.isArray(record.steps) ? record.steps : [];
  const step = (name) => steps.find((item) => item.name === name);
  const one = step("one-key-refused");
  const empty = step("empty-committee-contrast");
  const after = step("verify-after");
  if (one?.node?.code !== 136) problems.push("step 3 must record node code 136");
  if (one?.failureClass !== "node") problems.push("step 3 must be a node refusal");
  if (empty?.node?.code !== 134) problems.push("step 8 must record node code 134");
  if (empty?.failureClass !== "node") problems.push("step 8 must be a node refusal");
  if (after?.oldArtifactFailureClass !== "client-side" || after?.notANodeResponse !== true) {
    problems.push("step 5 old artifacts must be labeled client-side");
  }
  const balances = (record.balances ?? []).map((row) => String(row.balance));
  for (const need of ["100", "90", "89", "88"]) {
    if (!balances.includes(need)) problems.push(`balance ${need} missing`);
  }
  const provenance = record.provenance ?? {};
  if (!provenance.runId || !provenance.runUrl) problems.push("provenance missing run id or url");
  if (!provenance.artifactZipSha256) problems.push("artifact hash missing");
  if (Number(provenance.runId) === RUN15) {
    if (provenance.artifactZipSha256 !== RUN15_ARTIFACT) problems.push("run 15 artifact hash mismatch");
    if (provenance.originalRecordSha256 !== RUN15_ORIGINAL) problems.push("run 15 original record hash mismatch");
    if (!record.readback?.notPrinted) problems.push("run 15 must say which readbacks were not printed");
  }
  return problems;
}

export function fileProblems(path) {
  if (!existsSync(path)) return [`missing ${path}`];
  return rehearsalProblems(JSON.parse(readFileSync(path, "utf8")));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const path = fileURLToPath(new URL("../evidence/rehearsal.json", import.meta.url));
  const problems = fileProblems(path);
  if (problems.length) {
    for (const problem of problems) console.error(problem);
    process.exit(1);
  }
  const bytes = readFileSync(path);
  const sha = createHash("sha256").update(bytes).digest("hex");
  console.log(`rehearsal.json ok sha256 ${sha}`);
}
