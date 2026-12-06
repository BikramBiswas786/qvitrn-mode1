// One contract -> exactly one evidence record. `attachRun(evidence, run, address)` returns the record to
// keep writing to: an existing record for that contract (the prepare step's) absorbs the new one, otherwise
// the new run is bound to the address.
export function attachRun(evidence, run, address) {
  const existing = (evidence.runs ?? []).find((r) => r !== run && r.contract === address);
  if (!existing) {
    run.contract = address;
    return run;
  }
  const seen = new Set((existing.entries ?? []).map((e) => `${e.op}:${e.tx}`));
  existing.entries = existing.entries ?? [];
  for (const entry of run.entries ?? []) {
    if (!seen.has(`${entry.op}:${entry.tx}`)) existing.entries.push(entry);
  }
  const names = new Set((existing.wallets ?? []).map((w) => w.name));
  existing.wallets = existing.wallets ?? [];
  for (const w of run.wallets ?? []) if (!names.has(w.name)) existing.wallets.push(w);
  for (const key of ["feeWallets", "accounts", "fundedBy", "token"]) {
    if (existing[key] === undefined && run[key] !== undefined) existing[key] = run[key];
  }
  existing.resumedAt = run.startedAt;
  evidence.runs = evidence.runs.filter((r) => r !== run);
  return existing;
}
