// Three seat processes. Each holds its signing key and exits with a proof.
// The parent receives verifying keys only.
// A second Unix uid cannot be created here: the kernel uid map is 0 0 1.
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as ledger from "@midnightntwrk/ledger-v9";
import { assembleProcesses } from "./keys.mjs";

function kernelLimit() {
  const uidMap = readFileSync("/proc/self/uid_map", "utf8").trim();
  const probe = spawnSync("setpriv", ["--reuid=1", "--regid=1", "--keep-groups", "id"], { encoding: "utf8" });
  return {
    uidMap,
    setresuid: (probe.stderr || probe.stdout || "").trim().slice(0, 160),
    secondUid: probe.status === 0,
  };
}

const limit = kernelLimit();
const seats = [0, 1, 2].map((seat) => {
  const ceremonyId = `seat${seat}-${randomBytes(8).toString("hex")}`;
  const child = spawnSync("node", [join(process.cwd(), "scripts/committee/seat-worker.mjs")], {
    encoding: "utf8",
    env: { ...process.env, SEAT: String(seat), CEREMONY_ID: ceremonyId },
  });
  if (child.status !== 0) {
    throw new Error(`seat ${seat} failed: ${(child.stderr || "").slice(0, 240)}`);
  }
  const record = JSON.parse(child.stdout.trim());
  const message = Buffer.from(`qvitrn-seat:${record.seat}:${record.pid}:${record.ceremonyId}:${record.verifyingKey.value}`);
  if (!ledger.verifySignature(record.verifyingKey, message, record.proof)) {
    throw new Error(`seat ${seat} proof did not verify`);
  }
  if (child.stdout.includes("signingKey")) throw new Error("the seat printed a signing key");
  return record;
});

if (!assembleProcesses(seats)) throw new Error("assemble failed");
const samePid = seats.map((seat) => ({ ...seat, pid: seats[0].pid }));
let oneProcessRefused = false;
try {
  assembleProcesses(samePid);
} catch (error) {
  oneProcessRefused = /three processes/.test(error.message);
}
if (!oneProcessRefused) throw new Error("one process was accepted as three seats");

const evidence = {
  at: new Date().toISOString(),
  seats: seats.map((seat) => ({
    seat: seat.seat,
    pid: seat.pid,
    ceremonyId: seat.ceremonyId,
    verifyingKeySha256: createHash("sha256").update(seat.verifyingKey.value).digest("hex"),
  })),
  proofsVerified: 3,
  signingKeysInParentRecord: false,
  oneProcessRefused,
  kernel: limit,
  note: limit.secondUid
    ? "A second uid exists on this host."
    : "Measured: this kernel maps only uid 0, and setresuid of uid 1 fails. Three processes held the keys. The parent got proofs, not signing keys. That is not three Unix users and not three humans.",
  not: ["three humans", "three Unix users on this host", "historical hybrid-7 rewritten", "mainnet"],
};
writeFileSync("evidence/committee-three-processes.json", `${JSON.stringify(evidence, null, 2)}\n`);
console.log(JSON.stringify({
  ok: true,
  pids: evidence.seats.map((seat) => seat.pid),
  oneProcessRefused,
  secondUid: limit.secondUid,
}, null, 2));
