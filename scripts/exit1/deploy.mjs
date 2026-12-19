// Preview deploy of exit-1, then a 2-of-3 handoff, minter register, and Keel digest bind.
// The fee seed comes from QVITRN_WALLET_SEED or ~/.qvitrn/wallet.json. It is not printed.
// The minter preimage and the deploy signing key are written mode 0600 outside the repo.
import { randomBytes } from "node:crypto";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import * as ledger from "@midnightntwrk/ledger-v9";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenDeployTx, submitCallTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { assertVerifyingKey } from "../committee/keys.mjs";
import { buildReplaceUpdate, committeeAuthority, safeError } from "../committee/handoff.mjs";
import { REPO_ROOT, loadFunderSeed } from "../tester/wallet-file.mjs";
import { previewConfigFromEnv } from "../tester/preview.mjs";
import { openWallet, contractProviders, indexerLookup, log, sleep, idOf } from "../tester/midnight.mjs";
import { authorityOf } from "../tester/authority.mjs";

const HOME = join(homedir(), ".qvitrn");
const ZK = join(REPO_ROOT, "managed", "exit1");
const PRIVATE = join(HOME, "exit1-private.json");
const PUBLIC = join(REPO_ROOT, "evidence", "exit1-preview.json");
const KEEL = "faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f";
const hidden = [];

function hide(value) {
  if (typeof value === "string" && value.length >= 16) hidden.push(value);
}

function redact(error) {
  return safeError(error, hidden);
}

function bytesOf(hex) {
  return Uint8Array.from(Buffer.from(String(hex).replace(/^0x/, ""), "hex"));
}

function loadCommittee() {
  const body = JSON.parse(readFileSync(join(REPO_ROOT, "evidence", "exit1-committee-public.json"), "utf8"));
  const members = body.members ?? [];
  if (members.length !== 3) throw new Error("REFUSED: exit-1 committee file is not three verifying keys");
  for (const member of members) {
    if (member.signingKey) throw new Error("REFUSED: committee file contains a signing key");
    assertVerifyingKey(member.verifyingKey);
  }
  return members;
}

async function sendMaintenance(handle, update) {
  const noProof = { check: async () => [], prove: async () => new Uint8Array(), lookupKey: async () => undefined };
  const unproven = ledger.Transaction.fromParts(
    "preview",
    undefined,
    undefined,
    ledger.Intent.new(new Date(Date.now() + 3600_000)).addMaintenanceUpdate(update),
  );
  const unbound = await unproven.prove(noProof, ledger.CostModel.initialCostModel());
  const adopted = handle.wallet.adoptTransaction(unbound.serialize(), "Unbound");
  const recipe = await handle.wallet.balanceUnboundTransaction(adopted, { ttl: new Date(Date.now() + 3600_000) });
  const signed = await handle.wallet.signRecipe(recipe, (data) => handle.keystore.signDataAsync(data));
  const finalized = await handle.wallet.finalizeRecipe(signed);
  return idOf(await handle.wallet.submitTransaction(handle.wallet.adoptTransaction(finalized.serialize(), "Finalized")));
}

const config = previewConfigFromEnv();
const loaded = loadFunderSeed();
hide(loaded.seed);
const members = loadCommittee();
const minterSecret = randomBytes(32);
const nextSecret = randomBytes(32);
hide(Buffer.from(minterSecret).toString("hex"));
hide(Buffer.from(nextSecret).toString("hex"));
mkdirSync(HOME, { recursive: true, mode: 0o700 });
writeFileSync(PRIVATE, JSON.stringify({
  network: "preview",
  minterSecret: Buffer.from(minterSecret).toString("hex"),
  nextSecret: Buffer.from(nextSecret).toString("hex"),
}), { mode: 0o600 });
chmodSync(PRIVATE, 0o600);

const exit1 = await import(join(ZK, "contract", "index.js"));
const minterAccount = exit1.pureCircuits.accountOf(minterSecret);
const compiled = CompiledContract.make("QvitrnExit1", exit1.Contract).pipe(
  CompiledContract.withWitnesses({
    pqSecret: (context) => [context.privateState, minterSecret],
    nextSecret: (context) => [context.privateState, nextSecret],
  }),
  CompiledContract.withCompiledFileAssets(ZK),
);

