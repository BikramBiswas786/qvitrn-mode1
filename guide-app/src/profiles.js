// Profile facts, taken from the guide (Part II, step II.5, and Part III, section III.4)
// and from the contract sources in ../contracts. ed25519: "yes" = the circuit calls ed25519Verify;
// "word" = ed25519Verify on register (and authorizeMigration on token-1); spend paths use the rotating hash lock and compare the verifier word ed25519;
// "none" = rotating hash lock with no signature check in the circuit.
const sk = (file, out) => "compact compile --skip-zk contracts/" + file + " managed/" + out;

export const PROFILES = [
  { id: "mode1", name: "Mode 1", tag: "qvitrn-hybrid-3", file: "qvitrn-hybrid-3.compact", circuits: "register, spend", hash: "Keccak-256", ed25519: "yes",
    compile: "npm run compile:mode1", preview: "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c", status: "reference, live on Preview",
    use: "The reference envelope: fungible, NFT, SFT and data moves under named accounts." },
  { id: "mode2", name: "Mode 2", tag: "qvitrn-rev-3", file: "qvitrn-rev-3.compact", circuits: "register, spend", hash: "SHA-256", ed25519: "yes",
    compile: "npm run compile:mode2", preview: "7e676d25a54e02e9a2861e6ac010c50296412ee557c4ddf1142714527e6133d2", status: "live on Preview",
    use: "The same families under a separate authorization domain (qvitrn-rev-key3), hashed with Compact persistentHash, which is SHA-256." },
  { id: "grade2", name: "Grade 2", tag: "qvitrn-grade2", file: "qvitrn-grade2.compact", circuits: "register, allow, mint, spend", hash: "Keccak-256", ed25519: "yes",
    compile: "npm run compile:grade2", preview: "8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a", status: "live on Preview, locked",
    use: "A capped-supply asset whose mint needs two officer openings and two Ed25519 signatures, with permanently locked rules." },
  { id: "hybrid4", name: "hybrid-4", tag: "qvitrn-hybrid-4", file: "qvitrn-hybrid-4.compact", circuits: "register, spend", hash: "Keccak-256", ed25519: "yes",
    compile: "npm run compile:hybrid4", status: "compiles; deploy refused by design (npm run hybrid4:deploy-gate exits 2)",
    use: "Kept as a compile-only profile; its deploy gate demonstrates a refusal." },
  { id: "hybrid4s", name: "hybrid-4s", tag: "qvitrn-hybrid-4s", file: "qvitrn-hybrid-4s.compact", circuits: "register, spend", hash: "Keccak-256", ed25519: "yes",
    compile: "npm run compile:hybrid4s", preview: "ca9d320d58383b9d78caf4eb16b212620749a229e93d65a568739a82fc7d5b39", preview2: "36b1f29bad7d3b02cc753bfea3104269dfbc0f636bbd3d51a6890dcd6704b78a", status: "live on Preview",
    use: "Accounts derived from the initial secret, with no stored names and the scheme word ed25519 on the account." },
  { id: "hybrid5", name: "hybrid-5", tag: "qvitrn-hybrid-5", file: "qvitrn-hybrid-5.compact", circuits: "register, spend", hash: "Keccak-256", ed25519: "yes",
    compile: "npm run compile:hybrid5", preview: "8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e", status: "live on Preview (legacy)",
    use: "The account-from-secret line with seed-only recovery measurements." },
  { id: "hybrid6", name: "hybrid-6", tag: "qvitrn-hybrid-6", file: "qvitrn-hybrid-6.compact", circuits: "register, spend", hash: "Keccak-256", ed25519: "yes",
    compile: "npm run compile:hybrid6", preview: "58cd0ce8382a5deec409cd81c26ca4162ac7567d0b2fb4dc87ae9e0011c342df", status: "live on Preview, locked; active",
    use: "The active account-from-secret profile, deployed and locked." },
  { id: "hybrid7", name: "hybrid-7", tag: "qvitrn-hybrid-7", file: "qvitrn-hybrid-7.compact", circuits: "see contract source", hash: "Keccak-256", ed25519: "yes",
    compile: "npm run compile:hybrid7", preview: "0e08840588ea01fd61bbefbdcf12ecbf36d99f2a793808f588cde05f93af2659", preprod: "4118b4ae33b7092e817143d19490154e5f6f893f31ba1b0fc2c0dcdc0a446d4d", status: "live on Preview and Preprod (run 49395278106)",
    use: "A newer account-from-secret profile that verifies Ed25519 in the circuit." },
  { id: "hybrid7b", name: "hybrid-7b", tag: "qvitrn-hybrid-7b", file: "qvitrn-hybrid-7b.compact", circuits: "see contract source", hash: "Keccak-256", ed25519: "yes",
    compile: sk("qvitrn-hybrid-7b.compact", "hybrid7b"), status: "compiles",
    use: "A variant of hybrid-7 that verifies Ed25519 in the circuit." },
  { id: "nftauth1", name: "nft-auth-1", tag: "qvitrn-nft-auth-1", file: "qvitrn-nft-auth-1.compact", circuits: "register, grant, attach, detach", hash: "Keccak-256", ed25519: "yes",
    compile: "npm run compile:nftauth1", preprod: "74c7bd3ea7523a9d61e1eed607e770da74cca98c5944f8986ed85b9009d32ebe", status: "live on Preprod (run 49734027026); vectors",
    use: "Transfer authorization attached to NFTs." },
  { id: "token1", name: "token-1", tag: "qvitrn-token-1", file: "qvitrn-token-1.compact", circuits: "register, issue, transfer, burn, authorizeMigration", hash: "Keccak-256", ed25519: "word",
    compile: "npm run compile:token1", preview: "af84a5e83ee804e6d8c78bb1aa0f7ed7c8a7ac395c39ec014ba6ad620c6533ef", preprod: "b1a55cdbff20953288bc3cb927b28a61e2c4d734233f019cffc98496301028df", status: "live on Preview and Preprod (run 49734027026)",
    use: "A versioned fungible token: profile id and version bound at deploy, downgrades refused, migration with its own authorization." },
  { id: "nft1", name: "nft-1", tag: "qvitrn-nft-1", file: "qvitrn-nft-1.compact", circuits: "register, createCollection, mint, freeze, transfer", hash: "Keccak-256", ed25519: "word",
    compile: "npm run compile:nft1", preview: "915fdc5da9c2d5f7497e352507e90b699554a5526553d576e37c2cb3209145b0", preprod: "eafe1b44287827b94a68909fa4f19879bc037cc2e6611759b25d0f8ad95659b4", status: "live on Preview and Preprod (run 49734027026)",
    use: "NFT collections with per-token keys and receipts." },
  { id: "sftet1", name: "sft-et-1", tag: "qvitrn-sft-et-1", file: "qvitrn-sft-et-1.compact", circuits: "register, mintLot, transferLot, closeLot, registerType, putRecord, retireRecord, moveRecord", hash: "Keccak-256", ed25519: "word",
    compile: "npm run compile:sftet1", preview: "33d10e687610a82af42fa7d8e8ac1d2ea97f661f82698fb51379201a49e867fb", preprod: "2956a31a0df764f1ce9c64a85f19f1df30143028553de4cadac7b79dc4e6b3af", status: "live on Preview and Preprod (run 49734027026)",
    use: "Semi-fungible lots plus Expressed Terms records with lifecycle unregistered → active → retired." },
  { id: "fungible1", name: "fungible-1", tag: "qvitrn-fungible-1", file: "qvitrn-fungible-1.compact", circuits: "register, issue, transfer, burn", hash: "Keccak-256", ed25519: "none",
    compile: "npm run compile:fungible1", preprod: "acd5bc201aba161215af26cc0b3e864c7c811fe06f1715d5c765dc918ea3f6bd", status: "live on Preprod (run 49734027026); vectors",
    use: "A minimal fungible model." },
  { id: "governance1", name: "governance-1", tag: "qvitrn-governance-1", file: "qvitrn-governance-1.compact", circuits: "enroll, upgrade, lock", hash: "Keccak-256", ed25519: "none",
    compile: "npm run compile:governance1", preprod: "2b463b81c7a16eb4bcc14a874fb5b26c6e50c73755c2809e3218a979dc7775a2", status: "live on Preprod (run 49734027026); vectors",
    use: "Two-officer profile upgrades and a committee lock." },
  { id: "approval7", name: "approval-7", tag: "qvitrn-approval-7", file: "qvitrn-approval-7.compact", circuits: "see contract source", hash: "Keccak-256", ed25519: "none",
    compile: "npm run compile:approval7", status: "compiles; an approval registry kept separate from the token standard",
    use: "An approval registry, kept separate from the token standard." },
];

