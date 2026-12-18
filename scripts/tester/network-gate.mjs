import { pathToFileURL } from "node:url";

// Deploy gate. The constructor word must equal the word the profile circuits check.
// Token, NFT, SFT, fungible, nft-auth, and governance pass pad("preprod") on Preprod.
// "midnight-preprod" is not compared by those circuits. An already-deployed contract
// cannot be edited. Hybrid-7 still hardcodes pad("midnight-preview") as a profile
// noun; this gate does not rewrite that literal.

const WORDS = {
  preview: "midnight-preview",
  preprod: "preprod",
};

export function assertNetworkWord(target, word) {
  if (!WORDS[target]) throw new Error(`REFUSED: unknown network ${target}`);
  if (word !== WORDS[target]) {
    throw new Error(`REFUSED: constructor word "${word}" is not ${WORDS[target]} for ${target}`);
  }
  return true;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let refusedPreview = false;
  let refusedLong = false;
  try {
    assertNetworkWord("preprod", "midnight-preview");
  } catch (error) {
    refusedPreview = /REFUSED/.test(error.message);
  }
  try {
    assertNetworkWord("preprod", "midnight-preprod");
  } catch (error) {
    refusedLong = /REFUSED/.test(error.message);
  }
  if (!refusedPreview || !refusedLong) throw new Error("a non-circuit word was accepted for preprod");
  assertNetworkWord("preprod", "preprod");
  assertNetworkWord("preview", "midnight-preview");
  console.log(JSON.stringify({ gate: "constructor word must match the circuit", preprod: "preprod", refuses: ["midnight-preview", "midnight-preprod"] }));
}
