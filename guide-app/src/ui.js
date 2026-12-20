// Q-VITRN guide: presentation-only helpers (theme, explorer copy hint, paste guard,
// focus on results, current-page state). It reads no secret, stores nothing and sends nothing.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// Theme: follows the system; the button switches for this visit (nothing is stored).
const root = document.documentElement;
const themeBtn = $("#themeToggle");
if (themeBtn) {
  themeBtn.hidden = false;
  const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  themeBtn.setAttribute("aria-pressed", String(isDark()));
  themeBtn.addEventListener("click", () => {
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : !matchMedia("(prefers-color-scheme: light)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    themeBtn.setAttribute("aria-pressed", String(!dark));
  });
}

// Toast
const toast = $("#uiToast");
let toastTimer;
let toastReturn = null;
function hideToast() {
  clearTimeout(toastTimer);
  toast.hidden = true;
  if (toastReturn && document.contains(toastReturn)) toastReturn.focus();
  toastReturn = null;
}
function say(text) {
  if (!toast) return;
  toast.replaceChildren();
  const msg = document.createElement("span");
  msg.className = "toast__text";
  msg.textContent = text;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "toast__close";
  close.setAttribute("aria-label", "Close message");
  close.textContent = "\u00d7";
  close.addEventListener("click", hideToast);
  toast.append(msg, close);
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 6000);
}
if (toast) {
  // Reading time: the message stays while the pointer rests on it or focus is inside it.
  const pause = () => clearTimeout(toastTimer);
  const resume = () => { clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.hidden = true; }, 6000); };
  toast.addEventListener("mouseenter", pause);
  toast.addEventListener("mouseleave", resume);
  toast.addEventListener("focusin", pause);
  toast.addEventListener("focusout", resume);
  toast.addEventListener("keydown", (e) => { if (e.key === "Escape" && !toast.hidden) hideToast(); });
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; }
  catch {
    const ta = document.createElement("textarea");
    ta.value = t; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch {}
    ta.remove(); return ok;
  }
}

// Explorer links: open the explorer in a new tab and copy the full hash as a fallback.
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href*="midnightexplorer.com"]');
  if (!a) return;
  const m = (a.getAttribute("href") || "").match(/([0-9a-f]{64})/i);
  if (!m) return;
  toastReturn = a;
  copyText(m[1]).then((ok) => { if (ok) say("Hash copied, paste it into the search box if the explorer asks."); });
});

// Lookup box: character count and a recovery-phrase paste guard.
const input = $("#lookupInput");
const count = $("#lookupCount");
const guard = $("#lookupGuard");
function looksLikePhrase(v) {
  const words = v.trim().split(/\s+/).filter(Boolean);
  return words.length >= 12 && words.every((w) => /^[a-z]+$/i.test(w));
}
if (input) {
  const update = () => {
    const v = input.value.trim().replace(/^0x/i, "");
    if (looksLikePhrase(input.value)) {
      input.value = "";
      if (guard) guard.hidden = false;
      input.setAttribute("aria-invalid", "true");
      if (count) count.textContent = "";
      return;
    }
    // Once the box no longer holds a phrase, the warning and the invalid state clear together,
    // including when the user empties the box again.
    input.removeAttribute("aria-invalid");
    if (guard) guard.hidden = true;
    if (!count) return;
    if (!v) { count.textContent = ""; return; }
    const kind = /^00[0-9a-f]{64}$/i.test(v) ? "looks like an evidence identifier" : /^[0-9a-f]{64}$/i.test(v) ? "looks like a transaction hash" : "an identifier has 66 characters, a hash has 64";
    count.textContent = v.length + " characters · " + kind;
  };
  input.addEventListener("input", update);
  input.addEventListener("paste", () => setTimeout(update, 0));
  // The guard empties the box itself, so typing or deleting in the empty box fires no input event.
  // Any edit key or a new focus in the box then clears the warning and aria-invalid.
  const clearIfEmpty = () => { if (input.getAttribute("aria-invalid") === "true" && !input.value && !looksLikePhrase(input.value)) update(); };
  input.addEventListener("keydown", (e) => { if (e.key.length === 1 || e.key === "Backspace" || e.key === "Delete") setTimeout(clearIfEmpty, 0); });
  input.addEventListener("focus", clearIfEmpty);
}

// Move focus to a fresh lookup result so screen readers and keyboards land on it.
const result = $("#lookupResult");
if (result) {
  new MutationObserver(() => {
    const card = result.querySelector(".verdict, .state, .found, .warn, p");
    if (!card || card.textContent.startsWith("Asking")) return;
    card.setAttribute("tabindex", "-1");
    card.focus({ preventScroll: false });
  }).observe(result, { childList: true });
}

