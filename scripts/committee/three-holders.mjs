// Dry run of the three-holder ceremony. Three directories. The coordinator
// is given the tickets and not the key paths.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

const challenge = randomBytes(16).toString("hex");
const root = mkdtempSync(join(tmpdir(), "qvitrn-holders-"));
const tickets = [0, 1, 2].map((seat) => {
  const home = join(root, `holder-${seat}`);
  const child = spawnSync("node", [join(process.cwd(), "scripts/committee/hold-seat.mjs")], {
    encoding: "utf8",
    env: { ...process.env, SEAT: String(seat), CHALLENGE: challenge, HOLDER_HOME: home },
  });
  if (child.status !== 0) throw new Error(`holder ${seat} failed: ${(child.stderr || "").slice(0, 240)}`);
  if (child.stdout.includes("signingKey")) throw new Error("a holder printed a signing key");
  const ticketPath = join(root, `ticket-${seat}.json`);
  writeFileSync(ticketPath, child.stdout);
  return ticketPath;
});
const recorded = spawnSync("node", [join(process.cwd(), "scripts/committee/assemble-holders.mjs"), ...tickets], {
  encoding: "utf8",
  env: { ...process.env, CHALLENGE: challenge, HOLDER_RECORD: "evidence/committee-three-holders.json" },
});
if (recorded.status !== 0) throw new Error((recorded.stderr || recorded.stdout || "assemble failed").slice(0, 400));
const evidence = JSON.parse(readFileSync("evidence/committee-three-holders.json", "utf8"));
if (evidence.holders.length !== 3) throw new Error("record");
rmSync(root, { recursive: true, force: true });
console.log(recorded.stdout.trim());
