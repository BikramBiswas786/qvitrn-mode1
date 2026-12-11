// Records the hybrid-7 rehearsal. Does not send a transaction.
// A pass is written only by scripts/hybrid7/run-rehearsal.mjs after the Preview steps.
// This file must not replace that pass with blocked.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const target = fileURLToPath(new URL("../../evidence/rehearsal.json", import.meta.url));
if (existsSync(target)) {
  try {
    const current = JSON.parse(readFileSync(target, "utf8"));
    if (current.status === "pass") {
      console.log("rehearsal status pass; not overwritten");
      process.exit(0);
    }
  } catch {}
}

const record = {
  profile: "qvitrn-hybrid-7",
  status: "blocked",
  level: "L0",
  reason: "Preview rehearsal was not run. It needs three committee keys held off the repository, a Preview wallet with DUST, and authorization to publish the result.",
  address: null,
  steps: [
    { id: 1, name: "baseline", status: "not-run" },
    { id: 2, name: "variant-build", status: "not-run" },
    { id: 3, name: "one-key-refused", status: "not-run" },
    { id: 4, name: "replace", status: "not-run" },
    { id: 5, name: "verify-after", status: "not-run" },
    { id: 6, name: "rollback", status: "not-run" },
    { id: 7, name: "authority-rotation", status: "not-run" },
    { id: 8, name: "empty-committee-contrast", status: "not-run" },
    { id: 9, name: "client-follow", status: "not-run" },
  ],
  secrets: "none",
};

writeFileSync(target, `${JSON.stringify(record, null, 2)}\n`);
console.log("rehearsal status blocked");
process.exit(2);
