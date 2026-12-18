// Coordinator. Reads three ticket files and the challenge. Never a signing key.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { assembleHolders } from "./keys.mjs";

const challenge = process.env.CHALLENGE || "";
const paths = process.argv.slice(2);
if (paths.length !== 3) throw new Error("REFUSED: pass three ticket files");
const tickets = paths.map((path) => JSON.parse(readFileSync(path, "utf8")));
if (!assembleHolders(tickets, challenge)) throw new Error("assemble failed");
const record = {
  at: new Date().toISOString(),
  challengeSha256: createHash("sha256").update(challenge).digest("hex"),
  holders: tickets.map((ticket) => ({
    seat: ticket.seat,
    holderId: ticket.holderId,
    ceremonyId: ticket.ceremonyId,
    verifyingKeySha256: createHash("sha256").update(ticket.verifyingKey.value).digest("hex"),
  })),
  signingKeysInTickets: false,
  note: "Three holder ids. Each signing key stayed in that holder's directory. This run is the ceremony. It is not a claim that three people have already executed it, and it is not FIPS.",
};
const out = process.env.HOLDER_RECORD || "evidence/committee-three-holders.json";
writeFileSync(out, `${JSON.stringify(record, null, 2)}\n`);
console.log(JSON.stringify({ ok: true, holders: record.holders.map((holder) => holder.holderId) }));
