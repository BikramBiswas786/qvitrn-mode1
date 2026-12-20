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

// Escape closes the glossary note.
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { const tip = $("#tip"); if (tip) tip.classList.add("hidden"); }
});
