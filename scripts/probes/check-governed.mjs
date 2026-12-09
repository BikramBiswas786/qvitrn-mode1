// Schema for a later governed-lock record. Does not rewrite evidence/negative.json.
// An L4 row may have no transaction id when the node refused the submission.
const SECRET_KEY = /secret|seed|preimage|passphrase|privatekey|private_key|(^|\.)open$/i;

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

export function governedProblems(file) {
  const problems = [];
  walk(file, "file", problems);
  if (file?.network !== "preview") problems.push("network");
  if (typeof file?.contract !== "string" || !/^[0-9a-f]{64}$/.test(file.contract)) problems.push("contract");
  if (!Array.isArray(file?.cases) || file.cases.length === 0) problems.push("cases");
  for (const [index, row] of (file?.cases ?? []).entries()) {
    const path = `cases[${index}]`;
    if (row?.layer !== "L3" && row?.layer !== "L4") problems.push(`${path} layer`);
    if (typeof row?.where !== "string" || !row.where.trim()) problems.push(`${path} where`);
    if (row?.layer === "L3" && row?.tx) problems.push(`${path} L3 must not carry a tx id`);
    if (row?.layer === "L4" && row?.submitted === true) {
      if (typeof row.tx !== "string" || !/^[0-9a-f]{64}$/.test(row.tx)) problems.push(`${path} L4 inclusion needs a tx id`);
    }
    if (row?.layer === "L4" && row?.submitted === false && row?.tx) problems.push(`${path} refused submit must not invent a tx id`);
    if (row?.layer === "L4" && row?.submitted === false && (typeof row?.message !== "string" || !row.message.trim())) {
      problems.push(`${path} refused submit needs the node message`);
    }
  }
  return problems;
}
