import { ed25519 } from "@noble/curves/ed25519.js";

export const PIN_SEED = new Uint8Array(32).fill(7);

export function pinPoint(seed = PIN_SEED) {
  const point = ed25519.Point.fromHex(ed25519.getPublicKey(seed));
  return { x: point.x, y: point.y };
}

export function signPin(message, seed = PIN_SEED) {
  const raw = ed25519.sign(message, seed);
  const R = ed25519.Point.fromHex(raw.slice(0, 32));
  let s = 0n;
  for (let i = 0; i < 32; i += 1) s |= BigInt(raw[32 + i]) << (8n * BigInt(i));
  return { r: { x: R.x, y: R.y }, s };
}

export function registerArgs(pure, self, account, secret, pk = pinPoint()) {
  const key = pure.keyOf(self, account, secret);
  return [account, key, signPin(pure.registerMessage(self, account, key)), pk];
}
