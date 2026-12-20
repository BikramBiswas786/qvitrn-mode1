// Q-VITRN guide: read-only. It queries the public Midnight Preview indexer and sends nothing.
import "./wallet-ui.js";
import { runChecks } from "./math.js";
import { PROFILES, ED_LABEL, portingNote, CONTRACT_NAMES } from "./profiles.js";
import { ICON, EXPLORER, esc, fingerprint, timeHtml, receiptHtml, loadingHtml, notFoundHtml, waitHtml, invalidHtml, rowResultHtml, rowNotFoundHtml, rowWaitHtml } from "./receipt.js";
import "./ui.js";

const INDEXER = "https://indexer.preview.midnight.network/api/v4/graphql";
const LOCKS = [
  { name: "Mode 1", address: "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c", expected: 1 },
  { name: "Mode 2", address: "7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2", expected: 1 },
  { name: "Grade 2", address: "8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a", expected: 0 },
];
const TERMS = {
  hash: "A short fingerprint of some data: the same data always gives the same fingerprint, and you can't work backwards from it.",
  block: "A numbered batch of transactions recorded on the blockchain, such as block 395563.",
  dust: "Dust and tDUST are the same fuel that pays every fee. tDUST is the name on Preview. A wallet makes it from NIGHT.",
  c0: "Committee 0 means the contract is permanently locked, so no one can change its rules.",
  c1: "Committee 1 means one maintenance key can still update the contract's verifier keys: Mode 1 and Mode 2 are the maintainable reference contracts.",
  wallet: "Software that keeps your private keys and signs for you. This app never asks for your recovery phrase or keys. Your wallet keeps them.",
  proofserver: "A one-time helper on your own computer that builds the proof for each move, so your private values never leave your machine.",
  explorer: "A public website where you look up any transaction or block by pasting its hash, like tracking a parcel by its number.",
  tnight: "Free coins on Midnight Preview, called tNIGHT. A wallet that holds them can make Dust to pay fees.",
  identifier: "Identifier or hash? The identifier is the 33-byte value in runs.json. The hash is the 32-byte value in EVIDENCE and on the explorer. Both point to the same transaction.",
};

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const badge = (ok, yes = "PASS", no = "FAIL") => '<span class="badge ' + (ok ? "ok" : "bad") + '">' + (ok ? yes : no) + "</span>";
const short = (h) => h ? h.slice(0, 8) + "…" + h.slice(-6) : "";
const fmt = (tz) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
const IST = fmt("Asia/Kolkata"), UTC = fmt("UTC");
export const when = (ms) => ms ? IST.format(new Date(ms)) + " IST (" + UTC.format(new Date(ms)) + " UTC)" : "";
const contractName = (a) => CONTRACT_NAMES[a] || "contract " + a.slice(0, 8) + "…";

