// Build the fixed qvitrn-standard desk: desk-standard/site/ plus @noble/hashes under vendor/.
// Output: desk-standard/dist/ (git-ignored, rebuildable). Nothing secret is read or copied.
import { cpSync, mkdirSync, readdirSync, rmSync, copyFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "desk-standard", "dist");
rmSync(out, { recursive: true, force: true });
cpSync(join(root, "desk-standard", "site"), out, { recursive: true });
const vendor = join(out, "vendor", "noble-hashes");
mkdirSync(vendor, { recursive: true });
const noble = join(root, "node_modules", "@noble", "hashes");
for (const name of readdirSync(noble)) {
  if (name.endsWith(".js") || name === "LICENSE") copyFileSync(join(noble, name), join(vendor, name));
}
// No inline script, no third-party script origin. The only network targets are the
// Preview indexer and a proof server on this machine (status check only).
export const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  "connect-src 'self' https://indexer.preview.midnight.network http://127.0.0.1:6300; " +
  "img-src 'self' data:; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
writeFileSync(
  join(out, "_headers"),
  `/*\n  Content-Security-Policy: ${CSP}\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n`,
);
console.log(`built ${out}`);
