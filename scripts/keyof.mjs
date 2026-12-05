// Independent keyOf / intent checker for qvitrn-hybrid-3 (Mode 1), in JavaScript.
// Port of checker/check-keyof.py. Uses only Keccak-256 from @noble/hashes.
// It does not use Compact, the prover, or a Midnight client, and it reads nothing from the chain.
import { keccak_256 } from "@noble/hashes/sha3.js";
import { fileURLToPath } from "node:url";

export const DOMAIN = "qvitrn-hybrid-key3";
export const WORKED = "c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1";
export const WORD_25 = "545bd83f11ea144bbad616cbd6b3b7bdc1bce29111f4d03e2c9b894750ed57ea";
export const INTENT_ISSUE_25 = "9f89be7b2ded2fa22c6a7d2891141a77315828f4b1d10e30c72fe40df445b72a";

const hex = (bytes) => Buffer.from(bytes).toString("hex");
const fromHex = (text) => {
  if (!/^[0-9a-fA-F]{64}$/.test(text)) throw new Error("expected 32 bytes of hex");
  return Uint8Array.from(Buffer.from(text, "hex"));
};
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

export function check() {
  const failures = [];
  const contract = fromHex("11".repeat(32));
  const account = pad("account-a");
  const secret = fromHex("07".repeat(32));
  const current = keyOf(contract, account, secret);
  if (hex(current) !== WORKED) failures.push(`worked keyOf ${hex(current)} != ${WORKED}`);
  if (hex(wordOf(25)) !== WORD_25) failures.push(`wordOf(25) ${hex(wordOf(25))} != ${WORD_25}`);
  const fresh = fromHex("22".repeat(32));
  if (nextKeyAllowed(new Uint8Array(32), current)) failures.push("empty next key was not refused");
  if (nextKeyAllowed(current, current)) failures.push("reused commitment was not refused");
  if (!nextKeyAllowed(fresh, current)) failures.push("a fresh next key was refused");
  const intent = keccak_256(cat([
    pad("qvitrn-hybrid-3"), pad("midnight-preview"), contract, account, pad("qvitrn"), pad("fungible"),
    pad("state-0"), new Uint8Array(32), new Uint8Array(32), pad("issue"), wordOf(25), pad("nonce-0"), fresh,
  ]));
  if (hex(intent) !== INTENT_ISSUE_25) failures.push(`worked intent ${hex(intent)}`);
  if (hex(keyOf(fromHex("22".repeat(32)), account, secret)) === hex(current)) failures.push("cross-contract commitment was accepted");
  if (hex(keyOf(contract, account, secret, "qvitrn-g2-key")) === hex(current)) failures.push("Grade 2 domain opened a Mode 1 commitment");
  if (hex(keyOf(contract, pad("account-user"), secret)) === hex(current)) failures.push("another account opened this commitment");
  return failures;
}

function main(argv) {
  const at = (flag) => (argv.indexOf(flag) >= 0 ? argv[argv.indexOf(flag) + 1] : undefined);
  if (at("--contract")) {
    // Compute a commitment for your own inputs. Pass a secret you made for testing, never a live one.
    const accountArg = at("--account") ?? "";
    const account = /^[0-9a-fA-F]{64}$/.test(accountArg) ? fromHex(accountArg) : pad(accountArg);
    console.log(hex(keyOf(fromHex(at("--contract")), account, fromHex(at("--secret") ?? ""))));
    return 0;
  }
  const failures = check();
  if (failures.length) {
    for (const line of failures) console.log("FAIL", line);
    return 1;
  }
  console.log("ok", WORKED);
  console.log("ok wordOf(25)", WORD_25);
  console.log("ok intent issue 25", INTENT_ISSUE_25);
  console.log("refused empty next key");
  console.log("refused reused commitment");
  console.log("refused cross-contract commitment");
  console.log("refused Grade 2 domain");
  console.log("refused other account");
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
