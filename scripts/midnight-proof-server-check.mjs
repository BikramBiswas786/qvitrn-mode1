/**
 * Confirm proof server 9.0.2 is on loopback.
 * Used by GitHub Actions, where the image is a service container on 127.0.0.1:6300.
 * Refuses any other host. Does not deploy and does not send a witness.
 */
const url = process.env.PROOF_SERVER_URL || "http://127.0.0.1:6300";
const parsed = new URL(url);
const loopback = parsed.protocol === "http:" && (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");
if (!loopback) {
  console.error("REFUSED remote proof server. Deploy jobs use 127.0.0.1 only.");
  process.exit(1);
}

const timeoutMs = 90_000;
const retryMs = 3_000;
const deadline = Date.now() + timeoutMs;
const maxAttempts = Math.ceil(timeoutMs / retryMs);
let version = "";
let lastError = "no response";
let attempt = 0;
console.log(`checking proof server at ${url}/version (timeout ${timeoutMs / 1000}s, retry every ${retryMs / 1000}s)`);
while (Date.now() < deadline) {
  attempt += 1;
  const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  console.log(`waiting for proof server (attempt ${attempt}/${maxAttempts}, ${left}s left)…`);
  try {
    const sent = await fetch(new URL("/version", url), { signal: AbortSignal.timeout(4000) });
    version = (await sent.text()).trim();
    if (sent.ok && version.includes("9.0.2")) break;
    lastError = `HTTP ${sent.status} body ${version}`;
  } catch (cause) {
    lastError = cause instanceof Error ? cause.message : "fetch failed";
  }
  if (version.includes("9.0.2")) break;
  if (Date.now() + retryMs >= deadline) break;
  await new Promise((resolve) => setTimeout(resolve, retryMs));
}

if (!version.includes("9.0.2")) {
  console.error(`FAIL proof server. Expected 9.0.2 at ${url}/version. Last: ${lastError}`);
  process.exit(1);
}
console.log(`PASS proof server ${version} at ${url}`);
console.log("NOT RUN commit(digest). This job only proves the container is 9.0.2 on loopback. It does not deploy a cell and it does not accept user witnesses.");
