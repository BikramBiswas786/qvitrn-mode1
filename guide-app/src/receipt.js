// Markup builders for the Verify result, evidence rows and empty states (pure functions, no DOM).
// They follow the design's markup contract: verdict + trust rows tagged with where each check ran,
// a neutral empty state for "not found", and fingerprints with copy and expand.
import { PROFILES } from "./profiles.js";

export const EXPLORER = "https://preview.midnightexplorer.com/transactions/";
export const TRUST_LINE = "The Ed25519 signature and the one-time code both passed, inside the same proof. The code is now locked to a new one for next time.";

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const svg = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
export const ICON = {
  ok: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  bad: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  unk: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 17h.01"/>'),
  wait: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  info: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'),
};

let fpSeq = 0;
// First 6 ... last 4, copy, expand.
export function fingerprint(full, copyLabel = "Copy full hash") {
  const id = "fp-" + ++fpSeq;
  const shortText = full.slice(0, 6) + "…" + full.slice(-4);
  return '<span class="fp"><code class="fp__short" title="' + esc(full) + '">' + esc(shortText) + "</code> " +
    '<button type="button" class="fp__btn copyhash" data-hash="' + esc(full) + '" aria-label="' + esc(copyLabel) + '">Copy</button> ' +
    '<button type="button" class="fp__btn" aria-expanded="false" aria-controls="' + id + '">Show all</button> ' +
    '<code class="fp__full mono" id="' + id + '" hidden>' + esc(full) + "</code></span>";
}