// ---------- views ----------
const advanced = $("#advanced");
function setAdvanced(on) {
  advanced.checked = on;
  advanced.setAttribute("aria-checked", String(on));
  document.body.classList.toggle("show-advanced", on);
}
// The Advanced switch reports its state from the first paint, and whenever it changes.
advanced.setAttribute("aria-checked", String(advanced.checked));
advanced.addEventListener("change", () => {
  setAdvanced(advanced.checked);
  if (!advanced.checked && ["build", "hold", "prove"].includes(current)) show("verify");
});
let current = "verify";
let mermaidStarted = false;
function show(view, { push = true } = {}) {
  if (["build", "hold", "prove"].includes(view)) setAdvanced(true);
  current = view;
  $$(".view").forEach((v) => v.classList.toggle("hidden", v.id !== "v-" + view));
  $$("#nav button").forEach((b) => {
    const on = b.dataset.view === view;
    b.classList.toggle("active", on);
    if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  if (push) history.replaceState(null, "", "#/" + view);
  if (view === "guide") startDiagrams();
  if (view === "evidence") loadEvidence();
  window.scrollTo(0, 0);
}
function gotoGuide(id) {
  show("guide", { push: false });
  history.replaceState(null, "", "#" + id);
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ block: "start" });
}
$$("#nav button").forEach((b) => b.addEventListener("click", () => show(b.dataset.view)));
document.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (a) {
    if (a.dataset.goto) { e.preventDefault(); return gotoGuide(a.dataset.goto); }
    if (a.dataset.viewLink) { e.preventDefault(); return show(a.dataset.viewLink); }
    if (a.dataset.scroll) { e.preventDefault(); return document.getElementById(a.dataset.scroll)?.scrollIntoView({ block: "start" }); }
    const href = a.getAttribute("href") || "";
    if (href.startsWith("#") && !href.startsWith("#/") && href.length > 1) {
      const id = decodeURIComponent(href.slice(1));
      if (id === "main") { e.preventDefault(); return skipToMain(); }
      const target = document.getElementById(id);
      if (target && $("#guide").contains(target)) { e.preventDefault(); return gotoGuide(id); }
      // Any other in-page link keeps its normal behaviour and never switches the view.
    }
  }
  const copy = e.target.closest(".copy");
  if (copy) copyCode(copy);
  const ch = e.target.closest(".copyhash");
  if (ch) copyCode(ch, ch.dataset.hash);
});
// The skip link moves focus into the main content and leaves the view and the address as they are.
function skipToMain() {
  const main = document.getElementById("main");
  if (!main) return;
  if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
  main.focus();
}
// Only a known view (#/name) or a guide heading anchor changes what is shown. #main and unknown hashes leave the page as it is.
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith("/")) {
    const v = h.slice(1);
    if (document.getElementById("v-" + v)) return show(v, { push: false });
    return show(current, { push: false });
  }
  if (h && h !== "main") {
    const target = document.getElementById(h);
    if (target && $("#guide").contains(target)) return gotoGuide(h);
  }
  if (h === "main") { history.replaceState(null, "", location.pathname + location.search); skipToMain(); }
  show(current, { push: false });
}
window.addEventListener("hashchange", route);

async function copyCode(btn, given) {
  const text = given ?? btn.parentElement.querySelector("pre").innerText;
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch {}
    ta.remove();
  }
  const label = btn.dataset.label || btn.textContent;
  btn.dataset.label = label;
  btn.textContent = "Copied";
  setTimeout(() => (btn.textContent = label), 1500);
}

function startDiagrams() {
  if (mermaidStarted) return;
  mermaidStarted = true;
  const s = document.createElement("script");
  s.src = "vendor/mermaid.min.js";
  s.onload = async () => {
    try {
      const m = window.mermaid;
      m.initialize({ startOnLoad: false, securityLevel: "strict", theme: "neutral" });
      await m.run({ querySelector: "#guide .mermaid" });
    } catch { /* the diagram source stays readable as text */ }
  };
  document.head.appendChild(s);
}

// ---------- glossary notes (WCAG 1.4.13: hoverable, dismissible, persistent) ----------
const tip = $("#tip");
let tipOwner = null;      // the term button whose note is open
let tipDismissed = null;  // a term closed with Escape stays closed until the pointer or focus leaves it
let tipHideTimer = 0;
let tipOverTip = false;
function placeTip(el) {
  tip.textContent = TERMS[el.dataset.term] || "";
  tip.classList.remove("hidden");
  const r = el.getBoundingClientRect();
  const w = Math.min(320, window.innerWidth - 16);
  tip.style.maxWidth = w + "px";
  let left = r.left + window.scrollX;
  if (left + w > window.scrollX + window.innerWidth - 8) left = window.scrollX + window.innerWidth - 8 - w;
  tip.style.left = Math.max(8, left) + "px";
  // flush with the term's bottom edge, so the pointer can move onto the note without crossing a gap
  tip.style.top = r.bottom + window.scrollY + "px";
}
function openTip(el) {
  if (tipDismissed === el) return;
  clearTimeout(tipHideTimer);
  if (tipOwner && tipOwner !== el) tipOwner.removeAttribute("aria-describedby");
  tipOwner = el;
  placeTip(el);
  el.setAttribute("aria-describedby", "tip");
}
function closeTip() {
  clearTimeout(tipHideTimer);
  tip.classList.add("hidden");
  if (tipOwner) tipOwner.removeAttribute("aria-describedby");
  tipOwner = null;
}
// small grace period so moving the pointer between the term and its note keeps the note open
function scheduleCloseTip() {
  clearTimeout(tipHideTimer);
  tipHideTimer = setTimeout(() => {
    if (tipOverTip) return;
    if (tipOwner && (tipOwner.matches(":hover") || document.activeElement === tipOwner)) return;
    closeTip();
  }, 300);
}
if (tip) {
  tip.addEventListener("mouseenter", () => { tipOverTip = true; clearTimeout(tipHideTimer); });
  tip.addEventListener("mouseleave", () => { tipOverTip = false; scheduleCloseTip(); });
  tip.addEventListener("click", (e) => e.stopPropagation());
}
function initTerms(root = document) {
  $$(".term", root).forEach((node) => {
    let el = node;
    if (el.tagName !== "BUTTON") {
      // a real button: keyboard focus, Enter/Space and the button role come for free
      const b = document.createElement("button");
      b.type = "button";
      for (const a of node.attributes) b.setAttribute(a.name, a.value);
      b.innerHTML = node.innerHTML;
      node.replaceWith(b);
      el = b;
    }
    if (el.dataset.tipReady) return;
    el.dataset.tipReady = "1";
    el.removeAttribute("title");
    el.removeAttribute("aria-label");
    el.addEventListener("mouseenter", () => openTip(el));
    el.addEventListener("mouseleave", () => { if (tipDismissed === el) tipDismissed = null; scheduleCloseTip(); });
    el.addEventListener("focus", () => openTip(el));
    el.addEventListener("blur", () => { if (tipDismissed === el) tipDismissed = null; if (tipOwner === el && !tipOverTip) scheduleCloseTip(); });
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      if (tipOwner === el) return; // already open from hover or focus: a click or tap keeps it open
      tipDismissed = null;
      openTip(el);
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && tipOwner === el) { e.stopPropagation(); tipDismissed = el; closeTip(); }
    });
  });
}
document.addEventListener("click", (e) => { if (!(tip && tip.contains(e.target))) closeTip(); });
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !tipOwner) return;
  const owner = tipOwner;
  if (owner.matches(":hover") || document.activeElement === owner || tipOverTip) tipDismissed = owner;
  closeTip();
});

