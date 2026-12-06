// New records only. Does not read or rewrite evidence/runs.json.
const LEVELS = new Set(["L0", "L1", "L2", "L3", "L4", "L5"]);
const KINDS = new Set(["live", "simulated", "fixture", "compile-only", "keygen"]);
const SECRET_KEY = /secret|preimage|seed|passphrase/i;

export function validateRecord(record, expectedContract) {
  const errors = [];
  for (const key of ["tx", "contract", "entryPoint", "block", "hash", "profile", "verifierVersion", "evidenceLevel", "kind"]) {
    if (record[key] === undefined || record[key] === "") errors.push("missing-" + key);
  }
  if (record.profile === undefined || record.profile === "") errors.push("missing-profile");
  if (!LEVELS.has(record.evidenceLevel)) errors.push("bad-level");
  if (!KINDS.has(record.kind)) errors.push("bad-kind");
  if ((record.kind === "compile-only" || record.kind === "keygen") && (record.claim === "proof" || record.claim === "deployment")) {
    errors.push("compile-is-not-proof");
  }
  for (const key of Object.keys(record)) {
    if (SECRET_KEY.test(key)) errors.push("secret-field");
  }
  if (expectedContract && record.contract !== expectedContract) errors.push("wrong-contract");
  return { ok: errors.length === 0, errors };
}

export function validateBatch(records) {
  const seen = new Set();
  const errors = [];
  for (const record of records) {
    const one = validateRecord(record);
    errors.push(...one.errors);
    const nonceKey = record.contract + "|" + record.account + "|" + record.nonce;
    if (record.nonce !== undefined) {
      if (seen.has(nonceKey)) errors.push("duplicate-nonce");
      seen.add(nonceKey);
    }
  }
  return { ok: errors.length === 0, errors };
}
