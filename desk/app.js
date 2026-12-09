import { keccak_256 } from "./vendor/noble-hashes/sha3.js";

const INDEXER = "https://indexer.preview.midnight.network/api/v4/graphql";
const PROFILES = [
  { id: "mode1", title: "Mode 1 (hybrid-3)", address: "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c" },
  { id: "mode2", title: "Mode 2", address: "7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2" },
  { id: "grade2", title: "Grade 2", address: "8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a" },
  { id: "hybrid4s-a", title: "hybrid-4s", address: "ca9d320d58383b9d78caf4eb16b212620749a229e93d65a568739a82fc7d5b39" },
  { id: "hybrid4s-b", title: "hybrid-4s (second)", address: "36b1f29bad7d3b02cc753bfea3104269dfbc0f636bbd3d51a6890dcd6704b78a" },
  { id: "hybrid5", title: "hybrid-5 (legacy)", address: "8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e" },
  { id: "hybrid6", title: "hybrid-6", address: "58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df" },
];
// When served by scripts/serve-desk.mjs on loopback, /proof-server/* is forwarded to 127.0.0.1:6300
// (same origin, no browser prompt). A hosted copy can only reach 127.0.0.1:6300 directly, which needs the
// browser's local-network permission and CORS headers from the proof server (see SETUP.md step 6).
const LOCAL = ["127.0.0.1", "localhost"].includes(location.hostname);
const PROOF_URLS = LOCAL ? ["/proof-server/proof-versions"] : ["http://127.0.0.1:6300/proof-versions"];

function show(view) {
  document.querySelectorAll(".view").forEach(v => v.classList.add("hidden"));
  document.getElementById(view).classList.remove("hidden");
  document.querySelectorAll("nav button").forEach(b => b.classList.toggle("active", b.dataset.view === view));
}
document.querySelectorAll("nav button").forEach(b => b.onclick = () => show(b.dataset.view));

async function checkProof() {
  let up = false;
  for (const url of PROOF_URLS) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (res.ok) { up = true; break; }
    } catch {}
  }
  const status = document.getElementById("status");
  const ps = document.getElementById("proofStatus");
  if (up) {
    status.innerHTML = '<span class="ok">A proof server answers on 127.0.0.1:6300.</span> This page still does not prove or submit.';
    ps.innerHTML = '<span class="ok">Answering on :6300.</span> Check the version with <code>npm run proof-server:check</code>.';
  } else {
    status.innerHTML = '<span class="warn">No proof server answered on this machine.</span> See Prove.';
    ps.innerHTML = '<span class="bad">Not answering.</span>';
  }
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
          query: `query($a: HexEncoded!) { contract(address: $a) { maintenanceAuthority { threshold committee { kind } } } }`,
          variables: { a: p.address },
        }),
      });
      const body = await res.json();
      const auth = body.data?.contract?.maintenanceAuthority;
      const n = auth?.committee?.length;
      const threshold = auth?.threshold;
      const lock = n === 0
        ? '<span class="ok">immutable lock</span>'
        : typeof n === "number" && n >= 3 && threshold >= 2
          ? '<span class="ok">governed lock</span>'
          : n === 1
            ? '<span class="warn">one-key committee: Midnight\'s current authority. It can insert a verifier key, and it can replace one.</span>'
            : `<span class="warn">profile ${p.id}: committee ${n ?? "?"} is not an immutable lock or a governed lock</span>`;
      rows.push(`<p>profile ${p.id} · ${p.title} · ${lock} · <span class="mono">${p.address.slice(0,8)}…</span></p>`);
    } catch {
      rows.push(`<p>${p.title} · <span class="bad">unreachable</span></p>`);
    }
  }
  el.innerHTML = rows.join("");
}

function pad32(s) {
  const b = new Uint8Array(32);
  b.set(new TextEncoder().encode(s).slice(0, 32));
  return b;
}
function fill(byte) { return new Uint8Array(32).fill(byte); }
function bytesToHex(b) { return Array.from(b).map(x => x.toString(16).padStart(2,"0")).join(""); }
function keyOf(c, a, v, domain = "qvitrn-hybrid-key3") {
  const input = new Uint8Array(128);
  input.set(pad32(domain), 0);
  input.set(c, 32);
  input.set(a, 64);
  input.set(v, 96);
  return bytesToHex(keccak_256(input));
}
// Worked vector from checker/vectors-hybrid3.json (dummy inputs, not a live secret).
const expected = "c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1";
const contract = fill(0x11);
const account = pad32("account-a");
const secret = fill(0x07);
const got = keyOf(contract, account, secret);
const verdict = (ok) => `<span class="${ok ? "ok" : "bad"}">${ok ? "PASS" : "FAIL"}</span>`;
const nextAllowed = (next) => next !== "00".repeat(32) && next !== got;
document.getElementById("check").innerHTML =
  `keyOf: ${verdict(got === expected)}\n` +
  `expected ${expected}\n` +
  `got      ${got}\n\n` +
  `empty next key refused (contract line 132): ${verdict(!nextAllowed("00".repeat(32)))}\n` +
  `reused commitment refused (line 133): ${verdict(!nextAllowed(got))}\n` +
  `other contract gives another commitment: ${verdict(keyOf(fill(0x22), account, secret) !== got)}\n` +
  `other account gives another commitment: ${verdict(keyOf(contract, pad32("account-user"), secret) !== got)}\n` +
  `Grade 2 domain gives another commitment: ${verdict(keyOf(contract, account, secret, "qvitrn-g2-key") !== got)}`;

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
  document.getElementById("bookAddress").textContent = BOOK.address;
  if (hash !== BOOK.stateHash) {
    document.getElementById("sampleStatus").textContent = `The contract state changed (sha256 ${hash.slice(0, 12)}…). The figures written into this page are no longer current, so they are not shown.`;
    return;
  }
  document.getElementById("issued").textContent = BOOK.issued;
  document.getElementById("cap").textContent = BOOK.cap;
  document.getElementById("left").textContent = BOOK.remaining;
  document.getElementById("holders").innerHTML = BOOK.holders.map((holder) =>
    `<p>${holder.name} · ${holder.balance} SHARE${holder.allowed ? "" : " · not on the list"}</p>`
  ).join("");
  document.getElementById("sampleStatus").innerHTML = `<span class="ok">Live Grade 2 state matches (sha256 ${hash.slice(0, 12)}…).</span>`;
}).catch((error) => {
  document.getElementById("sampleStatus").textContent = error.message;
});
