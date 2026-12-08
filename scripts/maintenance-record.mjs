// Maintenance readback. An evidence contract is incomplete without committee
// length, threshold, counter, and a SHA-256 of every verifier key.
// Lock names are maintenance settings, not Mode 1 / Mode 2:
//   immutable lock = empty committee
//   governed lock  = at least 3 keys and threshold 2 or more
// A 2-of-2 committee is not a governed lock.
// A one-key committee is the only Contract Maintenance Authority Midnight
// currently installs. It is not an immutable lock. A spend on it warns.
// Emptying it removes the verifier-key upgrade path Midnight documents.

export function lockName(length, threshold) {
  if (length === 0) return "immutable lock";
  if (typeof length === "number" && length >= 3 && typeof threshold === "number" && threshold >= 2) {
    return "governed lock";
  }
  if (length === 1 && threshold === 1) return "one-key committee";
  return "not an allowed maintenance state";
}

export function allowedMaintenance(length, threshold) {
  return lockName(length, threshold) === "immutable lock" || lockName(length, threshold) === "governed lock";
}

/** Null when a spend may proceed. A one-key committee proceeds with a warning. */
export function spendBlock(length, threshold) {
  const name = typeof length === "number" ? lockName(length, threshold) : "unknown";
  if (name === "immutable lock" || name === "governed lock" || name === "one-key committee") return null;
  return name;
}

function badKey(key) {
  return !key || typeof key.op !== "string" || !/^[0-9a-f]{64}$/.test(key.sha256 ?? "");
}

/** Problems in one stored record. Empty means the record has the required fields. */
export function recordProblems(record) {
  if (!record || typeof record !== "object") return ["missing maintenance record"];
  const problems = [];
  for (const field of ["length", "threshold", "counter"]) {
    if (typeof record[field] !== "number") problems.push(`missing ${field}`);
  }
  if (!Array.isArray(record.verifierKeys) || record.verifierKeys.length === 0) {
    problems.push("missing verifierKeys");
  } else if (record.verifierKeys.some(badKey)) {
    problems.push("verifier key missing op or sha256");
  }
  if (typeof record.length === "number" && record.lock && record.lock !== lockName(record.length, record.threshold)) {
    problems.push(`lock label ${record.lock} does not match length ${record.length} threshold ${record.threshold}`);
  }
  return problems;
}
