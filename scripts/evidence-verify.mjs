// Pure verification of evidence/runs-<date>.json against an indexer lookup function.
// lookup(txId) -> { hash, block: { height, hash }, contractActions: [{ address }] } | null
const CONTRACT_OPS = new Set(["deploy", "register", "issue", "transfer"]);

export async function verifyRunsFile(file, lookup) {
  const problems = [];
  const rows = [];
  if (file?.network !== "preview") problems.push(`network is "${file?.network}", not "preview"`);
  for (const [r, run] of (file?.runs ?? []).entries()) {
    for (const entry of run.entries ?? []) {
      const label = `run ${r} ${entry.op} ${entry.account ?? ""}`.trim();
      if (!entry.tx) {
        problems.push(`${label}: no tx id`);
        continue;
      }
      const tx = await lookup(entry.tx);
      if (!tx) {
        problems.push(`${label}: MISSING on indexer (${entry.tx})`);
        continue;
      }
      if (!entry.indexerHash) problems.push(`${label}: no indexer hash recorded`);
      else if (tx.hash !== entry.indexerHash) problems.push(`${label}: hash ${tx.hash} != recorded ${entry.indexerHash}`);
      if (entry.block !== null && entry.block !== undefined && tx.block?.height !== entry.block) {
        problems.push(`${label}: block ${tx.block?.height} != recorded ${entry.block}`);
      }
      if (CONTRACT_OPS.has(entry.op)) {
        const hit = (tx.contractActions ?? []).some((a) => a.address === run.contract);
        if (!hit) problems.push(`${label}: does not touch contract ${run.contract}`);
      }
      rows.push({ label, tx: entry.tx, hash: tx.hash, block: tx.block?.height, ok: true });
    }
  }
  return { ok: problems.length === 0, problems, rows };
}
