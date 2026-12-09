// Build a maintenance handoff and compare the indexer readback.
// Signing keys are used only to sign. They are not returned and not logged.
import * as ledger from "@midnightntwrk/ledger-v9";
import { committeeKeySha256FromIndexerHex, committeeKeySha256FromVerifyingKey, sha256Hex } from "./keys.mjs";
import { assertNotFrozen } from "./deploy-final.mjs";

export function redact(text, secrets) {
  let out = String(text ?? "");
  for (const secret of secrets ?? []) {
    if (typeof secret === "string" && secret.length >= 16) out = out.split(secret).join("[redacted]");
  }
  return out;
}

export function safeError(error, secrets = []) {
  const parts = [];
  let cur = error;
  const seen = new Set();
  for (let i = 0; i < 6 && cur && !seen.has(cur); i += 1) {
    seen.add(cur);
    const message = cur instanceof Error ? cur.message : typeof cur === "string" ? cur : "";
    if (message) parts.push(message);
    cur = cur?.cause;
  }
  return redact(parts.join(" | "), secrets).slice(0, 800);
}

export function circuitVerifierDigests(stateHex) {
  if (!stateHex || typeof stateHex !== "string") return [];
  const hex = stateHex.replace(/^0x/, "");
  const state = ledger.ContractState.deserialize(Uint8Array.from(Buffer.from(hex, "hex")));
  const rows = [];
  for (const op of state.operations()) {
    const raw = state.operation(op)?.verifierKey;
    if (!raw) continue;
    const bytes = Buffer.from(raw);
    rows.push({ op: String(op), bytes: bytes.length, sha256: sha256Hex(bytes) });
  }
  return rows;
}

export function readbackFromIndexer(body) {
  const contract = body?.data?.contract ?? body?.contract ?? null;
  const authority = contract?.maintenanceAuthority ?? body?.maintenanceAuthority ?? null;
  if (!authority) return null;
  const committee = Array.isArray(authority.committee) ? authority.committee : [];
  return {
    length: committee.length,
    threshold: Number(authority.threshold),
    counter: Number(authority.counter),
    committeeKeySha256: committee.map((member) => committeeKeySha256FromIndexerHex(member.key)),
    verifierKeys: circuitVerifierDigests(contract?.state),
  };
}

export function expectedCommitteeReadback(members, { counter, verifierKeys = [] }) {
  return {
    length: 3,
    threshold: 2,
    counter,
    committeeKeySha256: members.map((member) => committeeKeySha256FromVerifyingKey(member.verifyingKey)),
    verifierKeys,
  };
}

export function compareReadback(actual, expected) {
  const problems = [];
  if (!actual) return ["indexer returned no maintenance authority"];
  if (actual.length !== expected.length) problems.push(`length ${actual.length} != ${expected.length}`);
  if (actual.threshold !== expected.threshold) problems.push(`threshold ${actual.threshold} != ${expected.threshold}`);
  if (actual.counter !== expected.counter) problems.push(`counter ${actual.counter} != ${expected.counter}`);
  const got = [...(actual.committeeKeySha256 ?? [])].map(String).sort();
  const want = [...(expected.committeeKeySha256 ?? [])].map(String).sort();
  if (got.join(",") !== want.join(",")) problems.push("committee verifying-key sha256 mismatch");
  const digest = (rows) => (rows ?? []).map((row) => `${row.op}:${row.sha256}`).sort().join(",");
  if (digest(actual.verifierKeys) !== digest(expected.verifierKeys)) problems.push("verifier key sha256 mismatch");
  return problems;
}

function signingKeyOf(value) {
  if (value && typeof value === "object" && value.tag === "schnorr" && typeof value.value === "string") return value;
  if (typeof value === "string" && /^[0-9a-f]{64}$/.test(value)) return { tag: "schnorr", value };
  throw new Error("REFUSED: deploy key is not a schnorr signing key");
}

/**
 * Maintenance update that replaces the authority, signed by `signers`.
 * `signers` entries are { index, signingKey } into the CURRENT committee.
 * The new authority's counter is `nextCounter`. The update is valid against `againstCounter`.
 */
export function buildReplaceUpdate({ address, againstCounter, nextAuthority, signers }) {
  assertNotFrozen(address);
  let update = new ledger.MaintenanceUpdate(address, [new ledger.ReplaceAuthority(nextAuthority)], BigInt(againstCounter));
  for (const signer of signers) {
    update = update.addSignature(BigInt(signer.index), ledger.signData(signingKeyOf(signer.signingKey), update.dataToSign));
  }
  return update;
}

export function committeeAuthority(members, threshold, counter) {
  return new ledger.ContractMaintenanceAuthority(
    members.map((member) => member.verifyingKey),
    threshold,
    BigInt(counter),
  );
}

/** Unproven preview transaction bytes for a maintenance update. No contract proof. */
export async function maintenanceTxBytes(update) {
  const noProof = { check: async () => [], prove: async () => new Uint8Array(), lookupKey: async () => undefined };
  const unproven = ledger.Transaction.fromParts(
    "preview",
    undefined,
    undefined,
    ledger.Intent.new(new Date(Date.now() + 3600_000)).addMaintenanceUpdate(update),
  );
  const unbound = await unproven.prove(noProof, ledger.CostModel.initialCostModel());
  return unbound.serialize();
}

export function publicRecord(value, secrets) {
  const text = redact(JSON.stringify(value), secrets);
  const parsed = JSON.parse(text);
  const forbidden = ["signingKey", "seed", "passphrase", "preimage", "secret", "share"];
  const walk = (node, path) => {
    if (!node || typeof node !== "object") return;
    for (const key of Object.keys(node)) {
      if (forbidden.some((word) => key.toLowerCase().includes(word.toLowerCase()))) {
        throw new Error(`REFUSED: public record has ${path.concat(key).join(".")}`);
      }
      walk(node[key], path.concat(key));
    }
  };
  walk(parsed, []);
  return parsed;
}
