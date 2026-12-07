import { readFileSync } from "node:fs";

export function operationalStatus({ audit, pilot }) {
  const blockers = [];
  if (!audit || audit.signed !== true || audit.criticalOpen !== 0 || audit.highOpen !== 0) {
    blockers.push("no completed independent audit with zero open critical and high findings");
  }
  if (!pilot || pilot.signed !== true || pilot.reproducible !== true) {
    blockers.push("no signed, reproducible pilot acceptance");
  }
  return {
    production: blockers.some((line) => line.includes("audit")) ? "NOT READY" : "READY",
    institutionalPilot: blockers.some((line) => line.includes("pilot")) ? "NOT READY" : "READY",
    blockers,
  };
}

export function statusFromRepo() {
  const dir = new URL(".", import.meta.url);
  const audit = JSON.parse(readFileSync(new URL("./audit-closure.json", dir), "utf8"));
  const pilot = JSON.parse(readFileSync(new URL("./pilot-acceptance.json", dir), "utf8"));
  return operationalStatus({ audit, pilot });
}
