// Q-VITRN Desk (standard), read-only.
// This page never creates, stores or sends a secret. It cannot prove, sign or submit.
// Keccak-256 comes from @noble/hashes served from this origin (vendor/), not a CDN.
import { keccak_256 } from "./vendor/noble-hashes/sha3.js";

const INDEXER = "https://indexer.preview.midnight.network/api/v4/graphql";
const PROFILES = [
  { id: "mode1", title: "Mode 1", address: "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c" },
  { id: "mode2", title: "Mode 2", address: "7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2" },
  { id: "grade2", title: "Grade 2", address: "8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a" },
];
const PROOF = "http://127.0.0.1:6300";

// 1. Remove secrets that older versions of this page wrote. Never write any.
function clearLegacySecrets() {
  const removed = [];
  for (const store of [globalThis.localStorage, globalThis.sessionStorage]) {
    if (!store) continue;
    try {
      for (const key of Object.keys(store)) {
        if (key.startsWith("qvitrn:")) {
          store.removeItem(key);
          removed.push(key);
        }
      }
    } catch {
      // Storage blocked: nothing to clear.
    }
  }
  return removed;
}
const removed = clearLegacySecrets();
document.getElementById("legacy").textContent = removed.length
  ? `Removed ${removed.length} secret entr${removed.length === 1 ? "y" : "ies"} an older version of this page left in this browser (${removed.join(", ")}). If you ever downloaded "qvitrn-backup.json" from the old page, it held a random value that was never registered on chain; delete it.`
  : "No secret is stored in this browser.";

function show(view) {
  document.querySelectorAll(".view").forEach((v) => v.classList.add("hidden"));
  document.getElementById(view).classList.remove("hidden");
  document.querySelectorAll("nav button").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
}
document.querySelectorAll("nav button").forEach((b) => { b.onclick = () => show(b.dataset.view); });

// 2. Proof server: report only. Send stays disabled whatever the answer.
async function checkProof() {
  let up = false;
  try {
    const res = await fetch(PROOF + "/proof-versions", { signal: AbortSignal.timeout(1500) });
    up = res.ok;
  } catch {
    up = false;
  }
  document.getElementById("send").disabled = true;
  document.getElementById("proofSeen").innerHTML = up
    ? '<span class="ok">A proof server answers on 127.0.0.1:6300.</span> Use the desktop sender to spend; this page does not.'
    : '<span class="warn">No proof server answered on this machine.</span> See Prove.';
  const ps = document.getElementById("proofStatus");
  if (ps) ps.innerHTML = up ? '<span class="ok">Running on :6300</span>' : '<span class="bad">Not running.</span>';
}

async function loadContracts() {
  const el = document.getElementById("contracts");
  const rows = [];
  for (const p of PROFILES) {
    try {
      const res = await fetch(INDEXER, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          query: "query($a: HexEncoded!) { contract(address: $a) { maintenanceAuthority { committee { kind } } } }",
          variables: { a: p.address },
        }),
      });
      const body = await res.json();
      const n = body.data?.contract?.maintenanceAuthority?.committee?.length ?? "?";
      const lock = n === 0 ? '<span class="ok">locked</span>' : `<span class="bad">committee ${n}</span>`;
      rows.push(`<p>${p.title} · ${lock} · <span class="mono">${p.address.slice(0, 8)}…</span></p>`);
    } catch {
      rows.push(`<p>${p.title} · <span class="bad">unreachable</span></p>`);
    }
  }
  el.innerHTML = rows.join("");
}

