// Serve desk/ on loopback for local review.
// /vendor/noble-hashes/* comes from node_modules (no CDN).
// /proof-server/* is forwarded with GET only to the local proof server on 127.0.0.1:6300.
import { createServer, request } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT || 8080);
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://indexer.preview.midnight.network http://127.0.0.1:6300 http://localhost:6300; img-src 'self' data:; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json" };

function safe(base, rel) {
  const path = normalize(join(base, rel));
  return path.startsWith(base) ? path : null;
}

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/proof-server/")) {
    if (req.method !== "GET") return res.writeHead(405).end();
    const forward = request(
      { host: "127.0.0.1", port: 6300, path: url.pathname.slice("/proof-server".length), method: "GET", timeout: 2000 },
      (upstream) => {
        res.writeHead(upstream.statusCode ?? 502, { "content-type": upstream.headers["content-type"] ?? "text/plain" });
        upstream.pipe(res);
      },
    );
    forward.on("error", () => res.writeHead(502).end("proof server not answering"));
    forward.on("timeout", () => forward.destroy());
    return forward.end();
  }
  let path;
  if (url.pathname.startsWith("/vendor/noble-hashes/")) {
    path = safe(join(root, "node_modules/@noble/hashes"), url.pathname.slice("/vendor/noble-hashes/".length));
  } else {
    path = safe(join(root, "desk"), url.pathname === "/" ? "index.html" : url.pathname.slice(1));
  }
  if (!path) return res.writeHead(404).end();
  try {
    const body = await readFile(path);
    res.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream", "content-security-policy": CSP }).end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`desk on http://127.0.0.1:${port}/`));
