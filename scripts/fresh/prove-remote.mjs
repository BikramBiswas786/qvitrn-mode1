// Dispatch one public-runner compile or prove. Does not print the transaction.
// Deletes the run after the artifact is on disk.
import { execFileSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const mode = process.argv[2];
const contract = process.argv[3];
const inPath = process.argv[4];
const outPath = process.argv[5];
if (!mode || !contract || (mode === "prove" && (!inPath || !outPath)) || (mode === "compile" && !outPath)) {
  throw new Error("usage: prove-remote.mjs prove <contract> <unproven> <unbound> | compile <contract> <managed-dir>");
}
const allowed = new Set(["exit-book", "exit-link", "move-pin", "intent-pin", "holder-exit", "reader-7", "reader-link", "continuity-pin", "auth-pin"]);
if (!allowed.has(contract)) throw new Error("refused contract");
if (mode !== "prove" && mode !== "compile") throw new Error("refused mode");

const root = fileURLToPath(new URL("../..", import.meta.url));
const gh = (args) => execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, cwd: root });

const fields = ["confirm=preview", `contract=${contract}`, `mode=${mode}`];
if (mode === "prove") {
  const raw = readFileSync(inPath);
  if (raw.length < 32 || raw.length > 200_000) throw new Error(`refused unproven size ${raw.length}`);
  fields.push(`unproven_b64=${raw.toString("base64")}`);
}
const before = new Set(
  JSON.parse(gh(["run", "list", "--workflow=prove-gaps.yml", "--limit", "20", "--json", "databaseId"])).map((row) => String(row.databaseId)),
);
gh(["workflow", "run", "prove-gaps.yml", ...fields.flatMap((field) => ["-f", field])]);
let runId = null;
for (let attempt = 1; attempt <= 30 && !runId; attempt += 1) {
  await new Promise((resolve) => setTimeout(resolve, 4000));
  const rows = JSON.parse(gh(["run", "list", "--workflow=prove-gaps.yml", "--limit", "20", "--json", "databaseId,status,displayTitle,createdAt"]));
  const fresh = rows.find((row) => !before.has(String(row.databaseId)));
  if (fresh) runId = String(fresh.databaseId);
}
if (!runId) throw new Error("the runner did not list a new run");
console.log(new Date().toISOString(), mode, contract, "run", runId);
try {
  gh(["run", "watch", runId, "--exit-status"]);
} catch (error) {
  console.log(new Date().toISOString(), "run failed", runId);
  throw error;
}
const dest = mkdtempSync(join(tmpdir(), "gap-dl-"));
const name = mode === "prove" ? "gap-proven" : "gap-keys";
try {
  gh(["run", "download", runId, "-n", name, "-D", dest]);
  if (mode === "prove") {
    const proven = readFileSync(join(dest, "proven.bin"));
    writeFileSync(outPath, proven, { mode: 0o600 });
    chmodSync(outPath, 0o600);
    console.log(new Date().toISOString(), "proven bytes", proven.length);
  } else if (outPath) {
    rmSync(outPath, { recursive: true, force: true });
    execFileSync("cp", ["-a", dest, outPath]);
  }
} finally {
  rmSync(dest, { recursive: true, force: true });
}
gh(["run", "delete", runId]);
console.log(new Date().toISOString(), "deleted", runId);
