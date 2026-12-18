import test from "node:test";
import assert from "node:assert/strict";
import * as ledger from "@midnightntwrk/ledger-v9";
import { restore, shamirSelfTest, shamirSelfTestOk, splitSecret } from "./shamir.mjs";
import {
  FROZEN_CONTRACTS,
  assertNotFrozen,
  isFrozen,
  loudOneKeyWarning,
  standardNewDeployFinal,
  warnIfOneKey,
} from "./deploy-final.mjs";
import {
  assertCommittee,
  assembleCommittee,
  assembleHolders,
  holderMessage,
  assembleSeats,
  seatMessage,
  committeeKeySha256FromIndexerHex,
  committeeKeySha256FromVerifyingKey,
  generateCommittee,
  generateMember,
  onSecp256k1,
  refuseBadCommitteeBeforeDeploy,
} from "./keys.mjs";
import { buildReplaceUpdate, committeeAuthority, compareReadback, publicRecord, safeError } from "./handoff.mjs";

test("shamir restores two shares and refuses one or a wrong share", () => {
  const result = shamirSelfTest();
  assert.equal(result.restoreTwo, "pass");
  assert.equal(result.refuseOne, "pass");
  assert.equal(result.refuseWrong, "pass");
  assert.equal(shamirSelfTestOk(result), true);
  const printed = JSON.stringify(result);
  assert.equal(printed.includes("pass"), true);
  assert.equal(/[0-9a-f]{64}/.test(printed), false);
});

test("a tampered share does not restore, and one share does not", () => {
  const secret = Buffer.from("11".repeat(32), "hex");
  const shares = splitSecret(secret);
  assert.equal(restore([shares[0]]), null);
  const bad = { x: shares[2].x, y: Buffer.from(shares[2].y) };
  bad.y[3] ^= 0x5a;
  assert.equal(restore([shares[1], bad]), null);
  const opened = restore([shares[0], shares[1]]);
  assert.ok(opened && opened.equals(secret));
  opened.fill(0);
  for (const share of shares) share.y.fill(0);
});

test("three holder ids assemble and one id is refused", () => {
  const challenge = "coordinator-challenge-01";
  const tickets = [0, 1, 2].map((seat) => {
    const member = generateMember(`holder-seat-${seat}-ceremony`, seat);
    const ticket = {
      seat,
      holderId: (10 + seat).toString(16).padStart(32, "0"),
      ceremonyId: member.ceremonyId,
      verifyingKey: member.verifyingKey,
    };
    const proof = ledger.signData(member.signingKey, holderMessage(ticket, challenge));
    return { ...ticket, proof: { tag: proof.tag, value: proof.value } };
  });
  assert.equal(assembleHolders(tickets, challenge), true);
  assert.throws(() => assembleHolders(tickets.map((ticket) => ({ ...ticket, holderId: tickets[0].holderId })), challenge), /three ids/);
  assert.throws(() => assembleHolders(tickets.map((ticket) => ({ ...ticket, signingKey: { tag: "schnorr", value: "11".repeat(32) } })), challenge), /signing key/);
  assert.throws(() => assembleHolders(tickets, "short"), /challenge/);
});

test("three uids assemble and one uid is refused", () => {
  const seats = [0, 1, 2].map((seat) => {
    const member = generateMember(`uid-seat-${seat}-ceremony`, seat);
    const record = {
      seat,
      uid: 1000 + seat,
      pid: 2000 + seat,
      ceremonyId: member.ceremonyId,
      verifyingKey: member.verifyingKey,
    };
    const proof = ledger.signData(member.signingKey, seatMessage(record));
    return { ...record, proof: { tag: proof.tag, value: proof.value } };
  });
  assert.equal(assembleSeats(seats), true);
  assert.throws(() => assembleSeats(seats.map((seat) => ({ ...seat, uid: 1000 }))), /three users/);
  assert.throws(() => assembleSeats(seats.map((seat) => ({ ...seat, signingKey: { tag: "schnorr", value: "11".repeat(32) } }))), /signing key/);
  assert.throws(() => assembleSeats(seats.map((seat) => ({ ...seat, uid: 0 }))), /non-root/);
  assert.throws(() => assembleSeats(seats.map((seat) => ({ ...seat, proof: { tag: "schnorr", value: "ab".repeat(64) } }))), /did not verify/);
});

test("a single invocation is refused for a production committee", () => {
  const oneRun = generateCommittee();
  assert.throws(() => assembleCommittee(oneRun), /three ceremony ids/);
  const members = [0, 1, 2].map((seat) => generateMember(`operator-${seat}-ceremony`, seat));
  assert.equal(assembleCommittee(members), true);
});

