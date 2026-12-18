// One holder. The signing key stays in HOLDER_HOME. Stdout is the ticket.
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import * as ledger from "@midnightntwrk/ledger-v9";
import { holderMessage } from "./keys.mjs";

const seat = Number(process.env.SEAT);
const challenge = process.env.CHALLENGE || "";
const home = process.env.HOLDER_HOME || "";
if (![0, 1, 2].includes(seat)) throw new Error("REFUSED: seat must be 0, 1 or 2");
if (challenge.length < 16) throw new Error("REFUSED: the coordinator challenge is missing");
if (!home) throw new Error("REFUSED: HOLDER_HOME is required");

const holderId = randomBytes(16).toString("hex");
const ceremonyId = `holder-${seat}-${randomBytes(8).toString("hex")}`;
const signingKey = ledger.sampleSigningKey();
const verifyingKey = ledger.signatureVerifyingKey(signingKey);
const ticket = { seat, holderId, ceremonyId, verifyingKey };
const proof = ledger.signData(signingKey, holderMessage(ticket, challenge));
ticket.proof = { tag: proof.tag, value: proof.value };
if (!ledger.verifySignature(verifyingKey, holderMessage(ticket, challenge), ticket.proof)) {
  throw new Error("REFUSED: holder signature did not verify");
}
mkdirSync(home, { recursive: true, mode: 0o700 });
writeFileSync(join(home, "seat.key"), `${JSON.stringify(signingKey)}\n`, { mode: 0o600 });
chmodSync(join(home, "seat.key"), 0o600);
process.stdout.write(`${JSON.stringify(ticket)}\n`);