// ---------- indexer ----------
const TX_FIELDS = "hash block { height timestamp } contractActions { __typename address ... on ContractCall { entryPoint } } ... on RegularTransaction { transactionResult { status } }";
async function gql(query, variables) {
  const res = await fetch(INDEXER, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query, variables }) });
  if (!res.ok) throw new Error("The indexer answered HTTP " + res.status + ". Try again in a moment.");
  const body = await res.json();
  if (body.errors) throw new Error(body.errors.map((e) => e.message).join("; "));
  return body.data;
}
export function classify(input) {
  const v = input.trim().toLowerCase().replace(/^0x/, "");
  if (/^00[0-9a-f]{64}$/.test(v)) return { kind: "identifier", value: v };
  if (/^[0-9a-f]{64}$/.test(v)) return { kind: "hash", value: v };
  return null;
}
async function lookupTx(input) {
  const c = classify(input);
  if (!c) throw new Error("That doesn't look like a transaction identifier (66 hex characters starting with 00) or a hash (64 hex characters).");
  const data = await gql("query($v: HexEncoded!) { transactions(offset: { " + c.kind + ": $v }) { " + TX_FIELDS + " } }", { v: c.value });
  return { kind: c.kind, tx: data?.transactions?.[0] ?? null };
}
// The evidence file and its recorded index load once and are shared by the lookup and the Evidence view.
let evidenceData = null;
function evidenceBundle() {
  evidenceData ??= Promise.all([fetch("data/runs.json").then((r) => r.json()), fetch("data/evidence-index.json").then((r) => r.json())])
    .then(([runs, idx]) => {
      evidenceIndex = idx.index || {};
      const byIdent = {}, byHash = {};
      for (const run of runs.runs) {
        const calls = [...(run.deployTx ? [{ step: "deploy", tx: run.deployTx }] : []), ...run.calls];
        for (const c of calls) if (c.tx) { byIdent[c.tx] = c; const rec = evidenceIndex[c.tx]; if (rec) byHash[rec.hash] = c.tx; }
      }
      return { runs, byIdent, byHash };
    });
  return evidenceData;
}
let lastLookup = "";
async function doLookup(value) {
  const out = $("#lookupResult");
  lastLookup = value;
  out.innerHTML = loadingHtml();
  const c = classify(value);
  if (!c) { out.innerHTML = invalidHtml(); return; }
  try {
    const { kind, tx } = await lookupTx(value);
    if (!tx) { out.innerHTML = notFoundHtml(kind); return; }
    let call = null, recorded = null;
    try {
      const ev = await evidenceBundle();
      const ident = kind === "identifier" ? c.value : ev.byHash[tx.hash];
      call = ident ? ev.byIdent[ident] ?? null : null;
      recorded = ident ? evidenceIndex[ident] ?? null : null;
    } catch { /* the receipt still works without the evidence file */ }
    out.innerHTML = receiptHtml({ tx, entered: c, recorded, call });
    initTerms(out);
  } catch {
    out.innerHTML = waitHtml();
  }
}
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-retry-lookup]")) doLookup(lastLookup);
  const t = e.target.closest('.fp__btn[aria-expanded]');
  if (t) {
    const full = document.getElementById(t.getAttribute("aria-controls"));
    const open = t.getAttribute("aria-expanded") !== "true";
    t.setAttribute("aria-expanded", String(open));
    t.textContent = open ? "Hide" : "Show all";
    if (full) full.hidden = !open;
  }
});
$("#lookupForm").addEventListener("submit", (e) => { e.preventDefault(); doLookup($("#lookupInput").value); });
$$("[data-example]").forEach((b) => b.addEventListener("click", () => { $("#lookupInput").value = b.dataset.example; doLookup(b.dataset.example); }));

