// One seat. Stdout is the public record. The signing key is printed never.
// Set SEAT_KEY_FILE to keep the key in that user's home, mode 0600.
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import * as ledger from "@midnightntwrk/ledger-v9";
import { seatMessage } from "./keys.mjs";

const seat = Number(process.env.SEAT);
const ceremonyId = process.env.CEREMONY_ID || "";
const uid = process.getuid();
const pid = process.pid;
if (![0, 1, 2].includes(seat)) throw new Error("REFUSED: seat must be 0, 1 or 2");
if (ceremonyId.length < 8) throw new Error("REFUSED: ceremony id is too short");

const signingKey = ledger.sampleSigningKey();
const verifyingKey = ledger.signatureVerifyingKey(signingKey);
const record = { seat, uid, pid, ceremonyId, verifyingKey };
const message = seatMessage(record);
const signature = ledger.signData(signingKey, message);
const proof = { tag: signature.tag, value: signature.value };
if (!ledger.verifySignature(verifyingKey, message, proof)) throw new Error("REFUSED: seat signature did not verify");

const keyFile = process.env.SEAT_KEY_FILE;
if (keyFile) {
  mkdirSync(dirname(keyFile), { recursive: true, mode: 0o700 });
  writeFileSync(keyFile, `${JSON.stringify(signingKey)}\n`, { mode: 0o600 });
  chmodSync(keyFile, 0o600);
}

process.stdout.write(`${JSON.stringify({ ...record, proof })}\n`);
