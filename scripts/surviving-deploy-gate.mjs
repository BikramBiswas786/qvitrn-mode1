// Refuses a deploy that would strand holders when the proof system or the
// classical signature is replaced. No network. No key material is printed.
import { pathToFileURL } from "node:url";
import { assertHybrid7Lock, assertNotFrozen } from "./hybrid7/governed-lock.mjs";

export const SURVIVING = new Set(["hybrid-7", "exit-1", "token-1"]);
export const LOCKED_ONLY = new Set(["hybrid-6"]);

/**
 * hybrid-7, exit-1, and token-1 must hand off to a 2-of-3 authority.
 * hybrid-6 may deploy only when the caller sets locked, and then only as an
 * empty committee. An immutable lock on a surviving profile is refused.
 */
export function assertSurvivingDeploy({ profile, address, members, locked = false } = {}) {
  if (address) assertNotFrozen(address);
  if (LOCKED_ONLY.has(profile)) {
    if (!locked) {
      throw new Error("REFUSED: hybrid-6 cannot take a new verifier. Pass locked only if the issuer accepts that.");
    }
    return assertHybrid7Lock([], { immutable: true });
  }
  if (!SURVIVING.has(profile)) {
    throw new Error(`REFUSED: ${profile ?? "missing profile"} is not a surviving profile`);
  }
  if (locked) {
    throw new Error("REFUSED: a surviving profile cannot be deployed as an immutable lock");
  }
  return assertHybrid7Lock(members);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.error("REFUSED: pass a profile and a 2-of-3 committee through assertSurvivingDeploy. A bare run does not deploy.");
  process.exit(2);
}
