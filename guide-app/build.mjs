// Builds the static site into dist/: renders content/GUIDE.md to HTML, bundles src/app.js,
// copies the evidence file and the diagram renderer. No network access is needed.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { Marked } from "marked";
import { build } from "esbuild";

const here = (p) => new URL(p, import.meta.url);
const DIST = here("./dist/");
rmSync(DIST, { recursive: true, force: true });
mkdirSync(here("./dist/data/"), { recursive: true });
mkdirSync(here("./dist/vendor/"), { recursive: true });

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plain = (s) => s.replace(/<[^>]+>/g, "").replace(/\x60/g, "").replace(/\*\*?/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
// GitHub-style heading slugs, so the guide's own #links keep working.
export function slug(text) {
  return plain(text).trim().toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").replace(/ /g, "-");
}

function render(md, { ids = true } = {}) {
  const seen = new Map();
  const renderer = {
    heading({ tokens, depth, text }) {
      const inner = this.parser.parseInline(tokens);
      if (!ids) return "<h" + depth + ">" + inner + "</h" + depth + ">\n";
      let s = slug(text);
      const n = seen.get(s) ?? 0;
      seen.set(s, n + 1);
      if (n) s = s + "-" + n;
      // Earlier links to II.4 used its former heading text; keep that anchor working.
      const alias = s.startsWith("ii4-from-wallet-to-a-transfer-of-your-own") ? '<span id="ii4-wallet-to-first-transfer-about-30-to-90-minutes-mostly-waiting"></span>' : "";
      return "<h" + depth + ' id="' + s + '">' + alias + inner + "</h" + depth + ">\n";
    },
    code({ text, lang }) {
      if (lang === "mermaid") {
        return '<div class="diagram"><pre class="mermaid">' + esc(text) + "</pre></div>\n";
      }
      const cls = lang ? ' class="lang-' + esc(lang) + '"' : "";
      return '<div class="code"><button class="copy" type="button" aria-label="Copy code">Copy</button><pre><code' + cls + ">" + esc(text) + "</code></pre></div>\n";
    },
    link({ href, title, tokens }) {
      const inner = this.parser.parseInline(tokens);
      const t = title ? ' title="' + esc(title) + '"' : "";
      if (/^https?:/.test(href)) return '<a href="' + esc(href) + '"' + t + ' target="_blank" rel="noopener noreferrer">' + inner + "</a>";
      return '<a href="' + esc(href) + '"' + t + ">" + inner + "</a>";
    },
  };
  const m = new Marked({ gfm: true });
  m.use({ renderer });
  return m.parse(md).replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, "</table></div>");
}

const guideMd = readFileSync(here("./content/GUIDE.md"), "utf8");

// One section of the guide (a heading and everything under it until the next heading of the same or a higher level).
function section(startsWith) {
  const lines = guideMd.split("\n");
  const at = lines.findIndex((l) => /^#{2,4} /.test(l) && l.replace(/^#+ /, "").startsWith(startsWith));
  if (at < 0) throw new Error("guide section not found: " + startsWith);
  const level = lines[at].match(/^#+/)[0].length;
  let end = lines.length;
  let fence = false;
  for (let i = at + 1; i < lines.length; i++) {
    if (lines[i].startsWith("\x60\x60\x60")) fence = !fence;
    if (!fence && /^#{1,6} /.test(lines[i]) && lines[i].match(/^#+/)[0].length <= level) { end = i; break; }
  }
  return render(lines.slice(at, end).join("\n").replace(/\n---\s*$/, ""), { ids: false });
}

const parts = {
  GUIDE: render(guideMd),
  HOLD: section("I.3 ") + section("II.4 "),
  PORTING: section("III.4 "),
  RECOMPUTE: section("III.2 "),
  ROADMAP: section("Roadmap"),
  NODE_SCRIPT: esc(readFileSync(here("./examples/check.mjs"), "utf8")),
  PY_SCRIPT: esc(readFileSync(here("./examples/check.py"), "utf8")),
};

let html = readFileSync(here("./src/index.html"), "utf8");
for (const [k, v] of Object.entries(parts)) html = html.replace("{{" + k + "}}", () => v);
if (/\{\{[A-Z]+\}\}/.test(html)) throw new Error("unfilled placeholder in index.html");
writeFileSync(here("./dist/index.html"), html);

await build({ entryPoints: [here("./src/app.js").pathname], bundle: true, format: "esm", minify: true, target: "es2022", outfile: here("./dist/app.js").pathname, legalComments: "none" });
cpSync(here("./src/style.css"), here("./dist/style.css"));
cpSync(here("./src/_headers"), here("./dist/_headers"));
cpSync(here("../evidence/runs.json"), here("./dist/data/runs.json"));
for (const ev of ["preprod-suite.json", "preprod-hybrid7.json", "three-gaps-preview.json", "auth-pin-preview.json", "side-probe-token1.json"]) cpSync(here("../evidence/" + ev), here("./dist/data/" + ev));
cpSync(here("./content/evidence-index.json"), here("./dist/data/evidence-index.json"));
cpSync(here("./node_modules/mermaid/dist/mermaid.min.js"), here("./dist/vendor/mermaid.min.js"));
console.log("built dist/: index.html " + html.length + " bytes");