async function loadLocks() {
  const el = $("#locks");
  const at = Date.now();
  const rows = await Promise.all(LOCKS.map(async (l) => {
    try {
      const d = await gql("query($a: HexEncoded!) { contract(address: $a) { maintenanceAuthority { threshold counter committee { kind } } } }", { a: l.address });
      const n = d?.contract?.maintenanceAuthority?.committee?.length;
      if (typeof n !== "number") throw new Error("no answer");
      const label = n === 0 ? '<span class="term" data-term="c0">committee 0 · locked</span>' : n === 1 ? '<span class="term" data-term="c1">committee 1 · maintainable reference</span>' : "committee " + n;
      return "<tr><td>" + l.name + '</td><td class="mono">' + short(l.address) + "</td><td>" + label + "</td><td>" + l.expected + "</td><td>" + badge(n === l.expected, "matches the guide", "differs from the guide") + "</td></tr>";
    } catch {
      return "<tr><td>" + l.name + '</td><td class="mono">' + short(l.address) + '</td><td colspan="3"><span class="warn">The indexer did not answer. Reload to try again.</span></td></tr>';
    }
  }));
  el.innerHTML = '<div class="table-wrap"><table><thead><tr><th>Contract</th><th>Address</th><th>Live committee</th><th>Guide says</th><th>Check</th></tr></thead><tbody>' + rows.join("") + "</tbody></table></div>" +
    '<p class="small">Read live at ' + esc(when(at)) + ".</p>";
  initTerms(el);
}

// ---------- key check ----------
function renderKeys() {
  const { vectors, refusals } = runChecks();
  $("#keySummary").innerHTML = '<ul class="plain">' + vectors.map((v) => "<li>" + badge(v.got === v.expected) + " " + esc(v.title) + ' <span class="mono">' + short(v.got) + "</span></li>").join("") + "</ul>";
  $("#keyTable").innerHTML = vectors.map((v) =>
    '<div class="card vec"><p>' + badge(v.got === v.expected) + " <strong>" + esc(v.title) + "</strong></p>" +
    '<p class="mono small">expected ' + v.expected + "<br>computed " + v.got + "</p></div>").join("");
  $("#refusals").innerHTML = '<ul class="plain">' + refusals.map((r) => "<li>" + badge(r.pass) + " " + esc(r.title) + "</li>").join("") + "</ul>";
}

