import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const SECRET_ASSIGNMENT =
  /(?:wallet_seed|mnemonic|passphrase|private[_ -]?key|preimage)\s*[:=]\s*[\'"][0-9a-fA-F]{32,}/;

const TRACKED_EXT = /\.(?:py|mjs|md|json|ts|compact|yml|yaml|log)$/;

// Workflow logs (*.log) and artifact files the Preview workflows write or upload.
// git ls-files skips gitignored copies, so the CLI also walks the worktree for these names.
// The walk reports paths only. File contents are never printed.
const LOG_OR_ARTIFACT =
  /(?:^|\/)(?:[^/]+\.log|wallet\.json|tester\.json|secrets-live\.json|secrets-pending\.sealed\.json|desk-next\.key|desk-passphrase\.txt|pass\.txt|result(?:-[^/]+)?\.json|[^/]+\.(?:backup|current-backup|receipt)\.json)$/;

const SKIP_DIR = new Set([".git", "node_modules", "managed", ".venv", "desk-site", ".netlify"]);

export function scanText(name, text) {
  const problems = [];
  if (SECRET_ASSIGNMENT.test(text)) problems.push(`${name}: secret assignment`);
  if (/"seed"\s*:\s*"[0-9a-fA-F]{64}"/.test(text)) problems.push(`${name}: seed field`);
  return problems;
}

export function shouldScan(file) {
  if (file.includes(".test.")) return false;
  return TRACKED_EXT.test(file) || LOG_OR_ARTIFACT.test(file);
}

export function scanTracked(files) {
  const problems = [];
  for (const file of files) {
    if (!shouldScan(file)) continue;
    problems.push(...scanText(file, readFileSync(file, "utf8")));
  }
  return problems;
}

export function collectLogAndArtifactFiles(root = ".") {
  const found = [];
  const walk = (dir, depth) => {
    if (depth > 8) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (SKIP_DIR.has(ent.name)) continue;
      const path = join(dir, ent.name);
      if (ent.isDirectory()) walk(path, depth + 1);
      else if (ent.isFile() && LOG_OR_ARTIFACT.test(path)) found.push(path);
    }
  };
  walk(root, 0);
  return found;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const listed = spawnSync("git", ["ls-files"], { encoding: "utf8" });
  if (listed.status !== 0) {
    console.error("git ls-files failed");
    process.exit(1);
  }
  const files = [...new Set([...listed.stdout.split("\n").filter(Boolean), ...collectLogAndArtifactFiles(".")])];
  const problems = scanTracked(files);
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log("secret scan ok");
}
