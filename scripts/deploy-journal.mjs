// Deployment intent journal. A crash after an uncertain submit must not
// silently create a second deployment. The address is chosen once and saved
// before the network call.

export function createJournal() {
  return {
    phase: "idle",
    address: null,
    tx: null,
    maybeSubmitted: false,
    submissions: 0,
  };
}

export function planDeploy(journal, address) {
  if (!address || address === journal.address && journal.phase === "confirmed") {
    if (journal.phase === "confirmed") return { journal, action: "reuse" };
  }
  if (journal.phase === "confirmed") return { journal, action: "reuse" };
  if (journal.phase === "submitted" || journal.phase === "confirm-timeout") return { journal, action: "wait" };
  if (journal.phase === "needs-operator") return { journal, action: "operator" };
  if (journal.phase === "planned") {
    if (journal.maybeSubmitted || journal.tx) return { journal, action: "operator" };
    return { journal, action: "submit-planned" };
  }
  if (journal.phase !== "idle") throw new Error(`unhandled ${journal.phase}`);
  return {
    journal: { ...journal, phase: "planned", address, maybeSubmitted: false, tx: null },
    action: "save-then-submit",
  };
}

export function armSubmit(journal) {
  if (journal.phase !== "planned" || journal.maybeSubmitted) throw new Error("not waiting to arm");
  return { ...journal, maybeSubmitted: true };
}

export function markSubmitted(journal, tx) {
  if (journal.phase !== "planned" || !journal.maybeSubmitted) throw new Error("not armed");
  if (!tx) throw new Error("tx");
  if (journal.tx) throw new Error("already submitted");
  return { ...journal, phase: "submitted", tx, submissions: journal.submissions + 1 };
}

export function observe(journal, status) {
  if (journal.phase === "planned" && !journal.maybeSubmitted && status === "absent") {
    return { journal, action: "submit-planned" };
  }
  if (journal.phase === "planned" && journal.maybeSubmitted && !journal.tx) {
    return { journal: { ...journal, phase: "needs-operator" }, action: "operator" };
  }
  if (journal.phase === "submitted" && status === "confirmed") {
    return { journal: { ...journal, phase: "confirmed" }, action: "reuse" };
  }
  if ((journal.phase === "submitted" || journal.phase === "confirm-timeout") && (status === "pending" || status === "timeout")) {
    return { journal: { ...journal, phase: "confirm-timeout" }, action: "wait" };
  }
  if (journal.phase === "submitted" && status === "absent") {
    return { journal: { ...journal, phase: "needs-operator" }, action: "operator" };
  }
  if (journal.phase === "confirm-timeout" && status === "confirmed") {
    return { journal: { ...journal, phase: "confirmed" }, action: "reuse" };
  }
  if (journal.phase === "confirmed") return { journal, action: "reuse" };
  if (journal.phase === "needs-operator") return { journal, action: "operator" };
  throw new Error(`unhandled ${journal.phase} ${status}`);
}