const fmt = (tz, opts) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour12: false, ...opts });
const IST_DATE = fmt("Asia/Kolkata", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const UTC_DATE = fmt("UTC", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const UTC_TIME = fmt("UTC", { hour: "2-digit", minute: "2-digit" });
const DAY = fmt("Asia/Kolkata", { year: "numeric", month: "numeric", day: "numeric" });
const DAY_UTC = fmt("UTC", { year: "numeric", month: "numeric", day: "numeric" });
// "4 Dec 2026, 19:49 IST" and "(14:19 UTC)"; the UTC part carries its date only when it differs from the IST date.
export function whenParts(ms) {
  const d = new Date(ms);
  const sameDay = DAY.format(d) === DAY_UTC.format(d);
  return { ist: IST_DATE.format(d) + " IST", utc: "(" + (sameDay ? UTC_TIME.format(d) : UTC_DATE.format(d)) + " UTC)" };
}
export const timeHtml = (ms) => {
  const t = whenParts(ms);
  return '<span class="time"><span class="time__ist">' + esc(t.ist) + '</span> <span class="time__utc">' + esc(t.utc) + "</span></span>";
};

export const profileOf = (address) => PROFILES.find((p) => p.preview === address || p.preview2 === address) || null;

const TAG = { proof: "In the Midnight proof", indexer: "From the public indexer", browser: "Compared in this browser" };
const tag = (t) => ' <span class="path-tag">' + TAG[t] + "</span>";
const row = (tone, name, stateText, where, detail) =>
  '<li class="trust-row trust-row--' + tone + '">' + ICON[tone] + '<div><span class="trust-row__name">' + esc(name) + '</span> <span class="trust-row__state">' + esc(stateText) + "</span>" + tag(where) + "</div>" +
  (detail ? '<div class="trust-row__detail">' + detail + "</div>" : "") + "</li>";

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const words = (s) => String(s).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

// The indexer reports one entry point ("spend"); the evidence file knows the operation ("issue").
export function actionOf(tx, evidenceCall) {
  const a = (tx.contractActions || [])[0];
  const type = a?.__typename || "";
  const entry = a?.entryPoint || "";
  const verb = type === "ContractDeploy" ? "deploy" : type === "ContractUpdate" ? "maintenance update" : (entry ? words(entry) : "transaction");
  const op = evidenceCall?.step === "spend" && evidenceCall.op ? evidenceCall.op : (evidenceCall?.step && evidenceCall.step !== "spend" ? evidenceCall.step : verb);
  return { address: a?.address || "", entry, type, verb, op: words(op) };
}

export const checksSignature = (profile, entry) => !!profile && profile.ed25519 === "yes" && (entry === "spend" || entry === "mint");

// opts: { tx, entered: {kind,value}, recorded: {hash,height}|null, call: evidence call|null }
export function receiptHtml({ tx, entered, recorded, call }) {
  const act = actionOf(tx, call);
  const profile = profileOf(act.address);
  const name = profile ? profile.name : "contract " + act.address.slice(0, 8) + "…";
  const status = tx.transactionResult?.status || "";
  const succeeded = status === "SUCCESS" || status === "";
  const byEntry = entered?.kind === "hash";
  const hashOk = byEntry ? entered.value === tx.hash : (recorded ? recorded.hash === tx.hash : null);
  let tone = "ok", word = "Matches", headline;
  if (hashOk === false) { tone = "bad"; word = "Doesn't match"; headline = "The indexer returned a different hash from the one recorded for this transaction."; }
  else if (!succeeded) { tone = "unk"; word = "Couldn't be checked"; headline = "Recorded on Midnight Preview, and the indexer reports that this transaction did not complete."; }
  else if (checksSignature(profile, act.entry)) headline = TRUST_LINE;
  else if (act.entry === "register" && profile) headline = "Recorded on Midnight Preview: a register call on the " + profile.name + " contract" + (recorded && recorded.height === tx.block.height ? ", at the block the evidence names." : ".");
  else headline = "Recorded on Midnight Preview: " + act.verb + " on " + name + ".";

  const rows = [];
  if (tone === "ok" && checksSignature(profile, act.entry)) {
    rows.push(row("ok", "Signature:", "Passed", "proof", "Verified on chain when Midnight accepted this block (reported SUCCESS by the public indexer; this browser does not re-verify the proof locally). Ed25519 over the full intent runs inside the same circuit as the one-time code."));
    rows.push(row("ok", "One-time hash lock:", "Passed", "proof", "Verified on chain by the network (indexer status SUCCESS): the one-time code's " + esc(profile.hash) + " hash matched the stored lock, and a new lock was stored for next time."));
  }
  if (hashOk !== null) rows.push(row(hashOk ? "ok" : "bad", "Data fingerprint:", hashOk ? "Matches" : "Differs", "browser", hashOk ? (byEntry ? "The hash returned by the indexer equals the one you entered." : "The hash returned by the indexer equals the one recorded in the evidence file.") : ""));
  rows.push(row(succeeded ? "ok" : "unk", "Public record:", succeeded ? "Found" : "Found, not completed", "indexer", "Block " + tx.block.height + (status ? " · " + esc(status.toLowerCase().replace("_", " ")) : "")));

  const title = cap(act.op) + " on " + name;
  return '<article class="verdict verdict--' + tone + ' receipt" tabindex="-1" aria-labelledby="rc-h">' +
    '<div class="verdict__head"><span class="verdict__icon">' + ICON[tone] + '</span><div role="status"><span class="verdict__word">' + word + '</span><p class="verdict__headline" id="rc-h">' + esc(headline) + "</p></div></div>" +
    '<ul class="trust-rows" aria-label="What was checked">' + rows.join("") + "</ul>" +
    '<div class="receipt__body"><h3 class="receipt__title">' + esc(title) + "</h3>" +
    '<dl class="kv"><dt>When</dt><dd>' + timeHtml(tx.block.timestamp) + "</dd>" +
    '<dt><span class="term" data-term="block">Block</span></dt><dd>' + tx.block.height + "</dd>" +
    '<dt>Transaction <span class="term" data-term="hash">hash</span></dt><dd>' + fingerprint(tx.hash) + "</dd>" +
    (act.entry && words(act.entry) !== act.op ? "<dt>Contract entrypoint</dt><dd><code>" + esc(act.entry) + "</code></dd>" : "") +
    "<dt>Contract</dt><dd>" + esc(name) + " · " + fingerprint(act.address) + "</dd></dl></div>" +
    '<div class="receipt__actions"><a class="btn btn--primary" href="' + EXPLORER + esc(tx.hash) + '" target="_blank" rel="noopener noreferrer" aria-describedby="rc-note">Check this transaction</a>' +
    '<button type="button" class="btn btn--secondary copyhash" data-hash="' + esc(tx.hash) + '">Copy full hash</button></div>' +
    '<p class="receipt__note" id="rc-note">Opens the Midnight Preview <span class="term" data-term="explorer">explorer</span> in a new tab and copies the full hash. If the explorer asks you to wait, paste the hash into its search box. The explorer adds 0x and shows UTC; it is the same transaction.</p></article>';
}

export const loadingHtml = () => '<div class="state" aria-busy="true"><div class="spinner" role="progressbar" aria-label="Checking"></div><p class="state__title">Asking the public indexer…</p><span class="skeleton"></span></div>';

// Neutral, never red: nothing has been recorded for this value yet.
export const notFoundHtml = (kind) =>
  '<div class="state state--empty"><span class="state__icon">' + ICON.info + '</span><p class="state__title">No transaction with that ' + (kind === "identifier" ? "identifier" : "hash") + " yet</p>" +
  "<p>Check for a missing character, or paste the hash from EVIDENCE.md.</p></div>";

export const waitHtml = () =>
  '<div class="state state--wait"><span class="state__icon">' + ICON.wait + '</span><p class="state__title">The indexer didn\'t answer in time</p><p>Press Check again in a minute.</p>' +
  '<div class="btn-row"><button class="btn btn--secondary" type="button" data-retry-lookup>Check again</button></div></div>';

export const invalidHtml = () =>
  '<div class="state state--empty"><span class="state__icon">' + ICON.info + '</span><p class="state__title">That isn\'t a transaction identifier or hash yet</p>' +
  "<p>An identifier has 66 characters and starts with 00. A hash has 64. Letters a to f and digits only.</p></div>";

// Compact result for the evidence rows.
export function rowResultHtml({ tx, recorded, call }) {
  const act = actionOf(tx, call);
  const profile = profileOf(act.address);
  const name = profile ? profile.name : "contract " + act.address.slice(0, 8) + "…";
  const same = !recorded || recorded.hash === tx.hash;
  return '<span class="pill ' + (same ? "pill--ok" : "pill--err") + '">' + (same ? "Found on chain" : "Hash differs") + "</span> " +
    "block " + tx.block.height + " · " + esc(act.verb) + " on " + esc(name) + tag("indexer") + '<br><span class="small">' + timeHtml(tx.block.timestamp) + "</span>";
}
export const rowNotFoundHtml = () => '<span class="pill pill--neutral">Not found yet</span>' + tag("indexer");
export const rowWaitHtml = () => '<span class="pill pill--wait">No answer yet</span> <span class="small">Press Check again in a minute.</span>';
