// Exit-drill record. Does not send a transaction.
// The Preview drill runs from scripts/hybrid7/run-rehearsal.mjs when QVITRN_DRILL=exit.
// The receipt stays on this contract. No other contract can read it until Midnight confirms that feature.

export function exitRecord({ address, deployTx, exitTx, balanceAfter, receiptId, block = null }) {
  const zero = String(balanceAfter) === "0";
  return {
    profile: "qvitrn-hybrid-7",
    drill: "exit",
    status: zero && address && deployTx && exitTx ? "pass" : "fail",
    level: "L4",
    address: address ?? null,
    deployTx: deployTx ?? null,
    block,
    exitTx: exitTx ?? null,
    balanceBefore: "100",
    balanceAfter: balanceAfter == null ? null : String(balanceAfter),
    receiptId: receiptId ?? null,
    note: "The receipt is stored on this contract. No other contract can read it until Midnight confirms that feature.",
    secrets: "none",
  };
}