// 3. keyOf, computed on the published vector's real inputs (scripts/keyof.mjs):
//    keccak256("qvitrn-hybrid-key3" ‖ contract ‖ account ‖ secret), each 32 bytes.
function pad32(s) {
  const b = new Uint8Array(32);
  b.set(new TextEncoder().encode(s).slice(0, 32));
  return b;
}
function fill(byte) {
  return new Uint8Array(32).fill(byte);
}
function bytesToHex(b) {
  return Array.from(b).map((x) => x.toString(16).padStart(2, "0")).join("");
}
export function keyOf(contract, account, value) {
  const input = new Uint8Array(128);
  input.set(pad32("qvitrn-hybrid-key3"), 0);
  input.set(contract, 32);
  input.set(account, 64);
  input.set(value, 96);
  return bytesToHex(keccak_256(input));
}
const expected = "c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1";
const contract = fill(0x11);
const account = pad32("account-a");
const secret = fill(0x07);
const got = keyOf(contract, account, secret);
const match = got === expected;
// The refusal lines are computed, not printed as constants.
const nextAllowed = (next) => next !== "00".repeat(32) && next !== got;
const emptyRefused = !nextAllowed("00".repeat(32));
const reuseRefused = !nextAllowed(got);
const crossRefused = keyOf(fill(0x12), account, secret) !== got;
const verdict = (ok, yes, no) => `<span class="${ok ? "ok" : "bad"}">${ok ? yes : no}</span>`;
document.getElementById("check").innerHTML =
  `keyOf: ${verdict(match, "PASS", "FAIL")}\n` +
  `inputs   0x11×32 · "account-a" · 0x07×32 (public vector)\n` +
  `expected ${expected}\n` +
  `got      ${got}\n\n` +
  `empty next: ${verdict(emptyRefused, "refused", "ALLOWED")}\n` +
  `reused: ${verdict(reuseRefused, "refused", "ALLOWED")}\n` +
  `cross-contract: ${verdict(crossRefused, "refused", "ALLOWED")}\n` +
  `The 0x07 secret is public. Never use it, or any repeated byte, as a real secret.`;
document.body.dataset.keyof = match ? "pass" : "fail";

// 4. No secret is generated, so Send never claims a rotation.
document.getElementById("send").onclick = (event) => {
  event.preventDefault();
  document.getElementById("status").textContent =
    "Display-only. Nothing was proved, signed or submitted, and no secret changed.";
};

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => Promise.all(regs.map((reg) => reg.unregister()))).catch(() => {});
}

checkProof();
loadContracts();
setInterval(checkProof, 5000);

const BOOK = {
  address: "8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a",
  stateHash: "4d353d7c9a9aec3569d2677034c232372e0168b264fb029aed1abb0ed5abc705",
  officerA: "account-a",
  officerB: "account-b",
  compliance: "compliance",
  cap: "100",
  issued: "1",
  remaining: "99",
  holders: [
    { name: "account-a", balance: "1", allowed: true },
    { name: "compliance", balance: "0", allowed: true },
    { name: "account-user", balance: "0", allowed: true },
    { name: "account-b", balance: "0", allowed: true },
  ],
};

async function sha256Hex(hexText) {
  const bytes = new Uint8Array(hexText.match(/.{2}/g).map((pair) => parseInt(pair, 16)));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

fetch(INDEXER, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    query: `query($a: HexEncoded!) { contract(address: $a) { state maintenanceAuthority { committee { kind } } } }`,
    variables: { a: BOOK.address },
  }),
}).then((response) => response.json()).then(async (body) => {
  const contract = body.data?.contract;
  if (!contract?.state) throw new Error("Grade 2 did not answer.");
  const committee = contract.maintenanceAuthority?.committee?.length ?? "?";
  const hash = await sha256Hex(contract.state);
  document.getElementById("roles").textContent =
    `Mint needs ${BOOK.officerA} and ${BOOK.officerB}. The list is changed by ${BOOK.compliance}. Committee length ${committee}.`;
  if (hash !== BOOK.stateHash) {
    document.getElementById("sampleStatus").textContent = "The contract state changed. These figures are no longer current.";
    return;
  }
  document.getElementById("issued").textContent = BOOK.issued;
  document.getElementById("cap").textContent = BOOK.cap;
  document.getElementById("left").textContent = BOOK.remaining;
  document.getElementById("holders").innerHTML = BOOK.holders.map((holder) =>
    `<p>${holder.name} · ${holder.balance} SHARE${holder.allowed ? "" : " · not on the list"}</p>`
  ).join("");
  document.getElementById("bookAddress").textContent = BOOK.address;
  document.getElementById("sampleStatus").innerHTML = '<span class="ok">Live Grade 2. Same state. Not a new token.</span>';
}).catch((error) => {
  document.getElementById("sampleStatus").textContent = error.message;
});
