// Public ceremony. Three system users hold the signing keys.
// The clerk that assembles them cannot read those files.
// A host whose uid map has no room for other users exits 2. This sandbox is that host.
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

if (process.getuid() !== 0) {
  const elevated = spawnSync("sudo", ["-n", "env", `PATH=${process.env.PATH}`, "node", ...process.argv.slice(1)], { stdio: "inherit" });
  process.exit(elevated.status ?? 1);
}

function rangeOf(mapText) {
  const parts = mapText.trim().split(/\s+/).map(Number);
  return parts.length >= 3 ? parts[2] : 0;
}

const uidMap = readFileSync("/proc/self/uid_map", "utf8").trim();
const range = rangeOf(uidMap);
if (process.getuid() !== 0 || range < 1000) {
  console.log(JSON.stringify({
    publicReady: false,
    uidMap,
    reason: "This host cannot enter a second uid. Run this on a normal Linux root, including ubuntu-latest.",
  }));
  process.exit(2);
}

function ensure(name) {
  const probe = spawnSync("id", ["-u", name], { encoding: "utf8" });
  if (probe.status === 0) return Number(probe.stdout.trim());
  const home = `/var/lib/${name}`;
  const made = spawnSync("useradd", ["--system", "--create-home", "--home-dir", home, "--shell", "/usr/sbin/nologin", name], { encoding: "utf8" });
  if (made.status !== 0) throw new Error(`useradd ${name} failed: ${(made.stderr || "").slice(0, 200)}`);
  return Number(spawnSync("id", ["-u", name], { encoding: "utf8" }).stdout.trim());
}

const names = ["qvitrn-seat0", "qvitrn-seat1", "qvitrn-seat2"];
const clerk = "qvitrn-clerk";
names.forEach(ensure);
const clerkUid = ensure(clerk);
function expose(file) {
  const resolved = spawnSync("readlink", ["-f", file], { encoding: "utf8" }).stdout.trim() || file;
  const parts = resolved.split("/").filter(Boolean);
  let cur = "";
  for (const part of parts.slice(0, -1)) {
    cur += `/${part}`;
    spawnSync("chmod", ["a+x", cur]);
  }
  spawnSync("chmod", ["a+r", resolved]);
}
expose(process.execPath);
expose(join(process.cwd(), "scripts/committee/seat-worker.mjs"));
expose(join(process.cwd(), "scripts/committee/keys.mjs"));
let dir = process.cwd();
while (dir !== "/") {
  spawnSync("chmod", ["a+x", dir]);
  dir = dirname(dir);
}
spawnSync("chmod", ["-R", "a+rX", join(process.cwd(), "node_modules")]);
spawnSync("chmod", ["-R", "a+rX", join(process.cwd(), "scripts")]);
spawnSync("install", ["-d", "-o", clerk, "-g", clerk, "-m", "0700", "/var/lib/qvitrn-clerk/inbox"]);

const seats = names.map((name, seat) => {
  const ceremonyId = `seat${seat}-${randomBytes(8).toString("hex")}`;
  const keyFile = `/var/lib/${name}/.committee/seat.key`;
  const child = spawnSync("runuser", ["--preserve-environment", "-u", name, "--", "node", join(process.cwd(), "scripts/committee/seat-worker.mjs")], {
    encoding: "utf8",
    env: { ...process.env, HOME: `/var/lib/${name}`, SEAT: String(seat), CEREMONY_ID: ceremonyId, SEAT_KEY_FILE: keyFile },
  });
  if (child.status !== 0) throw new Error(`seat ${seat} failed: ${(child.stderr || child.stdout || "").slice(0, 300)}`);
  const record = JSON.parse(child.stdout.trim());
  const out = `/var/lib/qvitrn-clerk/inbox/seat${seat}.json`;
  writeFileSync(out, `${JSON.stringify(record)}\n`);
  spawnSync("chown", [`${clerk}:${clerk}`, out]);
  spawnSync("chmod", ["0400", out]);
  return record;
});

const clerkCode = `
import { readFileSync, accessSync, constants } from "node:fs";
import { assembleSeats } from "./scripts/committee/keys.mjs";
const seats = [0, 1, 2].map((i) => JSON.parse(readFileSync("/var/lib/qvitrn-clerk/inbox/seat" + i + ".json", "utf8")));
if (!assembleSeats(seats)) throw new Error("assemble failed");
let blocked = 0;
for (const name of ["qvitrn-seat0", "qvitrn-seat1", "qvitrn-seat2"]) {
  try { accessSync("/var/lib/" + name + "/.committee/seat.key", constants.R_OK); }
  catch (error) { if (error.code === "EACCES") blocked += 1; else throw error; }
}
if (blocked !== 3) throw new Error("the clerk could read a signing key");
console.log(JSON.stringify({ assembled: true, blocked }));
`;
const checked = spawnSync("runuser", ["--preserve-environment", "-u", clerk, "--", "node", "--input-type=module", "-e", clerkCode], {
  cwd: process.cwd(),
  encoding: "utf8",
  env: { ...process.env, HOME: "/var/lib/qvitrn-clerk" },
});
if (checked.status !== 0) throw new Error((checked.stderr || checked.stdout || "clerk failed").slice(0, 400));
const clerkResult = JSON.parse(checked.stdout);

const evidence = {
  at: new Date().toISOString(),
  publicReady: true,
  uidMap,
  clerkUid,
  clerkReadSigningKeys: false,
  seats: seats.map((seat) => ({
    seat: seat.seat,
    uid: seat.uid,
    ceremonyId: seat.ceremonyId,
    verifyingKeySha256: createHash("sha256").update(seat.verifyingKey.value).digest("hex"),
  })),
  note: "Three system users. The clerk assembled the public keys and could not read the signing keys. Not three humans. Not the historical hybrid-7 committee.",
  not: ["three humans", "historical hybrid-7 rewritten", "mainnet", "FIPS"],
};
writeFileSync("evidence/committee-public.json", `${JSON.stringify(evidence, null, 2)}\n`);
console.log(JSON.stringify({ publicReady: true, clerkBlocked: clerkResult.blocked, uids: evidence.seats.map((s) => s.uid) }));