test("three generated keys are 32-byte curve points and a bad list deploys nothing", () => {
  const members = generateCommittee();
  assert.equal(members.length, 3);
  for (const member of members) {
    assert.equal(member.verifyingKey.value.length, 64);
    assert.equal(onSecp256k1(member.verifyingKey.value), true);
    assert.equal(committeeKeySha256FromVerifyingKey(member.verifyingKey).length, 64);
  }
  let called = false;
  assert.throws(
    () => refuseBadCommitteeBeforeDeploy(members.slice(0, 2), () => {
      called = true;
    }),
    /REFUSED: a handoff committee must be three keys/,
  );
  assert.equal(called, false);
  const bad = members.map((member) => ({ ...member }));
  bad[0] = {
    signingKey: bad[0].signingKey,
    verifyingKey: { tag: "schnorr", value: "00".repeat(32) },
  };
  assert.throws(() => assertCommittee(bad), /REFUSED:/);
  assert.equal(called, false);
});

test("Mode 1 public committee hash matches the tagged indexer key", () => {
  const indexerKey = "6d69646e696768743a7369676e61747572652d766572696679696e672d6b65795b76315d3ad22bcaae65f6d6c0af735657f202300370c14cf55434273acc73de7f03b9d1ae";
  assert.equal(
    committeeKeySha256FromIndexerHex(indexerKey),
    "4838db360ab723d05e1b044226b5771a428f480831fdcdff8ab13008b083712f",
  );
  const raw = indexerKey.slice(-64);
  assert.equal(
    committeeKeySha256FromVerifyingKey({ tag: "schnorr", value: raw }),
    "4838db360ab723d05e1b044226b5771a428f480831fdcdff8ab13008b083712f",
  );
});

test("readback mismatch lists length, threshold, counter, and key hashes", () => {
  const members = generateCommittee();
  const expected = {
    length: 3,
    threshold: 2,
    counter: 2,
    committeeKeySha256: members.map((member) => committeeKeySha256FromVerifyingKey(member.verifyingKey)),
    verifierKeys: [],
  };
  assert.deepEqual(compareReadback({ ...expected }, expected), []);
  const problems = compareReadback({ ...expected, length: 1, threshold: 1, committeeKeySha256: [] }, expected);
  assert.ok(problems.some((problem) => problem.startsWith("length")));
  assert.ok(problems.some((problem) => problem.startsWith("threshold")));
  assert.ok(problems.some((problem) => problem.includes("sha256")));
});

test("frozen contracts are refused before a maintenance update", () => {
  for (const address of Object.values(FROZEN_CONTRACTS)) {
    assert.equal(isFrozen(address), true);
    assert.throws(() => assertNotFrozen(address), /REFUSED:/);
  }
  assert.equal(isFrozen("ab".repeat(32)), false);
});

test("a one-key final step warns and does not pretend a handoff happened", async () => {
  const lines = [];
  const out = await standardNewDeployFinal({
    address: "cd".repeat(32),
    readAuthority: async () => ({ committee: [{}], threshold: 1, counter: 1 }),
    log: (line) => lines.push(line),
  });
  assert.equal(out.handedOff, false);
  assert.equal(out.warned, true);
  assert.match(lines.join("\n"), /LOUD WARNING/);
  assert.match(loudOneKeyWarning("cd".repeat(32)), /ONE-KEY/);
  assert.equal(warnIfOneKey({ committee: [] }, "cd".repeat(32), () => {}), false);
});

test("handoff update carries one deploy-key signature and a 2-of-3 authority", () => {
  const members = generateCommittee();
  const deploy = ledger.sampleSigningKey();
  const next = committeeAuthority(members, 2, 2);
  const update = buildReplaceUpdate({
    address: "ab".repeat(32),
    againstCounter: 1,
    nextAuthority: next,
    signers: [{ index: 0, signingKey: deploy }],
  });
  assert.equal(update.signatures.length, 1);
  assert.equal(update.updates.length, 1);
  const two = buildReplaceUpdate({
    address: "ab".repeat(32),
    againstCounter: 2,
    nextAuthority: committeeAuthority([], 1, 3),
    signers: [
      { index: 0, signingKey: members[0].signingKey },
      { index: 1, signingKey: members[1].signingKey },
    ],
  });
  assert.equal(two.signatures.length, 2);
});

test("a public record rejects key fields and redacts known secrets", () => {
  const secret = "aa".repeat(32);
  assert.equal(safeError(new Error(`failed ${secret}`), [secret]).includes(secret), false);
  assert.throws(() => publicRecord({ signingKey: "nope" }, []), /signingKey/);
  const clean = publicRecord({ address: "ab".repeat(32), tx: "cd".repeat(32), committeeKeySha256: ["ee".repeat(32)] }, [secret]);
  assert.equal(clean.address.length, 64);
});
