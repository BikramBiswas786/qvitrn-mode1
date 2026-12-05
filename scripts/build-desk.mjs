// Build a static copy of the desk for hosting: desk/ plus @noble/hashes under vendor/.
// Output: desk-site/ (git-ignored, rebuildable). Nothing secret is read or copied.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, copyFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "desk-site");
rmSync(out, { recursive: true, force: true });
cpSync(join(root, "desk"), out, { recursive: true });
const vendor = join(out, "vendor", "noble-hashes");
mkdirSync(vendor, { recursive: true });
const noble = join(root, "node_modules", "@noble", "hashes");
for (const name of readdirSync(noble)) {
  if (name.endsWith(".js") || name === "LICENSE") copyFileSync(join(noble, name), join(vendor, name));
}
// Netlify reads _headers from the published folder; keep it in step with netlify.toml.
const toml = readFileSync(join(root, "netlify.toml"), "utf8");
const csp = toml.match(/Content-Security-Policy = "([^"]+)"/)[1];
writeFileSync(join(out, "_headers"), `/*\n  Content-Security-Policy: ${csp}\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n`);
console.log(`built ${out}`);
