// Deploy gate. The constructor word must equal the network the deployer named.
// An already-deployed contract cannot be edited. This refuses the next deploy
// if the word and the target disagree.

const WORDS = {
  preview: "midnight-preview",
  preprod: "midnight-preprod",
};

export function assertNetworkWord(target, word) {
  if (!WORDS[target]) throw new Error(`REFUSED: unknown network ${target}`);
  if (word !== WORDS[target]) {
    throw new Error(`REFUSED: constructor word "${word}" is not ${WORDS[target]} for ${target}`);
  }
  return true;
}

if (process.argv[1] && import.meta.url.endsWith("network-gate.mjs")) {
  let mismatched = false;
  try {
    assertNetworkWord("preprod", "midnight-preview");
  } catch (error) {
    mismatched = /REFUSED/.test(error.message);
  }
  if (!mismatched) throw new Error("a preview word was accepted for preprod");
  assertNetworkWord("preprod", "midnight-preprod");
  assertNetworkWord("preview", "midnight-preview");
  console.log(JSON.stringify({ gate: "network word must match the target", preprod: "refuses preview" }));
}
