// Fails when a public document uses the gated phrase before the rehearsal record
// says pass. This file is not scanned.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const GATED_PHRASE = "automatic transition";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SKIP = new Set(["scripts/claims-check.mjs", "scripts/claims-check.test.mjs"]);

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git" || name === "managed") continue;
    const abs = join(dir, name);
    const rel = relative(ROOT, abs);
    if (SKIP.has(rel)) continue;
    const info = statSync(abs);
    if (info.isDirectory()) walk(abs, out);
    else if (/\.(md|html|txt)$/.test(name)) out.push(abs);
  }
}

export function rehearsalStatus(root = ROOT) {
  const path = join(root, "evidence/rehearsal.json");
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")).status ?? null;
  } catch {
    return null;
  }
}

export function claimsProblems(status = rehearsalStatus()) {
  const files = [];
  walk(ROOT, files);
  const hits = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8").toLowerCase();
    if (text.includes(GATED_PHRASE)) hits.push(relative(ROOT, file));
  }
  if (hits.length === 0) return [];
  if (status === "pass") return [];
  return hits.map((file) => `${file} uses the gated phrase before evidence/rehearsal.json status is pass`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = claimsProblems();
  if (problems.length) {
    for (const problem of problems) console.error(problem);
    process.exit(1);
  }
  console.log(`claims-check ok (${rehearsalStatus() ?? "no rehearsal record"})`);
}
