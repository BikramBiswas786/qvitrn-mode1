// What hybrid-5 can actually call. Read from the Compact source, not from a guess.
import { readFileSync } from "node:fs";

export const OPS = ["issue", "transfer", "nft-mint", "nft-move", "sft-mint", "sft-move", "data-set", "data-move"];

export function profileFromSource(text, file) {
  const circuits = [...text.matchAll(/^export circuit (\w+)/gm)].map((match) => match[1]);
  const ops = {};
  for (const op of OPS) {
    const insideSpend = text.includes(`pad(32, "${op}")`) && circuits.includes("spend");
    ops[op] = insideSpend
      ? "branch of export circuit spend, not its own circuit"
      : "not a circuit on this profile";
  }
  return { file, exportCircuits: circuits, ops };
}

export function profileFromFile(path) {
  return profileFromSource(readFileSync(path, "utf8"), path);
}