log("opening preview fee wallet");
const fee = await openWallet(loaded.seed, config, "fee wallet");
const providers = contractProviders(fee, config, ZK, "qvitrn-exit1");
log("creating exit-1 deploy");
const made = await createUnprovenDeployTx(providers, {
  compiledContract: compiled,
  privateStateId: "exit1",
  initialPrivateState: {},
  args: [minterAccount],
});
const address = made.public.contractAddress;
hide(made.private.signingKey?.value);
const existing = JSON.parse(readFileSync(PRIVATE, "utf8"));
existing.address = address;
existing.deployKey = made.private.signingKey;
writeFileSync(PRIVATE, JSON.stringify(existing), { mode: 0o600 });
chmodSync(PRIVATE, 0o600);

log(`submitting exit-1 ${address.slice(0, 8)}…`);
const sent = await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx });
const deployTx = idOf(sent);
let seen = null;
for (let attempt = 1; attempt <= 24 && !seen; attempt += 1) {
  seen = await authorityOf(config.indexer, address).catch(() => null);
  if (!seen) await sleep(10_000);
}
if (!seen) throw new Error(`submitted ${deployTx} but the indexer has not shown the contract`);
if (made.private.signingKey) await providers.privateStateProvider.setSigningKey(address, made.private.signingKey);
const states = providers.privateStateProvider.forContract(address);
if (!(await states.get("exit1"))) await states.set("exit1", {});

let handoffTx = null;
if (seen.committee.length === 1) {
  log("handing off to 2-of-3");
  const nextAuthority = committeeAuthority(members, 2, BigInt(seen.counter) + 1n);
  let last = "none";
  for (const counter of [BigInt(seen.counter), BigInt(seen.counter) + 1n]) {
    try {
      handoffTx = await sendMaintenance(fee, buildReplaceUpdate({
        address,
        againstCounter: counter,
        nextAuthority,
        signers: [{ index: 0, signingKey: made.private.signingKey }],
      }));
      break;
    } catch (error) {
      last = redact(error);
      log(`handoff ${counter} ${last.slice(0, 180)}`);
    }
  }
  if (!handoffTx) throw new Error(`handoff refused: ${last.slice(0, 300)}`);
  for (let attempt = 1; attempt <= 18; attempt += 1) {
    await sleep(10_000);
    seen = await authorityOf(config.indexer, address);
    if (seen?.committee?.length === 3 && Number(seen.threshold) === 2) break;
  }
  if (seen?.committee?.length !== 3 || Number(seen.threshold) !== 2) {
    throw new Error("2-of-3 committee was not read back");
  }
}

const here = bytesOf(address);
const key = exit1.pureCircuits.keyOf(here, minterAccount, minterSecret);
log("registering minter");
const registerTx = idOf(await submitCallTx(providers, {
  compiledContract: compiled,
  contractAddress: address,
  privateStateId: "exit1",
  circuitId: "register",
  args: [minterAccount, key],
}));
const digest = bytesOf(KEEL);
log("binding keel digest");
const bindTx = idOf(await submitCallTx(providers, {
  compiledContract: compiled,
  contractAddress: address,
  privateStateId: "exit1",
  circuitId: "bindKeel",
  args: [digest],
}));
const deployFound = await indexerLookup(deployTx, config.indexer).catch(() => null);
const evidence = {
  profile: "exit-1",
  network: "preview",
  contract: address,
  deployTx,
  handoffTx,
  registerTx,
  bindTx,
  keelDigest: KEEL,
  committee: { length: seen.committee.length, threshold: Number(seen.threshold) },
  block: deployFound?.block?.height ?? null,
  claims: "hash lock plus a public Keel digest. Not ML-DSA. Not a bridge. Not mainnet.",
};
writeFileSync(PUBLIC, JSON.stringify(evidence, null, 2) + "\n");
log(`exit-1 deployed ${address.slice(0, 8)}… committee ${seen.committee.length}`);
await fee.wallet.stop().catch(() => {});