// ---------- evidence ----------
let evidenceLoaded = false;
let evidenceIndex = {};
let evidenceCalls = {};
// A short name for one evidence row, used in the accessible names of its buttons.
const rowLabel = (run, c) => [c.step, c.op, c.account ? "account " + c.account : "", run.label].filter(Boolean).join(", ") + (c.tx ? ", identifier " + c.tx.slice(0, 8) + "…" : "");
async function loadEvidence() {
  if (evidenceLoaded) return;
  evidenceLoaded = true;
  const el = $("#evidenceList");
  try {
    const [{ runs, byIdent }, preprodSuite, preprodH7, threeGaps, authPin, sideProbe] = await Promise.all([
      evidenceBundle(),
      fetch("data/preprod-suite.json").then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch("data/preprod-hybrid7.json").then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch("data/three-gaps-preview.json").then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch("data/auth-pin-preview.json").then((r) => r.ok ? r.json() : null).catch(() => null),
      fetch("data/side-probe-token1.json").then((r) => r.ok ? r.json() : null).catch(() => null),
    ]);
    evidenceCalls = byIdent;
    const previewHtml = runs.runs.map((run) => {
      const calls = [];
      if (run.deployTx) calls.push({ step: "deploy", tx: run.deployTx });
      calls.push(...run.calls);
      return '<article class="card run" data-ev-group="preview"><h3>' + esc(run.label) + "</h3>" +
        '<p class="small">' + esc(contractName(run.contract)) + ' · <span class="mono">' + short(run.contract) + "</span> · Compact " + esc(run.compiler || "?") + " · run " + esc(run.run) + "</p>" +
        '<div class="table-wrap"><table><thead><tr><th>Action &amp; entrypoint</th><th>Identifier</th><th>Recorded</th><th>Live check</th></tr></thead><tbody>' +
        calls.map((c) => {
          const rec = c.tx ? evidenceIndex[c.tx] : null;
          const isSpendAction = c.step && !["deploy", "register", "maintenance-authority-update", "allow", "mint", "spend"].includes(c.step);
          const ep = c.entryPoint || (isSpendAction && (run.profile === "hybrid(default)" || run.profile === "rev-3" || run.contract === "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c" || run.contract === "7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2") ? "via spend entrypoint" : "");
          const what = [c.step, c.op, c.account ? "account " + c.account : "", c.amount ? "amount " + c.amount : "", ep].filter(Boolean).join(" · ");
          const recCell = rec ? "block " + rec.height + "<br>" + fingerprint(rec.hash, "Copy full hash for " + rowLabel(run, c)) + "<br>" + timeHtml(rec.timestamp) : '<span class="small">no identifier recorded</span>';
          const btn = c.tx ? '<button type="button" class="btn btn--secondary btn--sm check" data-tx="' + esc(c.tx) + '" aria-label="Check this transaction: ' + esc(rowLabel(run, c)) + '">Check this transaction</button><div class="checkOut" aria-live="polite"></div>' : "";
          return "<tr><td>" + esc(what) + '</td><td class="mono">' + (c.tx ? short(c.tx) : "") + "</td><td>" + recCell + "</td><td>" + btn + "</td></tr>";
        }).join("") + "</tbody></table></div></article>";
    }).join("");

    const preprodSuiteHtml = preprodSuite ? '<article class="card run" data-ev-group="preprod-suite"><h3>Preprod asset suite (all six profiles indexed)</h3>' +
      '<p class="small">Network: Midnight Preprod · run ' + esc(preprodSuite.run || "49734027026") + ' · <code>evidence/preprod-suite.json</code></p>' +
      '<div class="table-wrap"><table><thead><tr><th>Profile</th><th>Contract</th><th>Status</th><th>Deploy / calls</th></tr></thead><tbody>' +
      (preprodSuite.profiles || []).map((pr) => {
        const txKeys = Object.entries(pr).filter(([k, v]) => /Tx$/.test(k) && typeof v === "string").map(([k, v]) => k.replace(/Tx$/, "") + " (" + short(v) + ")");
        return "<tr><td><strong>" + esc(pr.profile) + '</strong></td><td class="mono">' + esc(short(pr.address || "")) + "</td><td>" + esc(pr.status || "pass") + '</td><td class="small">' + esc(txKeys.join(", ")) + "</td></tr>";
      }).join("") + "</tbody></table></div></article>" : "";

    const preprodH7Html = preprodH7 ? '<article class="card run" data-ev-group="preprod-hybrid7"><h3>Preprod hybrid-7 governance and verifier rotation</h3>' +
      '<p class="small">Network: Midnight Preprod · contract <span class="mono">' + esc(short(preprodH7.address || "")) + "</span> · block " + esc(preprodH7.block || "") + " · run " + esc(preprodH7.run || "49395278106") + ' · <code>evidence/preprod-hybrid7.json</code></p>' +
      '<div class="table-wrap"><table><thead><tr><th>Step</th><th>Status</th><th>Transaction</th></tr></thead><tbody>' +
      (preprodH7.steps || []).map((st) => "<tr><td>" + esc(st.name || String(st.id)) + "</td><td>" + esc(st.status || "pass") + '</td><td class="mono">' + esc(short(st.tx || "")) + "</td></tr>").join("") +
      "</tbody></table></div></article>" : "";

    const threeGapsHtml = threeGaps ? '<article class="card run" data-ev-group="three-gaps"><h3>Preview three-gaps evidence (reader, link, continuity)</h3>' +
      '<p class="small">Network: Midnight Preview · read ' + esc(threeGaps.readAt || "") + ' · <code>evidence/three-gaps-preview.json</code></p>' +
      '<div class="table-wrap"><table><thead><tr><th>Part</th><th>Contract</th><th>Status</th></tr></thead><tbody>' +
      ["reader", "link", "continuity"].filter((k) => threeGaps[k]).map((k) => {
        const info = threeGaps[k];
        return "<tr><td><strong>" + esc(k) + '</strong></td><td class="mono">' + esc(short(info.contract || "")) + '</td><td class="small">' + esc(info.status || "indexed on Preview") + "</td></tr>";
      }).join("") + "</tbody></table></div></article>" : "";

    const authPinHtml = authPin ? (() => {
      const rows = [
        { call: "deploy", note: "New contract (reader-7 and continuity-pin were not edited)", tx: authPin.deployTx, block: authPin.deployBlock || 626600, hash: "" },
        { call: "handoff", note: "Maintenance committee: " + (authPin.committee?.length || 3) + " keys, threshold " + (authPin.committee?.threshold || 2), tx: authPin.handoffTx, block: 626607, hash: "" },
        authPin.replace ? { call: "replace", note: "Seats " + (authPin.replace.seats || []).join(" & ") + " rotate verifier word", tx: authPin.replace.tx, block: authPin.replace.block, hash: authPin.replace.hash } : null,
        authPin.record ? { call: "record", note: "Seats " + (authPin.record.seats || []).join(" & ") + " post-replace call (seat 2 did not sign replace)", tx: authPin.record.tx, block: authPin.record.block, hash: authPin.record.hash } : null,
        authPin.bind ? { call: "bind", note: "Seats " + (authPin.bind.seats || []).join(" & ") + " store Keel digest " + short(authPin.bind.digest || "") + " and Cardano Preprod tx " + short(authPin.bind.spentTx || ""), tx: authPin.bind.tx, block: authPin.bind.block, hash: authPin.bind.hash } : null,
      ].filter(Boolean);
      return '<article class="card run" data-ev-group="auth-pin"><h3>Preview 2-of-3 authorized reader and continuity pin (auth-pin)</h3>' +
        '<p class="small">Network: Midnight Preview · contract <span class="mono">' + esc(short(authPin.contract || "")) + '</span> · <code>evidence/auth-pin-preview.json</code>. <code>reader-7</code> (<span class="mono">' + esc(short(authPin.notEdited?.reader7 || "")) + '</span>) and <code>continuity-pin</code> (<span class="mono">' + esc(short(authPin.notEdited?.continuityPin || "")) + '</span>) were not edited and remain mechanism proofs. Not ML-DSA. Not an external audit. Not mainnet.</p>' +
        '<div class="table-wrap"><table><thead><tr><th>Call</th><th>Identifier</th><th>Recorded</th><th>Live check</th></tr></thead><tbody>' +
        rows.map((r) => {
          const recCell = "block " + esc(String(r.block)) + (r.hash ? "<br>" + fingerprint(r.hash, "Copy full hash for auth-pin " + r.call) : "");
          const btn = r.tx ? '<button type="button" class="btn btn--secondary btn--sm check" data-tx="' + esc(r.tx) + '" aria-label="Check this transaction: auth-pin ' + esc(r.call) + ', identifier ' + esc(r.tx.slice(0, 8)) + '…">Check this transaction</button><div class="checkOut" aria-live="polite"></div>' : "";
          return "<tr><td><strong>" + esc(r.call) + '</strong><br><span class="small">' + esc(r.note) + '</span></td><td class="mono">' + esc(short(r.tx || "")) + "</td><td>" + recCell + "</td><td>" + btn + "</td></tr>";
        }).join("") + "</tbody></table></div></article>";
    })() : "";

    const sideProbeHtml = sideProbe ? '<article class="card run" data-ev-group="side-probe"><h3>Preview token-1 side probe (separate contract burn)</h3>' +
      '<p class="small">Network: Midnight Preview · side-probe contract <span class="mono">' + esc(short(sideProbe.contract_address || "")) + '</span> (deploy block ' + esc(String(sideProbe.block || 514537)) + ') · <code>evidence/side-probe-token1.json</code>. Original Preview <code>token-1</code> (<span class="mono">' + esc(short(sideProbe.original_contract || "")) + '</span>) still has no indexed burn; this side probe does not close Step 8B on <span class="mono">af84a5e8…</span>.</p>' +
      '<div class="table-wrap"><table><thead><tr><th>Call</th><th>Identifier</th><th>Recorded</th><th>Live check</th></tr></thead><tbody>' +
      (sideProbe.transactions || []).map((t) => {
        const txId = t.tx || "";
        const recCell = "block " + esc(String(t.block || "")) + (t.hash ? "<br>" + fingerprint(t.hash, "Copy full hash for side-probe " + (t.name || t.circuit)) : "");
        const btn = txId ? '<button type="button" class="btn btn--secondary btn--sm check" data-tx="' + esc(txId) + '" aria-label="Check this transaction: side-probe ' + esc(t.name || t.circuit || "") + ', identifier ' + esc(txId.slice(0, 8)) + '…">Check this transaction</button><div class="checkOut" aria-live="polite"></div>' : "";
        return "<tr><td><strong>" + esc(t.name || t.circuit || "") + '</strong> · <span class="small">' + esc(t.circuit || "") + '</span></td><td class="mono">' + esc(short(txId)) + "</td><td>" + recCell + "</td><td>" + btn + "</td></tr>";
      }).join("") + "</tbody></table></div></article>" : "";

    el.innerHTML = previewHtml + preprodSuiteHtml + preprodH7Html + threeGapsHtml + authPinHtml + sideProbeHtml;
    $$(".check", el).forEach((b) => b.addEventListener("click", () => checkRow(b)));
    applyEvidenceFilter();
  } catch (e) {
    el.innerHTML = '<div class="state state--wait"><span class="state__icon">' + ICON.wait + "</span><p class=\"state__title\">The evidence file didn't load</p><p>Reload the page in a moment.</p></div>";
  }
}
async function checkRow(btn) {
  const out = btn.nextElementSibling;
  out.innerHTML = '<span class="small">Checking…</span>';
  try {
    const { tx } = await lookupTx(btn.dataset.tx);
    if (!tx) { out.innerHTML = rowNotFoundHtml(); return false; }
    const rec = evidenceIndex[btn.dataset.tx];
    out.innerHTML = rowResultHtml({ tx, recorded: rec, call: evidenceCalls[btn.dataset.tx] });
    return !rec || rec.hash === tx.hash;
  } catch {
    out.innerHTML = rowWaitHtml();
    return false;
  }
}
function applyEvidenceFilter() {
  const active = document.querySelector(".ev-filter.active");
  const group = active ? active.dataset.ev : "all";
  $$("#evidenceList [data-ev-group]").forEach((card) => { card.hidden = group !== "all" && card.dataset.evGroup !== group; });
}
$$(".ev-filter").forEach((b) => b.addEventListener("click", () => {
  $$(".ev-filter").forEach((x) => { const on = x === b; x.classList.toggle("active", on); x.setAttribute("aria-pressed", String(on)); });
  applyEvidenceFilter();
}));
$$(".ev-filter").forEach((x) => x.setAttribute("aria-pressed", String(x.classList.contains("active"))));