export const ED_LABEL = {
  yes: "Yes: the circuit verifies Ed25519 over the intent",
  word: "Ed25519 on register (and authorizeMigration on token-1); spend paths use hash lock and check the ed25519 word",
  none: "Hash lock (rotating preimage)",
};

export function portingNote(p) {
  const hashLine = p.hash === "SHA-256"
    ? "Recompute keyOf, wordOf and the intent with sha256 (native on EVM) over the same 32-byte words, with domain qvitrn-rev-key3 and tag qvitrn-rev-3."
    : "Recompute keyOf and the intent with keccak256 (native on EVM) over the same 32-byte words: bytes32(\"…\") equals pad().";
  const sigLine = p.ed25519 === "yes"
    ? "Verify Ed25519 over the intent digest in the contract, or bind the account's native transaction signature to the same digest."
    : p.ed25519 === "word"
      ? "Verify Ed25519 on register (and authorizeMigration on token-1); spend paths enforce the rotating preimage and compare the ed25519 verifier word."
      : "Enforce the rotating preimage on every spend; register/upgrade paths verify Ed25519 where the contract requires it.";
  return [hashLine, sigLine,
    "A reveal-style port exposes the preimage while the transaction is pending: bind the new commitment and the intent in the same call, or use commit-reveal."];
}

// Names for contracts that appear in the evidence file.
export const CONTRACT_NAMES = Object.fromEntries([
  ...PROFILES.filter((p) => p.preview).map((p) => [p.preview, p.name]),
  ...PROFILES.filter((p) => p.preview2).map((p) => [p.preview2, p.name + " (second)"]),
]);
