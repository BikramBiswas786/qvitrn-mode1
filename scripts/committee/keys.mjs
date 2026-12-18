// Committee verifying keys for a maintenance handoff.
// Signing keys are never logged here. Validation runs before any deploy.
import { createHash } from "node:crypto";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import * as ledger from "@midnightntwrk/ledger-v9";

const HEX32 = /^[0-9a-f]{64}$/;
// Indexer tag, checked against Mode 1's public committee key hash.
export const VERIFYING_KEY_TAG = Buffer.from("midnight:signature-verifying-key[v1]:");

export function sha256Hex(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

/** SHA-256 of the tagged indexer encoding. Matches evidence/maintenance.json committeeKeySha256. */
export function committeeKeySha256FromVerifyingKey(verifyingKey) {
  const raw = Buffer.from(verifyingKey.value, "hex");
  return sha256Hex(Buffer.concat([VERIFYING_KEY_TAG, raw]));
}

export function committeeKeySha256FromIndexerHex(indexerKeyHex) {
  return sha256Hex(Buffer.from(indexerKeyHex, "hex"));
}

export function onSecp256k1(hex32) {
  if (!HEX32.test(hex32)) return false;
  try {
    secp256k1.Point.fromHex(`02${hex32}`);
    return true;
  } catch {
    try {
      secp256k1.Point.fromHex(`03${hex32}`);
      return true;
    } catch {
      return false;
    }
  }
}

function signingShape(key) {
  return !!key && key.tag === "schnorr" && typeof key.value === "string" && HEX32.test(key.value);
}

/**
 * Throws when a verifying key is the wrong length or not a secp256k1 x-coordinate.
 * Also asks the ledger, which rejects a malformed Schnorr key.
 */
export function assertVerifyingKey(verifyingKey) {
  if (!verifyingKey || verifyingKey.tag !== "schnorr" || typeof verifyingKey.value !== "string") {
    throw new Error("REFUSED: committee verifying key is missing");
  }
  if (!HEX32.test(verifyingKey.value)) {
    throw new Error("REFUSED: committee verifying key length is not 32 bytes");
  }
  if (!onSecp256k1(verifyingKey.value)) {
    throw new Error("REFUSED: committee verifying key is not a point on the curve");
  }
  try {
    const authority = new ledger.ContractMaintenanceAuthority([verifyingKey], 1, 0n);
    if (authority.committee.length !== 1) throw new Error("length");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.startsWith("REFUSED:")) throw error;
    throw new Error("REFUSED: committee verifying key was rejected by the ledger");
  }
}

export function assertSigningKey(signingKey, verifyingKey) {
  if (!signingShape(signingKey)) throw new Error("REFUSED: committee signing key length is not 32 bytes");
  let derived;
  try {
    derived = ledger.signatureVerifyingKey(signingKey);
  } catch {
    throw new Error("REFUSED: committee signing key was rejected by the ledger");
  }
  if (!derived || derived.value !== verifyingKey.value) {
    throw new Error("REFUSED: committee signing key does not match its verifying key");
  }
}

/**
 * Three distinct verifying keys, each 32 bytes and on the curve, threshold two.
 * Throws before the caller is allowed to deploy.
 */
