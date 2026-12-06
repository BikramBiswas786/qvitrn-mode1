/**
 * Client precondition for uint64 amounts. L1 model, not a circuit execution.
 *
 * Compact's `(held + amount) as Uint<64>` cast is a separate circuit concern
 * and is not executed here. Callers use add and sub before a transaction is
 * built. No transaction is sent from this module.
 */

/** Largest Uint<64>. */
export const MAX = 2n ** 64n - 1n;

function requireUint64(value: unknown, label: string): bigint {
  if (typeof value !== "bigint") {
    throw new TypeError(`${label} is not a bigint`);
  }
  if (value < 0n) {
    throw new RangeError(`${label} is negative`);
  }
  if (value > MAX) {
    throw new RangeError(`${label} exceeds uint64`);
  }
  return value;
}

/** Checked add. Zero held and zero amount are allowed. Sum above MAX throws. */
export function add(held: bigint, amount: bigint): bigint {
  const balance = requireUint64(held, "held");
  const delta = requireUint64(amount, "amount");
  const sum = balance + delta;
  if (sum > MAX) throw new RangeError("overflow");
  return sum;
}

/** Checked sub. Throws when amount is greater than held. */
export function sub(held: bigint, amount: bigint): bigint {
  const balance = requireUint64(held, "held");
  const delta = requireUint64(amount, "amount");
  if (delta > balance) throw new RangeError("underflow");
  return balance - delta;
}

/**
 * Add with the overflow guard removed: wraps modulo 2^64 (low 64 bits).
 * Not a client precondition. Kept so a test can tell add apart from this.
 */
export function addUnchecked(held: bigint, amount: bigint): bigint {
  const balance = requireUint64(held, "held");
  const delta = requireUint64(amount, "amount");
  return (balance + delta) % (MAX + 1n);
}
