// asset_id = keccak256(pad32("qvitrn-asset4") || contract32 || kind || tokenId32)
// Keccak-256 via @noble/hashes, the same library as scripts/keyof.mjs. Not a Compact circuit.
import { keccak_256 } from "@noble/hashes/sha3.js";

export const FUNGIBLE = 1;
export const NFT = 2;
export const SFT = 3;
export const DATA = 4;

export const kinds = { FUNGIBLE, NFT, SFT, DATA } as const;

const DOMAIN = "qvitrn-asset4";

function pad32(text: string): Uint8Array {
  const raw = new TextEncoder().encode(text);
  if (raw.length > 32) throw new Error("pad overflow");
  const out = new Uint8Array(32);
  out.set(raw);
  return out;
}

function bytes32(value: Uint8Array | string, label: string): Uint8Array {
  if (typeof value === "string") {
    const hex = value.startsWith("0x") || value.startsWith("0X") ? value.slice(2) : value;
    if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error(`${label} must be 32 bytes`);
    return Uint8Array.from(Buffer.from(hex, "hex"));
  }
  if (!(value instanceof Uint8Array) || value.length !== 32) throw new Error(`${label} must be 32 bytes`);
  return new Uint8Array(value);
}

export function assetId(contract: Uint8Array | string, kind: number, tokenId: Uint8Array | string): string {
  if (!Number.isInteger(kind) || kind < FUNGIBLE || kind > DATA) throw new Error("kind out of range");
  const input = new Uint8Array(97);
  input.set(pad32(DOMAIN), 0);
  input.set(bytes32(contract, "contract"), 32);
  input[64] = kind;
  input.set(bytes32(tokenId, "tokenId"), 65);
  return Buffer.from(keccak_256(input)).toString("hex");
}
