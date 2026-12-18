// One seat process. The signing key is not written and is not printed.
// Stdout is the public record only: verifying key plus a proof this process holds the key.
import * as ledger from "@midnightntwrk/ledger-v9";

const seat = Number(process.env.SEAT);
const ceremonyId = process.env.CEREMONY_ID || "";
const pid = process.pid;
if (![0, 1, 2].includes(seat)) throw new Error("REFUSED: seat must be 0, 1 or 2");
if (ceremonyId.length < 8) throw new Error("REFUSED: ceremony id is too short");

const signingKey = ledger.sampleSigningKey();
const verifyingKey = ledger.signatureVerifyingKey(signingKey);
const message = Buffer.from(`qvitrn-seat:${seat}:${pid}:${ceremonyId}:${verifyingKey.value}`);
const signature = ledger.signData(signingKey, message);
const proof = { tag: signature.tag, value: signature.value };
if (proof.tag !== "schnorr" || typeof proof.value !== "string" || proof.value.length < 32) {
  throw new Error("REFUSED: seat signature was empty");
}
if (!ledger.verifySignature(verifyingKey, message, signature)) {
  throw new Error("REFUSED: seat signature did not verify");
}
process.stdout.write(`${JSON.stringify({ seat, pid, ceremonyId, verifyingKey, proof })}\n`);
