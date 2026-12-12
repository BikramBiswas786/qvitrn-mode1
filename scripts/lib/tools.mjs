import { spawnSync } from "node:child_process";

// Optional local tools. A missing tool skips its tests under `npm test` with a message.
// `npm run test:circuits` sets QVITRN_REQUIRE_TOOLS=1, so there a missing tool is a failure.
const required = process.env.QVITRN_REQUIRE_TOOLS === "1";

function ok(cmd, args) {
  const run = spawnSync(cmd, args, { encoding: "utf8" });
  return run.status === 0;
}

export const hasCompact = ok("compact", ["compile", "--version"]);
export const hasPycryptodome = ok("python3", ["-c", "from Crypto.Hash import keccak"]);

export const COMPACT_SKIP = "needs the Compact compiler (compact compile --version failed); runs under npm run test:circuits";
export const PYCRYPTODOME_SKIP = "needs pycryptodome: pip install -r checker/requirements.txt";

export function skipUnless(present, message) {
  if (present) return false;
  if (required) throw new Error(`QVITRN_REQUIRE_TOOLS=1: ${message}`);
  return message;
}
