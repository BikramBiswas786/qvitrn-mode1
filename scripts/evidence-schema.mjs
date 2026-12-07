const SECRET_KEY = /secret|seed|preimage|passphrase|privatekey|private_key/i;

export function evidenceDir(network) {
  if (network !== "preview" && network !== "preprod") throw new Error("network");
  return `evidence/schema/${network}`;
}

function walk(value, path, problems) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, `${path}[${index}]`, problems));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, item] of Object.entries(value)) {
    if (SECRET_KEY.test(key)) problems.push(`${path}.${key} secret field`);
    walk(item, `${path}.${key}`, problems);
  }
}

export function validateRecord(record) {
  const problems = [];
  const required = ["profile", "verifierVersion", "network", "assetDomain", "nonce", "stateBefore", "stateAfter", "proofStatus", "live", "tx", "contract", "identity"];
  for (const field of required) {
    if (record?.[field] === undefined || record[field] === "") problems.push(`missing ${field}`);
  }
  if (record?.network !== "preview" && record?.network !== "preprod") problems.push("wrong network");
  if (record?.proofStatus === "compile-only") problems.push("compile-only is not a proof");
  if (record?.stateBefore && record.stateBefore === record.stateAfter) problems.push("missing state change");
  if (record?.tx && !/^[0-9a-f]{64}$/.test(record.tx)) problems.push("tx is not a public identifier");
  const identity = record?.identity ?? {};
  if (!["fungible", "nft", "sft", "et"].includes(identity.kind)) problems.push("identity");
  if (identity.kind === "nft" && (!identity.collection || !identity.token)) problems.push("nft identity");
  if (identity.kind === "sft" && !identity.lot) problems.push("lot identity");
  if (identity.kind === "et" && !identity.record) problems.push("et identity");
  walk(record, "record", problems);
  return problems;
}

export function validateSet(records, network, contract) {
  const problems = [];
  const seen = new Set();
  records.forEach((record, index) => {
    if (record.network !== network) problems.push(`${index} stored in ${network} but labeled ${record.network}`);
    if (contract && record.contract !== contract) problems.push(`${index} wrong contract`);
    const nonceKey = `${record.contract}:${record.nonce}`;
    if (seen.has(nonceKey)) problems.push(`${index} duplicate nonce`);
    seen.add(nonceKey);
    for (const problem of validateRecord(record)) problems.push(`${index} ${problem}`);
  });
  return problems;
}
