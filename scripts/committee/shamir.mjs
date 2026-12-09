// 2-of-3 Shamir split over GF(2^8), one polynomial per byte.
// A share is not a key. This module never logs shares, secrets, or restored bytes.
// restore() returns null unless two shares rebuild a payload whose checksum matches.
import { createHash, randomBytes as nodeRandomBytes } from "node:crypto";

const REDUCING = 0x1b;

function mul(a, b) {
  let p = 0;
  let x = a & 0xff;
  let y = b & 0xff;
  for (let i = 0; i < 8; i += 1) {
    if (y & 1) p ^= x;
    const hi = x & 0x80;
    x = (x << 1) & 0xff;
    if (hi) x ^= REDUCING;
    y >>= 1;
  }
  return p;
}

function inv(a) {
  if ((a & 0xff) === 0) throw new Error("gf inverse of zero");
  let r = 1;
  let base = a & 0xff;
  let exp = 254;
  while (exp > 0) {
    if (exp & 1) r = mul(r, base);
    base = mul(base, base);
    exp >>= 1;
  }
  return r;
}

/** Degree-1 interpolation at x = 0. */
function secretByte(x1, y1, x2, y2) {
  const den = inv(x1 ^ x2);
  const l1 = mul(x2, den);
  const l2 = mul(x1, den);
  return (mul(y1, l1) ^ mul(y2, l2)) & 0xff;
}

function asBytes(secret) {
  const bytes = Buffer.isBuffer(secret) ? Buffer.from(secret) : Buffer.from(secret);
  if (bytes.length === 0 || bytes.length > 1024) throw new Error("refusing to split that secret");
  return bytes;
}

/**
 * Split `secret` into three shares, threshold two.
 * Shares are not safe to print or write to an artifact.
 */
export function splitSecret(secret, randomBytes = nodeRandomBytes) {
  const body = asBytes(secret);
  const checksum = createHash("sha256").update(body).digest();
  const payload = Buffer.concat([Buffer.from([body.length]), body, checksum]);
  const coeff = Buffer.from(randomBytes(payload.length));
  const shares = [1, 2, 3].map((x) => {
    const y = Buffer.alloc(payload.length);
    for (let i = 0; i < payload.length; i += 1) y[i] = payload[i] ^ mul(coeff[i], x);
    return { x, y };
  });
  coeff.fill(0);
  payload.fill(0);
  body.fill(0);
  return shares;
}

/** @returns {Buffer|null} restored bytes, or null when the shares are short or the checksum fails. */
export function restore(shares) {
  if (!Array.isArray(shares) || shares.length < 2) return null;
  const [a, b] = shares;
  if (!a || !b || typeof a.x !== "number" || typeof b.x !== "number" || a.x === b.x) return null;
  if (a.x < 1 || a.x > 255 || b.x < 1 || b.x > 255) return null;
  if (!a.y || !b.y || a.y.length !== b.y.length || a.y.length < 34) return null;
  const payload = Buffer.alloc(a.y.length);
  for (let i = 0; i < payload.length; i += 1) payload[i] = secretByte(a.x, a.y[i], b.x, b.y[i]);
  const length = payload[0];
  if (length < 1 || 1 + length + 32 > payload.length) {
    payload.fill(0);
    return null;
  }
  const body = Buffer.from(payload.subarray(1, 1 + length));
  const checksum = payload.subarray(1 + length, 1 + length + 32);
  const ok = createHash("sha256").update(body).digest().equals(checksum);
  payload.fill(0);
  if (!ok) {
    body.fill(0);
    return null;
  }
  return body;
}

/**
 * In-memory custody check. Prints nothing and returns only the words pass or fail.
 * Buffers are wiped before return.
 */
export function shamirSelfTest(secret = nodeRandomBytes(32)) {
  const owned = asBytes(secret);
  const shares = splitSecret(owned);
  const opened = restore([shares[0], shares[2]]);
  const restoreTwo = opened && opened.equals(owned) ? "pass" : "fail";
  if (opened) opened.fill(0);
  const refuseOne = restore([shares[1]]) === null ? "pass" : "fail";
  const tampered = { x: shares[1].x, y: Buffer.from(shares[1].y) };
  tampered.y[0] ^= 0xff;
  const refuseWrong = restore([shares[0], tampered]) === null ? "pass" : "fail";
  owned.fill(0);
  tampered.y.fill(0);
  for (const share of shares) share.y.fill(0);
  return { restoreTwo, refuseOne, refuseWrong };
}

export function shamirSelfTestOk(result = shamirSelfTest()) {
  return result.restoreTwo === "pass" && result.refuseOne === "pass" && result.refuseWrong === "pass";
}
