import { readFileSync, writeFileSync } from "node:fs";
import { joinRecovery } from "./index.js";

function arg(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? null : process.argv[i + 1] ?? null;
}

const casePath = arg("--case");
const mithrilPath = arg("--mithril");
const midnightPath = arg("--midnight");
const outPath = arg("--out");
if (!casePath || !mithrilPath || !midnightPath) {
  console.error("usage: node packages/recovery-check/check.mjs --case <vault.json> --mithril <mithril.json> --midnight <attest.json> [--out <file>]");
  process.exit(1);
}

const report = joinRecovery({
  vault: JSON.parse(readFileSync(casePath, "utf8")),
  mithril: JSON.parse(readFileSync(mithrilPath, "utf8")),
  midnight: JSON.parse(readFileSync(midnightPath, "utf8")),
});
const text = JSON.stringify(report, null, 2) + "\n";
if (outPath) writeFileSync(outPath, text);
process.stdout.write(text);
process.exit(report.ok ? 0 : 1);
