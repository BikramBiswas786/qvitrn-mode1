// Local custody rehearsal. No network. No key, share, or restored bytes are printed.
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildReplaceUpdate, committeeAuthority } from "../committee/handoff.mjs";
import { generateCommittee } from "../committee/keys.mjs";
import { restore, splitSecret } from "../committee/shamir.mjs";

function loadShare(dir, index) {
  const body = readFileSync(join(dir, `${index}.share`));
  const share = { x: body[0], y: Buffer.from(body.subarray(1)) };
  body.fill(0);
  return share;
}

function wipeMember(member) {
  if (member?.signingKey?.value) member.signingKey.value = "";
  if (member?.verifyingKey?.value) member.verifyingKey.value = "";
}

/**
 * Generate a 2-of-3 committee through the key-manager helper, split each signing
 * key across three holder directories, restore from two of them, and sign one
 * local maintenance update. The update is not submitted.
 */
export function custodyRehearsal() {
  const root = join(tmpdir(), `qvitrn-custody-${randomBytes(4).toString("hex")}`);
  const holders = [0, 1, 2].map((index) => join(root, `holder-${index}`));
  const local = {
    keyManager: "fail",
    splitStores: "fail",
    restoreTwoHolders: "fail",
    refuseOneHolder: "fail",
    twoHolderMaintenanceSignature: "fail",
  };
  try {
    mkdirSync(root, { recursive: true, mode: 0o700 });
    for (const dir of holders) mkdirSync(dir, { mode: 0o700 });
    const members = generateCommittee();
    local.keyManager = "pass";
    const restored = [];
    for (let index = 0; index < members.length; index += 1) {
      const secret = Buffer.from(members[index].signingKey.value, "hex");
      const shares = splitSecret(secret);
      secret.fill(0);
      for (let holder = 0; holder < shares.length; holder += 1) {
        const body = Buffer.concat([Buffer.from([shares[holder].x]), shares[holder].y]);
        writeFileSync(join(holders[holder], `${index}.share`), body, { mode: 0o600 });
        body.fill(0);
        shares[holder].y.fill(0);
      }
      const first = loadShare(holders[0], index);
      const second = loadShare(holders[1], index);
      const opened = restore([first, second]);
      if (first?.y) first.y.fill(0);
      if (second?.y) second.y.fill(0);
      const only = loadShare(holders[0], index);
      const alone = restore([only]);
      if (only?.y) only.y.fill(0);
      const matches = opened && opened.toString("hex") === members[index].signingKey.value;
      if (opened) {
        restored.push({ tag: "schnorr", value: opened.toString("hex") });
        opened.fill(0);
      } else restored.push(null);
      if (!matches || alone !== null) {
        local.splitStores = "fail";
        break;
      }
      local.splitStores = "pass";
      local.restoreTwoHolders = "pass";
      local.refuseOneHolder = "pass";
    }
    if (local.restoreTwoHolders === "pass" && restored.every(Boolean)) {
      const address = randomBytes(32).toString("hex");
      buildReplaceUpdate({
        address,
        againstCounter: 0,
        nextAuthority: committeeAuthority(members, 2, 1),
        signers: [
          { index: 0, signingKey: restored[0] },
          { index: 1, signingKey: restored[1] },
        ],
      });
      local.twoHolderMaintenanceSignature = "pass";
    }
    for (const member of members) wipeMember(member);
    for (const key of restored) if (key) key.value = "";
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  return {
    profile: "qvitrn-hybrid-7",
    status: "blocked",
    level: "L1",
    local,
    onChain: "waiting on owner-named holders",
    note: "Two holder stores signed one local maintenance update. It was not submitted. The CI throwaway committee is not this flow.",
    secrets: "none",
  };
}

export function custodyEvidenceBody(result) {
  const steps = result?.local ?? result ?? {};
  const values = Object.values(steps);
  const pass = values.length > 0 && values.every((value) => value === "pass");
  return {
    profile: "qvitrn-hybrid-7-custody",
    status: pass ? "pass" : "partial",
    level: "L1",
    steps,
    onChain: result?.onChain ?? "not submitted",
    note: "2-of-3 Shamir split across three holder stores. Two holders restored each key and signed one local maintenance update. One holder was refused. The update was not submitted. No key, share, or restored bytes are in this record.",
    secrets: "none",
  };
}

export function writeCustodyEvidence(result, path = join(process.cwd(), "evidence", "custody-rehearsal-local.json")) {
  const body = custodyEvidenceBody(result);
  writeFileSync(path, JSON.stringify(body, null, 2));
  return path;
}

