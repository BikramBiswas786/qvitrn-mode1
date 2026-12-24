// Writes three Schnorr committee member files for this job only.
// Signing keys stay in ~/.qvitrn and are not printed.
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import * as ledger from "@midnightntwrk/ledger-v9";

const home = join(homedir(), ".qvitrn", "fresh-committee");
mkdirSync(home, { recursive: true, mode: 0o700 });
const seats = [];
for (const seat of [0, 1, 2]) {
  const signingKey = ledger.sampleSigningKey();
  const verifyingKey = ledger.signatureVerifyingKey(signingKey);
  const body = {
    signingKey,
    verifyingKey,
    ceremonyId: `job${seat}-${randomBytes(4).toString("hex")}`,
    seat,
  };
  const path = join(home, `member-${seat}.json`);
  writeFileSync(path, JSON.stringify(body), { mode: 0o600 });
  chmodSync(path, 0o600);
  seats.push(`${seat}:${verifyingKey.value.slice(0, 8)}`);
}
console.log(`committee written ${seats.join(" ")}`);
