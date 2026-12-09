// Shared final step for a new deploy.
// Frozen Preview contracts never receive a maintenance update from this repo.
// A new contract that is still a one-key committee must print a loud warning.

export const FROZEN_CONTRACTS = Object.freeze({
  mode1: "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c",
  mode2: "7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2",
  hybrid4s: "ca9d320d58383b9d78caf4eb16b212620749a229e93d65a568739a82fc7d5b39",
  hybrid4sSecond: "36b1f29bad7d3b02cc753bfea3104269dfbc0f636bbd3d51a6890dcd6704b78a",
  grade2: "8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a",
  hybrid5: "8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e",
});

export function normalizeAddress(address) {
  return String(address ?? "").replace(/^0x/, "").trim().toLowerCase();
}

export function isFrozen(address) {
  const hex = normalizeAddress(address);
  return Object.values(FROZEN_CONTRACTS).includes(hex);
}

/** Throws before any maintenance update when the address is one of the frozen contracts. */
export function assertNotFrozen(address) {
  if (isFrozen(address)) {
    throw new Error(`REFUSED: ${normalizeAddress(address).slice(0, 8)}… is frozen. No maintenance update was sent.`);
  }
}

export function loudOneKeyWarning(address) {
  const bar = "!".repeat(72);
  const short = normalizeAddress(address).slice(0, 8);
  return [
    bar,
    `LOUD WARNING: new contract ${short}… is still a ONE-KEY maintenance committee.`,
    "A single key can replace its verifier keys.",
    "Handoff to a 2-of-3 committee did not land. This is not an immutable lock.",
    bar,
  ].join("\n");
}

/** Prints the loud warning when the indexer (or the caller) still shows one key. Returns true if it warned. */
export function warnIfOneKey(authority, address, log = console.error) {
  const length = authority?.committee?.length ?? authority?.length;
  if (length !== 1) return false;
  log(loudOneKeyWarning(address));
  return true;
}

/**
 * Final step every new deploy calls.
 * - Refuses a frozen address before any handoff.
 * - Runs `performHandoff` when the deploy still holds its key and asked for the 2-of-3 handoff.
 * - Otherwise reads the authority and, if it is still one key, prints the loud warning.
 * Does not print signing keys.
 */
export async function standardNewDeployFinal({ address, readAuthority, performHandoff, log = console.error }) {
  assertNotFrozen(address);
  if (typeof performHandoff === "function") {
    return performHandoff();
  }
  const authority = typeof readAuthority === "function" ? await readAuthority() : null;
  const warned = warnIfOneKey(authority ?? { committee: { length: 1 } }, address, log);
  return { warned, authority, handedOff: false };
}
