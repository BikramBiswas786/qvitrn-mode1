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

// ---------- Item 5: glossary tips meet WCAG 1.4.13 ----------
test("glossary terms: app.js turns every .term into a <button type=button> and describes it with the note", () => {
  const app = src("../src/app.js");
  assert.match(app, /document\.createElement\("button"\)/);
  assert.match(app, /b\.type = "button"/);
  assert.match(app, /node\.replaceWith\(b\)/);
  assert.match(app, /el\.setAttribute\("aria-describedby", "tip"\)/);
  assert.match(app, /tipOwner\.removeAttribute\("aria-describedby"\)/);
  assert.match(src("../src/index.html"), /<div id="tip" role="tooltip"/);
});

test("glossary tips: hoverable (note touches the term, grace period), dismissible (Escape keeps focus), persistent", () => {
  const app = src("../src/app.js");
  // no gap between the term and the note
  assert.match(app, /tip\.style\.top = r\.bottom \+ window\.scrollY \+ "px"/);
  // moving onto the note keeps it open
  assert.match(app, /tip\.addEventListener\("mouseenter"/);
  assert.match(app, /function scheduleCloseTip/);
  // no timed auto-hide while the pointer or focus stays on the term
  assert.doesNotMatch(app, /mouseleave", \(\) => tip\.classList\.add\("hidden"\)/);
  // Escape closes and remembers the dismissal until hover or focus leaves
  assert.match(app, /e\.key !== "Escape"/);
  assert.match(app, /tipDismissed = owner/);
  const esc = app.slice(app.indexOf('e.key !== "Escape"'), app.indexOf("// ---------- indexer"));
  assert.doesNotMatch(esc, /\.blur\(|\.focus\(/);
  // the old title/aria-label duplication is gone (the note is the description)
  assert.doesNotMatch(app, /el\.setAttribute\("title"/);
  assert.match(src("../src/style.css"), /button\.term \{/);
});

// ---------- Item 6: scrollable regions are keyboard-focusable and labelled ----------
test("scrollable code, diagram and table regions get tabindex=0, role=region and an aria-label", () => {
  const ui = src("../src/ui.js");
  assert.match(ui, /"pre, \.mermaid, \.diagram, \.table-wrap, \.codeblock"/);
  assert.match(ui, /target\.setAttribute\("tabindex", "0"\)/);
  assert.match(ui, /target\.setAttribute\("role", "region"\)/);
  assert.match(ui, /target\.setAttribute\("aria-label", regionLabel\(target\)\)/);
  assert.match(ui, /new MutationObserver\(queueRegions\)/);
  assert.match(ui, /window\.addEventListener\("resize", queueRegions\)/);
});

// Browser check with Playwright + axe-core, when they are installed on this machine
// (QVITRN_PLAYWRIGHT, QVITRN_AXE, QVITRN_CHROME can point at them). Skipped otherwise.
const { existsSync } = await import("node:fs");
const pwPath = [process.env.QVITRN_PLAYWRIGHT, "/workspace/a11y-tools/node_modules/playwright-core/index.mjs", "/workspace/dev/qvitrn-full-audit/node_modules/playwright-core/index.mjs"].find((f) => f && existsSync(f));
const axePath = [process.env.QVITRN_AXE, "/workspace/a11y-tools/node_modules/axe-core/axe.min.js"].find((f) => f && existsSync(f));
const chromePath = [process.env.QVITRN_CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((f) => f && existsSync(f));
const distDir = new URL("../dist/", import.meta.url);
const browserReady = pwPath && axePath && chromePath && existsSync(new URL("index.html", distDir));

async function withSite(fn) {
  const { createServer } = await import("node:http");
  const { readFileSync, statSync } = await import("node:fs");
  const { join, extname, normalize } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = fileURLToPath(distDir);
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
  const server = createServer((req, res) => {
    let f = join(root, normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, "index.html");
    if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": types[extname(f)] || "application/octet-stream" });
    res.end(readFileSync(f));
  }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const { chromium } = await import(pwPath);
  const browser = await chromium.launch({ executablePath: chromePath, args: ["--no-sandbox"] });
  try { await fn(browser, "http://127.0.0.1:" + server.address().port + "/"); }
  finally { await browser.close(); server.close(); }
}

test("browser: glossary buttons, aria-describedby, hoverable note and Escape dismiss", { skip: !browserReady && "needs dist/, Playwright, axe-core and Chrome" }, async () => {
  await withSite(async (browser, url) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(url, { waitUntil: "networkidle" });
    const counts = await page.$$eval(".term", (ts) => [ts.length, ts.filter((t) => t.tagName === "BUTTON" && t.type === "button").length]);
    assert.ok(counts[0] >= 13, "expected the glossary terms");
    assert.equal(counts[1], counts[0], "every glossary term is a button");
    const open = () => page.$eval("#tip", (t) => !t.classList.contains("hidden"));
    const term = page.locator(".term").first();
    await term.hover();
    await page.waitForTimeout(150);
    assert.equal(await open(), true, "hover opens the note");
    assert.equal(await term.getAttribute("aria-describedby"), "tip");
    const tb = await page.locator("#tip").boundingBox();
    const eb = await term.boundingBox();
    assert.ok(tb.y <= eb.y + eb.height + 0.5, "no gap between the term and its note");
    await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2, { steps: 8 });
    await page.waitForTimeout(500);
    assert.equal(await open(), true, "the note stays open while the pointer is on it");
    await page.mouse.move(5, 700);
    await page.waitForTimeout(600);
    assert.equal(await open(), false, "the note closes when the pointer leaves both");
    await term.focus();
    await page.waitForTimeout(150);
    assert.equal(await open(), true, "focus opens the note");
    assert.equal(await term.getAttribute("aria-describedby"), "tip");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
    assert.equal(await open(), false, "Escape closes the note");
    assert.equal(await term.evaluate((e) => e === document.activeElement), true, "focus stays on the term");
    assert.equal(await term.getAttribute("aria-describedby"), null);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await page.waitForTimeout(150);
    assert.equal(await open(), true, "focusing again opens the note");
  });
});

for (const [w, h] of [[1280, 800], [360, 800]]) {
  test("browser: " + w + "x" + h + ", every view: scrollable regions focusable and labelled, 0 serious/critical axe violations", { skip: !browserReady && "needs dist/, Playwright, axe-core and Chrome" }, async () => {
    await withSite(async (browser, url) => {
      const page = await browser.newPage({ viewport: { width: w, height: h }, bypassCSP: true });
      await page.goto(url, { waitUntil: "networkidle" });
      await page.addScriptTag({ path: axePath });
      const views = await page.$$eval(".view", (vs) => vs.map((v) => v.id.slice(2)));
      for (const v of views) {
        await page.evaluate((v) => { location.hash = "#/" + v; }, v);
        await page.waitForTimeout(v === "guide" ? 3000 : 1200);
        const bad = await page.evaluate(() => {
          const out = [];
          for (const el of document.querySelectorAll("pre, .mermaid, .diagram, .table-wrap, .codeblock")) {
            if (!el.clientWidth) continue;
            const cs = getComputedStyle(el);
            const sc = (x) => x === "auto" || x === "scroll";
            const over = (sc(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) || (sc(cs.overflowY) && el.scrollHeight > el.clientHeight + 1);
            if (!over) continue;
            const focusInside = el.querySelector("a[href],button,input,select,textarea,[tabindex]:not([tabindex='-1'])");
            if (el.getAttribute("tabindex") !== "0" && !focusInside) out.push("not focusable: " + el.tagName + "." + el.className);
            if (!el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby")) out.push("no label: " + el.tagName + "." + el.className);
          }
          return out;
        });
        assert.deepEqual(bad, [], v + " at " + w);
        const viol = await page.evaluate(async () => (await axe.run(document, { resultTypes: ["violations"] })).violations.filter((x) => x.impact === "serious" || x.impact === "critical").map((x) => x.id + " " + x.nodes.map((n) => n.target.join(" ")).join("; ")));
        assert.deepEqual(viol, [], v + " at " + w);
      }
    });
  });
}
