// L1 model of committee rules. Not a Compact execution and not a proof that two people held the keys.

export type CommitteeResult = { ok: boolean; mode: "A" | "B" | "refused"; reason: string };

/** verifier-keys-unchanged is not contract-immutable. Mode A: no key can sign a replacement. Mode B: a threshold can replace the verifier and the state stays. A one-key authority is a classical trust point. */
export function checkCommittee(length: number, threshold: number): CommitteeResult {
  if (!Number.isInteger(length) || !Number.isInteger(threshold) || length < 0 || threshold < 0) {
    return { ok: false, mode: "refused", reason: "bad-committee" };
  }
  if (length === 0 && threshold >= 1) return { ok: true, mode: "A", reason: "immutable" };
  if (length === 1) return { ok: false, mode: "refused", reason: "length-1" };
  if (threshold === 0) return { ok: false, mode: "refused", reason: "threshold-0" };
  if (threshold > length) return { ok: false, mode: "refused", reason: "threshold-above-length" };
  if (threshold === 1 && length >= 2) return { ok: false, mode: "refused", reason: "threshold-1" };
  if (length >= 2 && threshold >= 2 && threshold <= length) return { ok: true, mode: "B", reason: "governed" };
  return { ok: false, mode: "refused", reason: "bad-committee" };
}

export function allowsOneKey(length: number, threshold: number): boolean {
  return length === 1 && threshold === 1;
}
