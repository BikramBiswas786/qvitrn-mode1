// Headless check of the qvitrn-standard desk: keyOf PASS, refusals computed, no
// browser storage writes, legacy `qvitrn:next` cleared, Send never claims a rotation.
//
//   node scripts/build-desk-standard.mjs
//   PLAYWRIGHT_DIR=/path/with/node_modules CHROME=/usr/bin/google-chrome node scripts/check-desk-standard.mjs [dir|url]
//
// Default target: desk-standard/dist served on 127.0.0.1 with the same CSP as _headers.
// Pass desk-standard/original to see the old page fail, or an https URL to check a deploy.
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(process.env.PLAYWRIGHT_DIR || root, "noop.js"));
const { chromium } = require("playwright");

const target = process.argv[2] || join(root, "desk-standard", "dist");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".ico": "image/x-icon" };

function csp(dir) {
  const file = join(dir, "_headers");
  if (!existsSync(file)) return null;
  return readFileSync(file, "utf8").match(/Content-Security-Policy: (.+)/)?.[1] ?? null;
}

async function serve(dir) {
  const policy = csp(dir);
  const server = createServer((req, res) => {
    let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (path.endsWith("/")) path += "index.html";
    const file = resolve(dir, "." + path);
    if (!file.startsWith(resolve(dir)) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    const headers = { "content-type": TYPES[extname(file)] || "application/octet-stream" };
    if (policy) headers["content-security-policy"] = policy;
    res.writeHead(200, headers).end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return { server, url: `http://127.0.0.1:${server.address().port}/` };
}

const local = !/^https?:/.test(target);
const { server, url } = local ? await serve(target) : { server: null, url: target };
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: true });
const context = await browser.newContext();
// Record every storage write and IndexedDB open, before any page script runs.
await context.addInitScript(() => {
  window.__writes = [];
  const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    window.__writes.push({ store: this === window.localStorage ? "local" : "session", key });
    return set.call(this, key, value);
  };
  if (window.indexedDB) {
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (name, ...rest) {
      window.__writes.push({ store: "indexedDB", key: String(name) });
      return open.call(this, name, ...rest);
    };
  }
});
const page = await context.newPage();
const consoleErrors = [];
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
page.on("pageerror", (e) => consoleErrors.push(String(e)));

// Seed a legacy secret the way the old page did, then load fresh.
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.evaluate(() => {
  Storage.prototype.setItem.call(localStorage, "qvitrn:next", "legacy-test-value");
  Storage.prototype.setItem.call(sessionStorage, "qvitrn:next", "legacy-test-value");
});
await page.reload({ waitUntil: "load" });
await page.waitForFunction(() => !/Computing/.test(document.getElementById("check")?.textContent || ""), null, { timeout: 15000 });
await page.waitForTimeout(1500);

const check = await page.locator("#check").textContent();
const writes = await page.evaluate(() => window.__writes);
const leftover = await page.evaluate(() => [
  ...Object.keys(localStorage).map((k) => "local:" + k),
  ...Object.keys(sessionStorage).map((k) => "session:" + k),
]);
const idbNames = await page.evaluate(async () => (indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : []));
const sendDisabled = await page.locator("#send").isDisabled();
await page.evaluate(() => document.getElementById("send").dispatchEvent(new MouseEvent("click", { bubbles: true })));
await page.waitForTimeout(800);
const statusAfter = await page.locator("#status").textContent();
const legacyNote = await page.locator("#legacy").textContent().catch(() => null);
const hud = await page.evaluate(() => [...document.scripts].some((s) => /netlify\/scripts\/hud|esm\.sh/.test(s.src)));

const results = {
  target: local ? target : url,
  keyofPass: /keyOf: PASS/.test(check),
  refusalsComputed: /empty next: refused/.test(check) && /reused: refused/.test(check) && /cross-contract: refused/.test(check) && !/ALLOWED/.test(check),
  storageWritesDuringLoad: writes.length,
  writes,
  qvitrnKeysLeft: leftover.filter((k) => k.includes("qvitrn:")),
  indexedDB: idbNames,
  sendDisabled,
  sendClaimsRotation: /rotated/i.test(statusAfter || ""),
  thirdPartyScript: hud,
  legacyNote,
  consoleErrors,
};
results.pass =
  results.keyofPass && results.refusalsComputed && results.storageWritesDuringLoad === 0 &&
  results.qvitrnKeysLeft.length === 0 && results.indexedDB.length === 0 && results.sendDisabled &&
  !results.sendClaimsRotation && !results.thirdPartyScript && consoleErrors.length === 0;
await page.screenshot({ path: join(process.env.SHOT_DIR || "/tmp", "desk-standard-check.png"), fullPage: true }).catch(() => {});
await page.locator('nav button[data-view="audit"]').click();
await page.screenshot({ path: join(process.env.SHOT_DIR || "/tmp", "desk-standard-check-audit.png"), fullPage: true }).catch(() => {});
console.log(JSON.stringify(results, null, 2));
await browser.close();
server?.close();
process.exit(results.pass ? 0 : 1);