$("#checkAll").addEventListener("click", async () => {
  const btns = $$("#evidenceList [data-ev-group]:not([hidden]) .check");
  const status = $("#checkAllStatus");
  let ok = 0, done = 0;
  for (const b of btns) {
    if (await checkRow(b)) ok++;
    done++;
    status.textContent = done + " of " + btns.length + " checked, " + ok + " found on chain";
  }
});

// ---------- build ----------
function renderProfiles() {
  const f = (document.querySelector(".filter[data-ed].active") || { dataset: { ed: "all" } }).dataset.ed;
  $("#profiles").innerHTML = '<div class="table-wrap"><table class="profiles"><thead><tr><th>Profile</th><th>Hash</th><th>Ed25519 in the circuit</th><th>Compile</th><th>Status</th></tr></thead><tbody>' +
    PROFILES.filter((p) => f === "all" || p.ed25519 === f).map((p) =>
      "<tr><td><strong>" + esc(p.name) + '</strong><br><span class="small mono">' + esc(p.file) + "</span></td><td>" + p.hash + "</td><td>" + esc(ED_LABEL[p.ed25519]) +
      '</td><td><div class="code inline"><button class="copy" type="button" aria-label="Copy command">Copy</button><pre><code>' + esc(p.compile) + "</code></pre></div></td><td>" + esc(p.status) + "</td></tr>" +
      '<tr class="detail"><td colspan="5"><details><summary>Use and porting notes for ' + esc(p.name) + "</summary><p>" + esc(p.use) + "</p><p class=\"small\">Circuits: " + esc(p.circuits) + "</p>" +
      (p.preview ? '<p class="small">On Preview: <span class="mono">' + esc(p.preview) + "</span>" + (p.preview2 ? '<br><span class="mono">' + esc(p.preview2) + "</span>" : "") + "</p>" : "") + (p.preprod ? '<p class="small">On Preprod: <span class="mono">' + esc(p.preprod) + "</span></p>" : "") +
      "<p><strong>Porting to an EVM chain</strong></p><ul>" + portingNote(p).map((n) => "<li>" + esc(n) + "</li>").join("") + "</ul></details></td></tr>").join("") +
    "</tbody></table></div>";
}
function syncFilters() { $$(".filter[data-ed]").forEach((x) => x.setAttribute("aria-pressed", String(x.classList.contains("active")))); }
$$(".filter[data-ed]").forEach((b) => b.addEventListener("click", () => { $$(".filter[data-ed]").forEach((x) => x.classList.toggle("active", x === b)); syncFilters(); renderProfiles(); }));
syncFilters();

