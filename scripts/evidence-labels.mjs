// Labels every tester evidence run carries.
//   deploy:      "tester, non-canonical"  (the contract is a throwaway tester deploy, not the MIP contract)
//   conforming:  true only after the indexer was read back with maintenance committee length 0;
//                otherwise false with a nonConformingReason.
export const DEPLOY_LABEL = "tester, non-canonical";
export const NOT_LOCKED_YET = "maintenance authority lock not yet confirmed by the indexer";

export const committeeLength = (authority) =>
  authority && Array.isArray(authority.committee) ? authority.committee.length : null;

/** Sets the labels on a run from an authority read back from the indexer (null = not read / not visible). */
export function labelRun(run, authority) {
  run.deploy = DEPLOY_LABEL;
  const length = committeeLength(authority);
  if (length === 0) {
    run.conforming = true;
    delete run.nonConformingReason;
  } else {
    run.conforming = false;
    run.nonConformingReason =
      length === null
        ? NOT_LOCKED_YET
        : `maintenance committee length ${length} read back from the indexer; expected 0`;
  }
  return run;
}

/** Problems with the labels of one run (pure; no network). */
export function labelProblems(run, name = "run") {
  const problems = [];
  if (run.deploy !== DEPLOY_LABEL) problems.push(`${name}: "deploy" must be "${DEPLOY_LABEL}"`);
  if (typeof run.conforming !== "boolean") problems.push(`${name}: "conforming" must be true or false`);
  else if (run.conforming === false) {
    if (typeof run.nonConformingReason !== "string" || !run.nonConformingReason.trim()) {
      problems.push(`${name}: conforming false needs a "nonConformingReason"`);
    }
    if ((run.entries ?? []).some((e) => e.op === "issue")) problems.push(`${name}: an issue was recorded on a non-conforming run`);
  } else if (run.nonConformingReason !== undefined) {
    problems.push(`${name}: conforming true must not carry a "nonConformingReason"`);
  }
  if (run.feeWallets !== 1) problems.push(`${name}: "feeWallets" must be 1`);
  if (run.token !== "fungible") problems.push(`${name}: "token" must be "fungible"`);
  if (typeof run.fundedBy !== "string" || !run.fundedBy.trim()) {
    problems.push(`${name}: "fundedBy" must say which wallet pays the fees`);
  }
  if (!Array.isArray(run.accounts) || run.accounts.length !== 2 || run.accounts.some((a) => typeof a !== "string" || !a.trim())) {
    problems.push(`${name}: "accounts" must name the holder and the recipient`);
  }
  if (Array.isArray(run.wallets) && run.wallets.length > 1) {
    problems.push(`${name}: more than one fee wallet is listed`);
  }
  return problems;
}
