import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readWallets, detectWallets, checkProofServer, majorOf, safeIcon, PROOF_URL } from "../src/wallet.js";

const ICON = "data:image/png;base64,iVBORw0KGgo=";
const lace = (apiVersion) => ({ rdns: "io.example.wallet", name: "Example wallet", icon: ICON, apiVersion, connect: () => { throw new Error("connect must not be called"); }, secretThing: "never read" });

test("no wallet: window.midnight missing or empty", () => {
  assert.deepEqual(detectWallets({}), { state: "none", wallets: [] });
  assert.deepEqual(detectWallets({ midnight: {} }), { state: "none", wallets: [] });
  assert.deepEqual(detectWallets(undefined), { state: "none", wallets: [] });
  assert.equal(detectWallets({ midnight: { a: null, b: 7 } }).state, "none");
});

test("wallet with connector v3 is found but not supported", () => {
  const r = detectWallets({ midnight: { "uuid-1": lace("3.1.5") } });
  assert.equal(r.state, "unsupported");
  assert.equal(r.wallets[0].apiVersion, "3.1.5");
  assert.equal(r.wallets[0].supported, false);
});

test("wallet with connector v4 is ready; only four fields are read", () => {
  const r = detectWallets({ midnight: { "uuid-1": lace("4.1.0") } });
  assert.equal(r.state, "ready");
  assert.deepEqual(Object.keys(r.wallet).sort(), ["apiVersion", "icon", "name", "rdns", "supported"]);
  assert.equal(r.wallet.name, "Example wallet");
  assert.equal(r.wallet.icon, ICON);
  assert.equal(r.wallet.supported, true);
});

test("a supported wallet wins when several are injected; hostile values are neutralised", () => {
  const r = detectWallets({ midnight: { a: lace("3.0.0"), b: { name: 5, apiVersion: "4.0.0", icon: "javascript:alert(1)", rdns: "x" }, c: lace("4.1.0") } });
  assert.equal(r.state, "ready");
  assert.equal(r.wallets.length, 3);
  assert.equal(r.wallets[1].name, "");
  assert.equal(r.wallets[1].icon, "");
  assert.equal(safeIcon("https://example.com/i.png"), "");
  assert.equal(majorOf("4.1.0"), 4);
  assert.equal(majorOf("v4"), null);
});

const ok = (body) => async () => ({ ok: true, status: 200, text: async () => body });

test("proof server running (expected version)", async () => {
  const seen = [];
  const r = await checkProofServer(async (u, o) => { seen.push([u, o.method]); return ok("9.0.2")(); });
  assert.deepEqual(r, { state: "running", version: "9.0.2", expected: true });
  assert.deepEqual(seen, [[PROOF_URL, "GET"]]);
  assert.equal(PROOF_URL, "http://127.0.0.1:6300/version");
});

test("proof server running with another version is flagged, not rejected", async () => {
  assert.deepEqual(await checkProofServer(ok("9.1.0")), { state: "running", version: "9.1.0", expected: false });
});

test("proof server refused or blocked by the browser: not found", async () => {
  const r = await checkProofServer(async () => { throw new TypeError("Failed to fetch"); });
  assert.deepEqual(r, { state: "not-found", reason: "unreachable" });
});

test("proof server answers with an error status: not found", async () => {
  const r = await checkProofServer(async () => ({ ok: false, status: 404, text: async () => "" }));
  assert.deepEqual(r, { state: "not-found", reason: "bad-response", status: 404 });
});

test("proof server that never answers times out", async () => {
  const t0 = Date.now();
  const r = await checkProofServer(() => new Promise(() => {}), { timeoutMs: 60 });
  assert.deepEqual(r, { state: "not-found", reason: "timeout" });
  assert.ok(Date.now() - t0 < 1000);
});

test("the connect screen adds no form field and never calls connect or asks a wallet for data", () => {
  for (const f of ["../src/wallet.js", "../src/wallet-ui.js"]) {
    const src = readFileSync(new URL(f, import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
    assert.ok(!/\.connect\s*\(/.test(src), f + " calls connect()");
    assert.ok(!/createElement\(["'](input|textarea|select)/.test(src), f + " creates a field");
    assert.ok(!/el\(["'](input|textarea|select)/.test(src), f + " creates a field");
    assert.ok(!/getShielded|getUnshielded|getDust|signData|submitTransaction|balance(Un)?[sS]ealed/.test(src), f + " asks a wallet for data");
  }
  const ui = readFileSync(new URL("../src/wallet-ui.js", import.meta.url), "utf8");
  // until connecting works there is no Connect button, no disabled control and no nav tab
  assert.ok(!ui.includes('"aria-disabled"'));
  assert.ok(!/text: "Connect"/.test(ui));
  assert.ok(!ui.includes('dataset.view = "connect"'));
  assert.ok(ui.includes("Connecting Lace to this page comes in a later step"));
  assert.ok(ui.includes("docker run -d --name proof-server -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:"));
  assert.ok(!/ML-DSA/i.test(ui));
  assert.ok(ui.includes("This app never asks for your recovery phrase or keys. Your wallet keeps them."));
  assert.ok(ui.includes("Install Lace to use a wallet with Midnight Preview.") && !ui.includes("Lace not found in this browser.") && ui.includes("I've installed it") && ui.includes("https://www.lace.io/"));
  assert.ok(ui.includes("Update ") && ui.includes("then press Check again."));
  assert.ok(ui.includes("Proof server: not found yet") && ui.includes("Press Check again once it's running."));
  assert.ok(!/seed phrase|isn't supported here yet|style\.opacity|style\.cursor|That is normal until|connects to nothing yet|Chrome/.test(ui));
});
