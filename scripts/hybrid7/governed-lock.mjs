// Governed-lock checks for a hybrid-7 deploy. No network. No key material is printed.
import { assertCommittee } from "../committee/keys.mjs";

export const HYBRID6 = "58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df";

const FROZEN = new Set([
  "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c",
  "7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2",
  "ca9d320d58383b9d78caf4eb16b212620749a229e93d65a568739a82fc7d5b39",
  "36b1f29bad7d3b02cc753bfea3104269dfbc0f636bbd3d51a6890dcd6704b78a",
  "8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a",
  "8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e",
  "949d4b7abd0008f71413d4d95c240e061faa168c69a052a4419fd7d29b42e5b6",
  HYBRID6,
]);

export function normalizeAddress(address) {
  return String(address ?? "").replace(/^0x/, "").trim().toLowerCase();
}

export function assertNotFrozen(address) {
  const hex = normalizeAddress(address);
  if (FROZEN.has(hex)) throw new Error(`REFUSED: ${hex.slice(0, 8)}… is frozen. No maintenance update was sent.`);
}

/**
 * A hybrid-7 deploy must hand off to three distinct keys, threshold two,
 * unless the caller explicitly labels an immutable lock.
 * Signing keys are validated and never returned.
 */
export function assertHybrid7Lock(members, { immutable = false } = {}) {
  if (immutable) {
    if (!Array.isArray(members) || members.length !== 0) {
      throw new Error("REFUSED: an immutable lock is an explicit empty committee, not a partial handoff");
    }
    return { length: 0, threshold: 1, immutable: true };
  }
  assertCommittee(members);
  return { length: 3, threshold: 2, immutable: false };
}

export function assertReadback(expected, actual) {
  const problems = [];
  if (!actual) problems.push("indexer returned no maintenance authority");
  else {
    if (actual.length !== expected.length) problems.push("committee length mismatch");
    if (actual.threshold !== expected.threshold) problems.push("threshold mismatch");
    if (expected.immutable && actual.length !== 0) problems.push("immutable lock still has committee keys");
  }
  if (problems.length) throw new Error(`REFUSED: ${problems.join("; ")}`);
  return true;
}