// ---------- guide search ----------
let searchTimer;
$("#search").addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(runSearch, 150); });
function runSearch() {
  const q = $("#search").value.trim().toLowerCase();
  const out = $("#searchResults");
  $$("#guide .hit").forEach((e) => e.classList.remove("hit"));
  if (q.length < 2) { out.innerHTML = ""; return; }
  const blocks = $$("#guide p, #guide li, #guide td, #guide pre, #guide h2, #guide h3, #guide h4");
  const hits = [];
  let heading = "";
  for (const b of blocks) {
    if (/^H[234]$/.test(b.tagName)) heading = b;
    const t = b.textContent;
    const i = t.toLowerCase().indexOf(q);
    if (i < 0) continue;
    if (b.tagName === "LI" && b.closest("td")) continue;
    hits.push({ el: b, heading, snip: (i > 40 ? "…" : "") + t.slice(Math.max(0, i - 40), i) + "\u0000" + t.slice(i, i + q.length) + "\u0001" + t.slice(i + q.length, i + q.length + 60) + "…" });
    if (hits.length >= 40) break;
  }
  const closeBtn = '<button type="button" class="btn btn--secondary btn--sm" id="closeSearch">Close</button>';
  out.innerHTML = hits.length
    ? '<div class="search-head"><span class="small">' + hits.length + (hits.length >= 40 ? "+" : "") + " matches</span>" + closeBtn + '</div><ol class="results">' + hits.map((h, n) => '<li><button type="button" class="linkish" data-hit="' + n + '">' + esc(h.heading ? h.heading.textContent : "Top") + "</button><br><span class=\"small\">" + esc(h.snip).replace("\u0000", "<mark>").replace("\u0001", "</mark>") + "</span></li>").join("") + "</ol>"
    : '<div class="search-head"><span class="small">No matches.</span>' + closeBtn + "</div>";
  const closeSearch = () => { out.innerHTML = ""; };
  const cb = $("#closeSearch");
  if (cb) cb.addEventListener("click", closeSearch);
  $$("[data-hit]", out).forEach((b) => b.addEventListener("click", () => {
    const el = hits[Number(b.dataset.hit)].el;
    closeSearch();
    el.classList.add("hit");
    el.scrollIntoView({ block: "center" });
  }));
}
document.addEventListener("click", (e) => {
  const tools = $(".guide-tools");
  const out = $("#searchResults");
  if (tools && out && out.innerHTML && !tools.contains(e.target)) out.innerHTML = "";
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { const out = $("#searchResults"); if (out && out.innerHTML) out.innerHTML = ""; }
});

// ---------- start ----------
initTerms();
renderKeys();
renderProfiles();
route();
loadLocks();
