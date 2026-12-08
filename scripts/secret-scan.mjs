import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const SECRET_ASSIGNMENT =
  /(?:wallet_seed|mnemonic|passphrase|private[_ -]?key|preimage)\s*[:=]\s*['"][0-9a-fA-F]{32,}/;

export function scanText(name, text) {
  const problems = [];
  if (SECRET_ASSIGNMENT.test(text)) problems.push(`${name}: secret assignment`);
  if (/"seed"\s*:\s*"[0-9a-fA-F]{64}"/.test(text)) problems.push(`${name}: seed field`);
  return problems;
}

export function scanTracked(files) {
  const problems = [];
  for (const file of files) {
    if (file.includes(".test.")) continue;
    if (!(file.endsWith(".py") || file.endsWith(".mjs") || file.endsWith(".md") || file.endsWith(".json") || file.endsWith(".ts") || file.endsWith(".compact") || file.endsWith(".yml"))) continue;
    problems.push(...scanText(file, readFileSync(file, "utf8")));
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const listed = spawnSync("git", ["ls-files"], { encoding: "utf8" });
  if (listed.status !== 0) {
    console.error("git ls-files failed");
    process.exit(1);
  }
  const problems = scanTracked(listed.stdout.split("\n").filter(Boolean));
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log("secret scan ok");
}
