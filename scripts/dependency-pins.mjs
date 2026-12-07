import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const root = new URL("..", import.meta.url);
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const pins = JSON.parse(readFileSync(new URL("../supply/pins.json", import.meta.url), "utf8"));

export function diffPins(manifest, pinned) {
  const problems = [];
  const deps = manifest.dependencies ?? {};
  if (deps["@midnight-ntwrk/compact-runtime"] !== pinned.compactRuntime) problems.push("compact-runtime");
  if (deps.ws !== pinned.ws) problems.push("ws");
  if (manifest.overrides?.ws !== pinned.ws) problems.push("ws override");
  if (deps["@midnightntwrk/wallet-sdk"] !== pinned.walletSdk) problems.push("wallet-sdk");
  for (const [name, version] of Object.entries(deps)) {
    if (name.startsWith("@midnightntwrk/midnight-js-") && version !== pinned.midnightJs) problems.push(name);
  }
  if (manifest.engines?.node !== pinned.node) problems.push("node");
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = diffPins(pkg, pins);
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(`pins ok compact-runtime ${pins.compactRuntime} ws ${pins.ws}`);
}
void root;