export function assertCommittee(members) {
  if (!Array.isArray(members) || members.length !== 3) {
    throw new Error("REFUSED: a handoff committee must be three keys");
  }
  const seen = new Set();
  for (const member of members) {
    assertVerifyingKey(member?.verifyingKey);
    assertSigningKey(member?.signingKey, member.verifyingKey);
    if (seen.has(member.verifyingKey.value)) throw new Error("REFUSED: duplicate committee verifying key");
    seen.add(member.verifyingKey.value);
  }
  try {
    const authority = new ledger.ContractMaintenanceAuthority(members.map((member) => member.verifyingKey), 2, 0n);
    if (authority.threshold !== 2 || authority.committee.length !== 3) {
      throw new Error("REFUSED: ledger did not keep a 2-of-3 committee");
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REFUSED:")) throw error;
    throw new Error("REFUSED: ledger rejected the 2-of-3 committee");
  }
  return true;
}

/** Generate three keys and validate them. No network.
 *  One invocation is one operator. A production deploy must not use this.
 *  Use generateMember three times and assembleCommittee. */
export function generateCommittee() {
  const ceremonyId = "single-invocation";
  const members = [0, 1, 2].map((seat) => {
    const signingKey = ledger.sampleSigningKey();
    const verifyingKey = ledger.signatureVerifyingKey(signingKey);
    return { signingKey, verifyingKey, ceremonyId, seat };
  });
  assertCommittee(members);
  return members;
}

/** One seat, one process. The caller supplies a ceremony id that the other two seats must not reuse. */
export function generateMember(ceremonyId, seat) {
  if (typeof ceremonyId !== "string" || ceremonyId.length < 8 || ceremonyId === "single-invocation") {
    throw new Error("REFUSED: a member ceremony needs its own id");
  }
  if (![0, 1, 2].includes(seat)) throw new Error("REFUSED: seat must be 0, 1 or 2");
  const signingKey = ledger.sampleSigningKey();
  const verifyingKey = ledger.signatureVerifyingKey(signingKey);
  const member = { signingKey, verifyingKey, ceremonyId, seat };
  assertVerifyingKey(member.verifyingKey);
  assertSigningKey(member.signingKey, member.verifyingKey);
  return member;
}

/**
 * Three seats that already proved they hold their own keys.
 * The assembled record is public. A signing key in it is a refusal, not a convenience.
 * Distinct Unix uids are required. Root is not a seat. One uid is one person, not three.
 */
export function holderMessage(ticket, challenge) {
  return Buffer.from(
    `qvitrn-holder:${challenge}:${ticket.seat}:${ticket.holderId}:${ticket.ceremonyId}:${ticket.verifyingKey.value}`,
  );
}

/**
 * Three holders, each on their own machine. The coordinator sees tickets only.
 * A uid is not a person. A signing key in a ticket is a refusal.
 */
export function assembleHolders(tickets, challenge) {
  if (typeof challenge !== "string" || challenge.length < 16) {
    throw new Error("REFUSED: the coordinator challenge is missing");
  }
  if (!Array.isArray(tickets) || tickets.length !== 3) throw new Error("REFUSED: three holders are required");
  const holders = new Set();
  const ceremonies = new Set();
  const keys = new Set();
  const indexes = new Set();
  for (const ticket of tickets) {
    if (!ticket || Object.prototype.hasOwnProperty.call(ticket, "signingKey")) {
      throw new Error("REFUSED: a holder ticket must not carry a signing key");
    }
    assertVerifyingKey(ticket.verifyingKey);
    if (typeof ticket.holderId !== "string" || !/^[0-9a-f]{32}$/.test(ticket.holderId)) {
      throw new Error("REFUSED: each holder needs their own id");
    }
    if (typeof ticket.ceremonyId !== "string" || ticket.ceremonyId.length < 8) {
      throw new Error("REFUSED: each holder needs their own ceremony id");
    }
    if (![0, 1, 2].includes(ticket.seat)) throw new Error("REFUSED: seat must be 0, 1 or 2");
    holders.add(ticket.holderId);
    ceremonies.add(ticket.ceremonyId);
    keys.add(ticket.verifyingKey.value);
    indexes.add(ticket.seat);
  }
  if (holders.size !== 3) throw new Error("REFUSED: three holders must be three ids, not one person");
  if (ceremonies.size !== 3) throw new Error("REFUSED: a production committee needs three ceremony ids");
  if (keys.size !== 3) throw new Error("REFUSED: duplicate committee verifying key");
  if (indexes.size !== 3) throw new Error("REFUSED: the three seats must be 0, 1 and 2");
  for (const ticket of tickets) {
    let ok = false;
    try {
      ok = ledger.verifySignature(ticket.verifyingKey, holderMessage(ticket, challenge), ticket.proof);
    } catch {
      ok = false;
    }
    if (!ok) throw new Error("REFUSED: the holder proof did not verify");
  }
  const authority = new ledger.ContractMaintenanceAuthority(tickets.map((ticket) => ticket.verifyingKey), 2, 0n);
  if (authority.threshold !== 2 || authority.committee.length !== 3) {
    throw new Error("REFUSED: ledger did not keep a 2-of-3 committee");
  }
  return true;
}

export function seatMessage(seat) {
  return Buffer.from(
    `qvitrn-seat:${seat.seat}:${seat.uid}:${seat.pid}:${seat.ceremonyId}:${seat.verifyingKey.value}`,
  );
}

export function assertSeatProof(seat) {
  if (!seat?.proof || seat.proof.tag !== "schnorr" || typeof seat.proof.value !== "string" || seat.proof.value.length < 32) {
    throw new Error("REFUSED: the seat did not prove it holds the key");
  }
  let ok = false;
  try {
    ok = ledger.verifySignature(seat.verifyingKey, seatMessage(seat), seat.proof);
  } catch {
    ok = false;
  }
  if (!ok) throw new Error("REFUSED: the seat proof did not verify");
}

export function assembleSeats(seats) {
  if (!Array.isArray(seats) || seats.length !== 3) {
    throw new Error("REFUSED: three seats are required");
  }
  const ceremonies = new Set();
  const uids = new Set();
  const keys = new Set();
  const indexes = new Set();
  for (const seat of seats) {
    if (!seat || Object.prototype.hasOwnProperty.call(seat, "signingKey")) {
      throw new Error("REFUSED: a seat record must not carry a signing key");
    }
    assertVerifyingKey(seat.verifyingKey);
    if (typeof seat.ceremonyId !== "string" || seat.ceremonyId.length < 8 || seat.ceremonyId === "single-invocation") {
      throw new Error("REFUSED: each seat needs its own ceremony id");
    }
    if (!Number.isInteger(seat.uid) || seat.uid <= 0) {
      throw new Error("REFUSED: a seat uid must be a non-root user");
    }
    if (![0, 1, 2].includes(seat.seat)) throw new Error("REFUSED: seat must be 0, 1 or 2");
    ceremonies.add(seat.ceremonyId);
    uids.add(seat.uid);
    keys.add(seat.verifyingKey.value);
    indexes.add(seat.seat);
  }
  if (ceremonies.size !== 3) throw new Error("REFUSED: a production committee needs three ceremony ids");
  if (uids.size !== 3) throw new Error("REFUSED: three seats must be three users, not one operator");
  if (keys.size !== 3) throw new Error("REFUSED: duplicate committee verifying key");
  if (indexes.size !== 3) throw new Error("REFUSED: the three seats must be 0, 1 and 2");
  for (const seat of seats) assertSeatProof(seat);
  const authority = new ledger.ContractMaintenanceAuthority(
    seats.map((seat) => seat.verifyingKey),
    2,
    0n,
  );
  if (authority.threshold !== 2 || authority.committee.length !== 3) {
    throw new Error("REFUSED: ledger did not keep a 2-of-3 committee");
  }
  return true;
}

/**
 * Three processes that proved they hold their own keys.
 * A signing key in the record is refused. One pid is one process, not three.
 * This is the check that runs when the kernel cannot create a second uid.
 */
export function assembleProcesses(seats) {
  if (!Array.isArray(seats) || seats.length !== 3) throw new Error("REFUSED: three seats are required");
  const ceremonies = new Set();
  const pids = new Set();
  const keys = new Set();
  const indexes = new Set();
  for (const seat of seats) {
    if (!seat || Object.prototype.hasOwnProperty.call(seat, "signingKey")) {
      throw new Error("REFUSED: a seat record must not carry a signing key");
    }
    assertVerifyingKey(seat.verifyingKey);
    if (typeof seat.ceremonyId !== "string" || seat.ceremonyId.length < 8) {
      throw new Error("REFUSED: each seat needs its own ceremony id");
    }
    if (!Number.isInteger(seat.pid) || seat.pid <= 1) throw new Error("REFUSED: seat pid is not a process");
    if (![0, 1, 2].includes(seat.seat)) throw new Error("REFUSED: seat must be 0, 1 or 2");
    ceremonies.add(seat.ceremonyId);
    pids.add(seat.pid);
    keys.add(seat.verifyingKey.value);
    indexes.add(seat.seat);
  }
  if (ceremonies.size !== 3) throw new Error("REFUSED: a production committee needs three ceremony ids");
  if (pids.size !== 3) throw new Error("REFUSED: three seats must be three processes, not one invocation");
  if (keys.size !== 3) throw new Error("REFUSED: duplicate committee verifying key");
  if (indexes.size !== 3) throw new Error("REFUSED: the three seats must be 0, 1 and 2");
  for (const seat of seats) assertSeatProof(seat);
  const authority = new ledger.ContractMaintenanceAuthority(seats.map((seat) => seat.verifyingKey), 2, 0n);
  if (authority.threshold !== 2 || authority.committee.length !== 3) {
    throw new Error("REFUSED: ledger did not keep a 2-of-3 committee");
  }
  return true;
}

/**
 * Three members from three ceremony ids. Refuses a single-invocation committee.
 * Distinct keys are necessary and not sufficient: the ceremony ids must differ too.
 */
export function assembleCommittee(members) {
  assertCommittee(members);
  const ceremonies = new Set(members.map((member) => member.ceremonyId));
  if (ceremonies.size !== 3 || ceremonies.has("single-invocation") || ceremonies.has(undefined)) {
    throw new Error("REFUSED: a production committee needs three ceremony ids, not one script run");
  }
  const seats = new Set(members.map((member) => member.seat));
  if (seats.size !== 3) throw new Error("REFUSED: the three seats must be 0, 1 and 2");
  return true;
}

/**
 * Validate first. `deploy` is not called when the list is bad.
 * Returns whatever `deploy` returns.
 */
export function refuseBadCommitteeBeforeDeploy(members, deploy) {
  assertCommittee(members);
  return deploy();
}

export function maskKeyMaterial(members) {
  if (process.env.GITHUB_ACTIONS !== "true") return;
  for (const member of members) {
    const value = member?.signingKey?.value;
    if (typeof value === "string" && value.length >= 8) process.stdout.write(`::add-mask::${value}\n`);
  }
}
