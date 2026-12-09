// Derivation and maintenance labels for Q-VITRN.
// keyOf is the Mode 1 formula from scripts/keyof.mjs. It is not a new formula.
import { keccak_256 } from "@noble/hashes/sha3.js";

export const DOMAIN = "qvitrn-hybrid-key3";
export const MODE2_DOMAIN = "qvitrn-rev-key3";
export const WORKED = "c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1";
export const WORD_25 = "545bd83f11ea144bbad616cbd6b3b7bdc1bce29111f4d03e2c9b894750ed57ea";
export const INTENT_ISSUE_25 = "9f89be7b2ded2fa22c6a7d2891141a77315828f4b1d10e30c72fe40df445b72a";
export const PREVIEW_INDEXER = "https://indexer.preview.midnight.network/api/v4/graphql";

export const PROFILES = [
  { id: "hybrid-1", status: "legacy" },
  { id: "hybrid-2", status: "legacy" },
  { id: "hybrid-3", status: "legacy" },
  { id: "mode-2", status: "legacy" },
  { id: "grade-2", status: "legacy" },
  { id: "grade-1", status: "refused" },
  { id: "hybrid-4", status: "refused" },
  { id: "hybrid-4s", status: "legacy" },
  { id: "hybrid-5", status: "legacy" },
  { id: "hybrid-6", status: "specified" },
];

const hex = (bytes) => Buffer.from(bytes).toString("hex");

export function pad(text) {
  const raw = new TextEncoder().encode(text);
  if (raw.length > 32) throw new Error("pad overflow");
  const out = new Uint8Array(32);
  out.set(raw);
  return out;
}

const cat = (parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

export function keyOf(contract, account, secret, domain = DOMAIN) {
  if (contract.length !== 32 || account.length !== 32 || secret.length !== 32) throw new Error("each field is 32 bytes");
  return keccak_256(cat([pad(domain), contract, account, secret]));
}

export function wordOf(value) {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, BigInt(value), true);
  return keccak_256(out);
}

export function nextKeyAllowed(next, current) {
  const empty = next.every((b) => b === 0);
  return !empty && hex(next) !== hex(current);
}

const SELF_MOVE = new Set(["nft-move", "sft-move", "data-move"]);

/**
 * Deployed hybrid-5 (`8b6b569d…`) does not reject these ops when recipient
 * equals the sender. A self sft-move writes the pre-debit lot plus the amount,
 * so the lot grows. Clients must refuse before they build a proof. The
 * contract cannot be patched: its maintenance committee is empty.
 */
export function hybrid5SelfMoveRefused(op, account, recipient) {
  if (!SELF_MOVE.has(op)) return false;
  if (!(account instanceof Uint8Array) || !(recipient instanceof Uint8Array)) return false;
  if (account.length !== 32 || recipient.length !== 32) return false;
  return Buffer.from(account).equals(Buffer.from(recipient));
}

/** Mode 1 issue intent from scripts/keyof.mjs. Field order is that file, not a new encoding. */
export function mode1IssueIntent(contract, account, nextKey) {
  return keccak_256(cat([
    pad("qvitrn-hybrid-3"), pad("midnight-preview"), contract, account, pad("qvitrn"), pad("fungible"),
    pad("state-0"), new Uint8Array(32), new Uint8Array(32), pad("issue"), wordOf(25), pad("nonce-0"), nextKey,
  ]));
}

export function lockName(length, threshold) {
  if (length === 0) return "immutable lock";
  if (typeof length === "number" && length >= 3 && typeof threshold === "number" && threshold >= 2) {
    return "governed lock";
  }
  if (length === 1 && threshold === 1) return "one-key committee";
  return "not an allowed maintenance state";
}

export function maintenanceRecord({ length, threshold, counter, verifierKeys = [] }) {
  return {
    length,
    threshold,
    counter,
    lock: lockName(length, threshold),
    verifierKeys,
  };
}

export function activeProfiles() {
  return PROFILES.filter((row) => row.status === "active");
}

/**
 * Committee readback from the public Preview indexer.
 * verifierKeys stays empty: hashing the raw verifier key is check-evidence's ledger walk, not this package.
 */
export async function readMaintenance(address, { fetchImpl = globalThis.fetch, indexer = PREVIEW_INDEXER } = {}) {
  if (!/^[0-9a-fA-F]{64}$/.test(address)) throw new Error("address must be 32 bytes of hex");
  const res = await fetchImpl(indexer, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: "query($a: HexEncoded!){ contract(address:$a){ maintenanceAuthority { threshold counter committee { kind } } } }",
      variables: { a: address },
    }),
  });
  const body = await res.json();
  const auth = body?.data?.contract?.maintenanceAuthority;
  if (!auth || !Array.isArray(auth.committee)) throw new Error("no maintenance authority");
  return maintenanceRecord({
    length: auth.committee.length,
    threshold: Number(auth.threshold),
    counter: Number(auth.counter),
    verifierKeys: [],
  });
}
