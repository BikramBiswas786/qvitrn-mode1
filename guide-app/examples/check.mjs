// Q-VITRN test-value check (Node 20+). Needs: npm install @noble/hashes
// Change the test values below to try your own. Use test values only.
import { keccak_256 } from "@noble/hashes/sha3.js";
import { sha256 } from "@noble/hashes/sha2.js";

// ---- test values (published dummy values; change them to try your own) ----
const CONTRACT_HEX = "11".repeat(32);   // test value: 32-byte contract id, as hex
const ACCOUNT_NAME = "account-a";       // test value: account name (UTF-8, at most 32 bytes)
const ONE_TIME_HEX = "07".repeat(32);   // test value: 32-byte one-time code, as hex
const NEXT_KEY_HEX = "22".repeat(32);   // test value: 32-byte next commitment, as hex
const AMOUNT = 25n;                     // test value: amount for the issue intent
// ----------------------------------------------------------------------------

const enc = new TextEncoder();
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (h) => Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16));
const pad = (s) => { const o = new Uint8Array(32); o.set(enc.encode(s)); return o; };
const cat = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };

const contract = unhex(CONTRACT_HEX), account = pad(ACCOUNT_NAME), oneTime = unhex(ONE_TIME_HEX), nextKey = unhex(NEXT_KEY_HEX);

// wordOf(n): Keccak-256 of n as 8 bytes, little-endian
const le = new Uint8Array(8); { let v = AMOUNT; for (let i = 0; i < 8; i++) { le[i] = Number(v & 0xffn); v >>= 8n; } }
const word = keccak_256(le);

const mode1KeyOf = keccak_256(cat(pad("qvitrn-hybrid-key3"), contract, account, oneTime));
const mode2KeyOf = sha256(cat(pad("qvitrn-rev-key3"), contract, account, oneTime));
const zero = new Uint8Array(32);
const intent = keccak_256(cat(pad("qvitrn-hybrid-3"), pad("midnight-preview"), contract, account, pad("qvitrn"), pad("fungible"),
  pad("state-0"), zero, zero, pad("issue"), word, pad("nonce-0"), nextKey));

console.log("Mode 1 keyOf (Keccak-256):", hex(mode1KeyOf));
console.log("Mode 2 keyOf (SHA-256):   ", hex(mode2KeyOf));
console.log("Mode 1 intent, issue " + AMOUNT + ":", hex(intent));
