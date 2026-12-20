import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fingerprint, receiptHtml } from "../src/receipt.js";

const src = (f) => readFileSync(new URL(f, import.meta.url), "utf8");

test("skip link: #main moves focus to main and never switches the view", () => {
  const app = src("../src/app.js");
  // anchor clicks: only #main is handled as the skip link, and only guide anchors open the guide
  assert.match(app, /if \(id === "main"\) \{ e\.preventDefault\(\); return skipToMain\(\); \}/);
  assert.match(app, /if \(target && \$\("#guide"\)\.contains\(target\)\) \{ e\.preventDefault\(\); return gotoGuide\(id\); \}/);
  // the old catch-all that sent every #hash to the guide is gone
  assert.doesNotMatch(app, /return gotoGuide\(decodeURIComponent\(href\.slice\(1\)\)\)/);
  // skipToMain focuses main with tabindex -1 and does not call show()
  const fn = app.slice(app.indexOf("function skipToMain"), app.indexOf("// Only a known view"));
  assert.match(fn, /setAttribute\("tabindex", "-1"\)/);
  assert.match(fn, /main\.focus\(\)/);
  assert.doesNotMatch(fn, /show\(|gotoGuide\(/);
  // the router leaves #main and unknown hashes alone
  const route = app.slice(app.indexOf("function route()"), app.indexOf('window.addEventListener("hashchange"'));
  assert.match(route, /h === "main"/);
  assert.doesNotMatch(route, /show\("verify"/);
});

test("copy buttons: fingerprint takes a label, and evidence rows give each one its own", () => {
  assert.match(fingerprint("ab".repeat(32)), /aria-label="Copy full hash"/);
  const a = fingerprint("ab".repeat(32), 'Copy full hash for issue, run "A" <x>');
  assert.match(a, /aria-label="Copy full hash for issue, run &quot;A&quot; &lt;x&gt;"/);
  const app = src("../src/app.js");
  assert.match(app, /fingerprint\(rec\.hash, "Copy full hash for " \+ rowLabel\(run, c\)\)/);
  assert.match(app, /aria-label="Check this transaction: ' \+ esc\(rowLabel\(run, c\)\)/);
});

test("explorer link is described by the note that says it copies the hash", () => {
  const MODE1 = "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c";
  const hash = "f956fff2225abdb2949af7e7b17abb0ada9818aa93a0e29dd7e01a0005cf8012";
  const html = receiptHtml({ tx: { hash, block: { height: 395627, timestamp: 0 }, contractActions: [{ __typename: "ContractCall", address: MODE1, entryPoint: "spend" }], transactionResult: { status: "SUCCESS" } }, entered: { kind: "hash", value: hash }, recorded: null, call: null });
  assert.match(html, /<a class="btn btn--primary"[^>]*aria-describedby="rc-note">/);
  assert.match(html, /<p class="receipt__note" id="rc-note">/);
});

test("result card: the receipt is focusable and ui.js moves focus to the new result", () => {
  const MODE1 = "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c";
  const hash = "f956fff2225abdb2949af7e7b17abb0ada9818aa93a0e29dd7e01a0005cf8012";
  const html = receiptHtml({ tx: { hash, block: { height: 395627, timestamp: 0 }, contractActions: [{ __typename: "ContractCall", address: MODE1, entryPoint: "spend" }], transactionResult: { status: "SUCCESS" } }, entered: { kind: "hash", value: hash }, recorded: null, call: null });
  assert.match(html, /<article class="verdict verdict--[a-z]+ receipt" tabindex="-1"/);
  assert.match(src("../src/ui.js"), /result\.querySelector\("\.verdict, \.state, \.found, \.warn, p"\)/);
});

test("advanced switch: its state is reported on load and follows the switch (aria-checked, the state role=switch allows)", () => {
  const app = src("../src/app.js");
  assert.match(app, /advanced\.setAttribute\("aria-checked", String\(advanced\.checked\)\)/);
  assert.match(app, /advanced\.setAttribute\("aria-checked", String\(on\)\)/);
  // aria-pressed is not allowed on role=switch (axe aria-allowed-attr), so it is never set there.
  assert.doesNotMatch(src("../src/index.html"), /id="advanced"[^>]*aria-pressed/);
  assert.doesNotMatch(app, /advanced\.setAttribute\("aria-pressed"/);
});

test("lookup guard: the warning and aria-invalid clear together", () => {
  const ui = src("../src/ui.js");
  const upd = ui.slice(ui.indexOf("const update = ()"), ui.indexOf('input.addEventListener("input"'));
  assert.match(upd, /input\.setAttribute\("aria-invalid", "true"\)/);
  const tail = upd.slice(upd.indexOf('input.removeAttribute("aria-invalid")'));
  assert.match(tail, /if \(guard\) guard\.hidden = true;/);
  assert.doesNotMatch(ui, /if \(guard && v\) guard\.hidden = true;/);
  assert.match(ui, /input\.addEventListener\("keydown"/);
});

test("lookup intro paragraph is closed, so no stray tag text shows", () => {
  const page = src("../src/index.html");
  assert.match(page, /using public values\.<\/p>/);
  assert.doesNotMatch(page, /[^<]\/p>/);
});

test("toast: stays at least 6 s and has a close button named for assistive tech", () => {
  const ui = src("../src/ui.js");
  assert.match(ui, /toastTimer = setTimeout\(\(\) => \{ toast\.hidden = true; \}, 6000\)/);
  assert.doesNotMatch(ui, /\}, 4000\)/);
  assert.match(ui, /close\.setAttribute\("aria-label", "Close message"\)/);
});

test("phase 1 has no Connect wallet button or connect prompt", () => {
  const page = src("../src/index.html");
  assert.doesNotMatch(page, /data-view="connect"|>\s*Connect\s*</);
  assert.match(page, /Connecting Lace to this page is on the <a href="#\/roadmap"/);
});