// Mark the current section for assistive tech, mirroring app.js's .active class.
const nav = $("#nav");
if (nav) {
  const sync = () => $$("button", nav).forEach((b) => (b.classList.contains("active") ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  new MutationObserver(sync).observe(nav, { subtree: true, attributes: true, attributeFilter: ["class"] });
  sync();
}

// Keyboard-focusable, labelled scroll regions: code blocks, diagrams and table containers
// that overflow get tabindex="0", role="region" and a short aria-label, so keyboard users can
// scroll them. Regions that fit (or stack into cards on phones) get those attributes removed.
function headingBefore(el) {
  let n = el;
  while (n && n !== document.body) {
    let p = n.previousElementSibling;
    while (p) {
      if (/^H[1-6]$/.test(p.tagName)) return p.textContent.trim();
      const h = p.querySelector && [...p.querySelectorAll("h1,h2,h3,h4,h5,h6")].pop();
      if (h) return h.textContent.trim();
      p = p.previousElementSibling;
    }
    n = n.parentElement;
  }
  const view = el.closest(".view");
  const h = view && view.querySelector("h2");
  return h ? h.textContent.trim() : "";
}
function regionLabel(el) {
  const where = headingBefore(el);
  const suffix = where ? ": " + where : "";
  if (el.matches(".table-wrap") || el.tagName === "TABLE") {
    const table = el.tagName === "TABLE" ? el : el.querySelector("table");
    const cap = table && table.querySelector("caption");
    if (cap) return "Table: " + cap.textContent.trim();
    const cols = table ? [...table.querySelectorAll("thead th")].map((t) => t.textContent.trim()).filter(Boolean) : [];
    return "Table" + (cols.length ? " (" + cols.join(", ") + ")" : suffix);
  }
  if (el.matches(".mermaid, .diagram")) return "Diagram" + suffix;
  const lang = el.querySelector("code[class*='lang-']");
  const m = lang && (lang.className.match(/lang-([\w-]+)/) || [])[1];
  return "Code" + (m && m !== "mermaid" ? " (" + m + ")" : "") + suffix;
}
function overflows(el) {
  if (!el.isConnected || el.clientWidth === 0) return false;
  const cs = getComputedStyle(el);
  const scrolls = (v) => v === "auto" || v === "scroll";
  return (scrolls(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) || (scrolls(cs.overflowY) && el.scrollHeight > el.clientHeight + 1);
}
// two regions under the same heading get "(1)", "(2)" so each landmark name is unique
function uniquify(el) {
  const base = el.getAttribute("aria-label");
  const same = $$(REGION_SEL + ",[data-scroll-region]").filter((o) => o !== el && o.dataset.scrollRegion && (o.getAttribute("aria-label") || "").replace(/ \(\d+\)$/, "") === base);
  if (!same.length) return;
  const used = new Set(same.map((o) => o.getAttribute("aria-label")));
  if (!used.has(base)) return;
  if (!/ \(\d+\)$/.test(same[0].getAttribute("aria-label"))) same[0].setAttribute("aria-label", base + " (1)");
  let i = 2;
  while ([...used].includes(base + " (" + i + ")") || base + " (" + i + ")" === same[0].getAttribute("aria-label")) i++;
  el.setAttribute("aria-label", base + " (" + i + ")");
}
const REGION_SEL = "pre, .mermaid, .diagram, .table-wrap, .codeblock";
function syncScrollRegions() {
  for (const el of $$(REGION_SEL)) {
    // the diagram wrapper scrolls, not the .mermaid source inside it
    const target = el.matches(".mermaid") && el.parentElement.matches(".diagram") ? null : el;
    if (!target) continue;
    if (overflows(target)) {
      target.setAttribute("tabindex", "0");
      target.setAttribute("role", "region");
      if (!target.hasAttribute("aria-label") || target.dataset.scrollRegion) target.setAttribute("aria-label", regionLabel(target));
      uniquify(target);
      target.dataset.scrollRegion = "1";
    } else if (target.dataset.scrollRegion) {
      target.removeAttribute("tabindex");
      target.removeAttribute("role");
      target.removeAttribute("aria-label");
      delete target.dataset.scrollRegion;
    }
  }
}
let regionTimer = 0;
const queueRegions = () => { clearTimeout(regionTimer); regionTimer = setTimeout(syncScrollRegions, 120); };
new MutationObserver(queueRegions).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden", "style", "open"] });
window.addEventListener("resize", queueRegions);
window.addEventListener("load", queueRegions);
document.addEventListener("toggle", queueRegions, true);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueRegions);
queueRegions();
