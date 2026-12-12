// Runs both halves of `npm test` and prints both totals.
// The second half always runs, even when the first fails. Exit is 1 if either half failed.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const halves = JSON.parse(readFileSync(new URL("./test-halves.json", import.meta.url), "utf8"));
const results = [];

for (const name of ["first", "second"]) {
  const run = spawnSync(
    process.execPath,
    ["--experimental-strip-types", "--test", "--test-reporter=spec", ...halves[name]],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  process.stdout.write(run.stdout);
  process.stderr.write(run.stderr);
  const count = (key) => Number((run.stdout.match(new RegExp(`^ℹ ${key} (\\d+)`, "m")) || [])[1] ?? NaN);
  const skipped = [...run.stdout.matchAll(/^\s*﹣ (.+?) \([\d.]+ms\) # (.+)$/gm)].map((m) => `${m[1]}: ${m[2]}`);
  results.push({ name, status: run.status, tests: count("tests"), pass: count("pass"), fail: count("fail"), skipped: count("skipped"), skipList: skipped });
}

console.log("\nnpm test totals");
for (const r of results) {
  console.log(`  ${r.name} half: ${r.tests} tests, ${r.pass} pass, ${r.fail} fail, ${r.skipped} skipped (exit ${r.status})`);
  for (const s of r.skipList) console.log(`    skipped ${s}`);
}
const t = results.reduce((a, r) => ({ tests: a.tests + r.tests, pass: a.pass + r.pass, fail: a.fail + r.fail, skipped: a.skipped + r.skipped }), { tests: 0, pass: 0, fail: 0, skipped: 0 });
console.log(`  total: ${t.tests} tests, ${t.pass} pass, ${t.fail} fail, ${t.skipped} skipped`);
process.exit(results.every((r) => r.status === 0) ? 0 : 1);
