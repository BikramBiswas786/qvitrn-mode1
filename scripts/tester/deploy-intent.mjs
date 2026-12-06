// L1 model.
// Idempotent deployment intent for the tester deploy crash window. No network and no transaction.
// Statuses are prepared, submitted, and confirmed. A timeout is not a status: it stays submitted.
// The id is sha256(profile + constructorArgsHash + walletAddress), so the same inputs are the same intent.
// A second submit with a different tx id is a duplicate deploy and is refused. Not indexed means do not redeploy.
import { createHash } from "node:crypto";

export const STATUSES = Object.freeze(["prepared", "submitted", "confirmed"]);

const text = (name, value) => {
  if (typeof value !== "string" || value.length === 0) throw new Error(`deployment intent needs ${name}`);
  return value;
};

const idOf = (profile, constructorArgsHash, walletAddress) =>
  createHash("sha256").update(profile + constructorArgsHash + walletAddress).digest("hex");

export function createIntent({ profile, constructorArgsHash, walletAddress }) {
  const profileText = text("profile", profile);
  const argsText = text("constructorArgsHash", constructorArgsHash);
  const walletText = text("walletAddress", walletAddress);
  return {
    id: idOf(profileText, argsText, walletText),
    profile: profileText,
    constructorArgsHash: argsText,
    walletAddress: walletText,
    status: "prepared",
    txId: null,
  };
}

// Sets status submitted and stores txId. The same txId is a no-op. A different txId is a second deploy.
export function markSubmitted(intent, txId) {
  const submitted = text("txId", txId);
  if (intent.txId != null && intent.txId !== submitted) throw new Error("duplicate-deploy");
  if (intent.txId === submitted) return intent;
  intent.status = "submitted";
  intent.txId = submitted;
  return intent;
}

// indexed:false (including a timeout) leaves a submitted intent submitted. indexed:true confirms it.
// Nothing here starts another deploy.
export function resolve(intent, observation = {}) {
  if (observation.indexed === true) {
    const address = text("address", observation.address);
    if (intent.address && intent.address !== address) throw new Error("duplicate-deploy");
    intent.status = "confirmed";
    intent.address = address;
    intent.indexed = true;
    return intent;
  }
  // Not on the indexer yet. Do not clear txId, do not return to prepared, do not mint a timeout status.
  if (intent.status === "submitted") intent.indexed = false;
  return intent;
}

// True only while a deploy has been submitted and the indexer has not shown it.
export function refuseRedeploy(intent) {
  return intent.status === "submitted" && intent.indexed !== true;
}
