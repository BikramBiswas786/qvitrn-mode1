import "../tester/use-ws.mjs";
// Deploy qvitrn-zk-bridge on Preview and call attest.
// attest checks journal == keccak256(midnightBound || cardanoBlockHash) and stores the three words.
// It does not verify a STARK, a Praos VRF, or a KES signature. It does not spend Keel.
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import * as sdk from "@midnightntwrk/wallet-sdk";
import * as rx from "rxjs";
import * as ledger from "@midnightntwrk/ledger-v9";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenDeployTx, submitCallTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { assertVerifyingKey } from "../committee/keys.mjs";
import { buildReplaceUpdate, committeeAuthority, safeError } from "../committee/handoff.mjs";
import { REPO_ROOT, loadFunderSeed } from "../tester/wallet-file.mjs";
import { previewConfigFromEnv } from "../tester/preview.mjs";
import { contractProviders, log, sleep, idOf } from "../tester/midnight.mjs";
import { fastDustClass } from "../tester/fast-dust.mjs";
import { authorityOf } from "../tester/authority.mjs";

const HOME = join(homedir(), ".qvitrn");
const ZK = join(REPO_ROOT, "managed", "zk-bridge");
const PRIVATE = join(HOME, "zk-bridge-private.json");
const PUBLIC = join(REPO_ROOT, "evidence", "zk-bridge-preview.json");
const BOUND = "08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4";
const BLOCK = "56414fd37866632c0256d92585fc0cb80cc0c405d164da43e05bbe97d4a14d4c";
const JOURNAL = "f503313edda9a1a55261a4e9df78b859fc2be4c3643ed6a78b731d0c6bd4000e";
const hidden = [];

function hide(value) {
  if (typeof value === "string" && value.length >= 16) hidden.push(value);
}
function redact(error) {
  return safeError(error, hidden);
}
function bytesOf(hex) {
  return Uint8Array.from(Buffer.from(hex, "hex"));
}
function keyHex(value) {
  if (typeof value === "string") return /^[0-9a-fA-F]+$/.test(value) ? value.toLowerCase() : value;
  if (value && typeof value.toHexString === "function") return value.toHexString();
  const data = value?.data ?? value;
  if (typeof data === "string" && /^[0-9a-fA-F]+$/.test(data)) return data.toLowerCase();
  if (data instanceof Uint8Array) return Buffer.from(data).toString("hex");
  throw new Error(`unreadable wallet key (${value?.constructor?.name ?? typeof value})`);
}
function loadCommittee() {
  const body = JSON.parse(readFileSync(join(REPO_ROOT, "evidence", "exit1-committee-public.json"), "utf8"));
  const members = body.members ?? [];
  if (members.length !== 3) throw new Error("REFUSED: committee file is not three verifying keys");
  for (const member of members) {
    if (member.signingKey) throw new Error("REFUSED: committee file contains a signing key");
    assertVerifyingKey(member.verifyingKey);
  }
  return members;
}
async function indexedActions(indexer, address) {
  const res = await fetch(indexer, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: `query($a: HexEncoded!){ contract(address:$a){ actions { __typename
        ... on ContractDeploy { transaction { hash block { height } } }
        ... on ContractCall { entryPoint transaction { hash block { height } } }
        ... on ContractUpdate { transaction { hash block { height } } }
      } } }`,
      variables: { a: address },
    }),
  });
  const body = await res.json();
  if (body.errors) throw new Error(body.errors.map((error) => error.message).join("; "));
  return body.data?.contract?.actions ?? [];
}
function savedPrivate() {
  if (!existsSync(PRIVATE)) return { address: null, deployKey: null };
  const body = JSON.parse(readFileSync(PRIVATE, "utf8"));
  return { address: body.address ?? null, deployKey: body.deployKey ?? null };
}
function writePrivate(value) {
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  writeFileSync(PRIVATE, JSON.stringify(value), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
}
async function openFee(seedHex, config) {
  const seeds = sdk.WalletSeeds.fromMasterSeed(Buffer.from(seedHex, "hex"));
  const keystore = sdk.createKeystore({ kind: "schnorr", secret: seeds.unshielded }, "preview");
  const history = new sdk.InMemoryTransactionHistoryStorage(sdk.WalletEntrySchema, sdk.mergeWalletEntries);
  const wallet = await sdk.WalletFacade.init({
    configuration: {
      networkId: "preview",
      costParameters: { feeBlocksMargin: 5, additionalFeeOverhead: 300_000_000_000_000n },
      relayURL: new URL(config.relay),
      indexerClientConnection: { indexerHttpUrl: config.indexer, indexerWsUrl: config.indexerWs, keepAlive: 5_000 },
      txHistoryStorage: history,
      provingServerUrl: new URL(config.proofServer),
    },
    shielded: async (resolved) => sdk.ShieldedWallet(resolved).startWithSeed(seeds.shielded),
    unshielded: async (resolved) => sdk.UnshieldedWallet(resolved).startWithPublicKey(sdk.PublicKey.fromKeyStore(keystore)),
    dust: async (resolved) => (await fastDustClass(resolved)).startWithSeed(seeds.dust),
  });
  await wallet.start(seeds);
  const deadline = Date.now() + 12 * 60_000;
  let dust = 0n;
  while (Date.now() < deadline) {
    const state = await Promise.race([
      rx.firstValueFrom(wallet.dust.state),
      new Promise((resolve) => setTimeout(() => resolve(null), 10_000)),
    ]);
    const progress = state?.progress || {};
    try {
      const reading = typeof state?.balance === "function" ? state.balance(new Date()) : null;
      const total = reading && typeof reading === "object" ? reading.total : reading;
      if (typeof total === "bigint") dust = total;
    } catch {}
    const caught = Boolean(progress.isConnected && progress.isCompleteWithin?.(5_000n));
    const version = wallet.currentVersion();
    log(`fee dust ${dust} caught ${caught} version ${version}`);
    if (dust > 0n && version >= 2000000n) break;
    await sleep(5_000);
  }
  if (dust <= 0n) throw new Error("fee wallet has no dust");
  if (wallet.currentVersion() < 2000000n) throw new Error(`fee wallet is at protocol version ${wallet.currentVersion()}`);
  const shielded = await rx.firstValueFrom(wallet.shielded.state);
  return {
    wallet,
    keystore,
    label: "fee wallet",
    coinPublicKey: keyHex(shielded.coinPublicKey),
    encryptionPublicKey: keyHex(shielded.encryptionPublicKey),
  };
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
const saved = savedPrivate();
if (saved.deployKey?.value) hide(saved.deployKey.value);
const bridge = await import(join(ZK, "contract", "index.js"));
const compiled = CompiledContract.make("QvitrnZkBridge", bridge.Contract).pipe(
  CompiledContract.withWitnesses({}),
  CompiledContract.withCompiledFileAssets(ZK),
);

log("opening preview fee wallet");
const fee = await openFee(loaded.seed, config);
const providers = contractProviders(fee, config, ZK, "qvitrn-zk-bridge");
let address = saved.address;
let deployKey = saved.deployKey;
let deployTx = null;
if (!address) {
  log("creating zk-bridge deploy");
  const made = await createUnprovenDeployTx(providers, {
    compiledContract: compiled,
    privateStateId: "zk-bridge",
    initialPrivateState: {},
    args: [],
  });
  address = made.public.contractAddress;
  deployKey = made.private.signingKey;
  hide(deployKey?.value);
  writePrivate({ network: "preview", address, deployKey });
  log(`submitting zk-bridge ${address.slice(0, 8)}…`);
  deployTx = idOf(await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx }));
} else {
  log(`resuming zk-bridge ${address.slice(0, 8)}…`);
}
let seen = null;
for (let attempt = 1; attempt <= 24 && !seen; attempt += 1) {
  seen = await authorityOf(config.indexer, address).catch(() => null);
  if (!seen) await sleep(10_000);
}
if (!seen) throw new Error("indexer has not shown the contract");
if (deployKey) await providers.privateStateProvider.setSigningKey(address, deployKey);
const states = providers.privateStateProvider.forContract(address);
if (!(await states.get("zk-bridge"))) await states.set("zk-bridge", {});

let handoffTx = null;
if (seen.committee.length === 1) {
  log("handing off to 2-of-3");
  let last = "none";
  for (let round = 1; round <= 8 && !handoffTx; round += 1) {
    seen = await authorityOf(config.indexer, address);
    const nextAuthority = committeeAuthority(members, 2, BigInt(seen.counter) + 1n);
    for (const counter of [BigInt(seen.counter), BigInt(seen.counter) + 1n]) {
      try {
        handoffTx = await sendMaintenance(fee, buildReplaceUpdate({
          address,
          againstCounter: counter,
          nextAuthority,
          signers: [{ index: 0, signingKey: deployKey }],
        }));
        break;
      } catch (error) {
        last = redact(error);
        log(`handoff ${counter} ${last.slice(0, 180)}`);
      }
    }
    if (!handoffTx) {
      log(`handoff waiting, round ${round}`);
      await sleep(25_000);
    }
  }
  if (!handoffTx) throw new Error(`handoff refused: ${last.slice(0, 300)}`);
  for (let attempt = 1; attempt <= 18; attempt += 1) {
    await sleep(10_000);
    seen = await authorityOf(config.indexer, address);
    if (seen?.committee?.length === 3 && Number(seen.threshold) === 2) break;
  }
  if (seen?.committee?.length !== 3 || Number(seen.threshold) !== 2) throw new Error("2-of-3 committee was not read back");
}

const actions = await indexedActions(config.indexer, address);
const deployIndexed = actions.find((action) => action.__typename === "ContractDeploy");
const handoffIndexed = actions.find((action) => action.__typename === "ContractUpdate");
const attestIndexed = actions.find((action) => action.__typename === "ContractCall" && action.entryPoint === "attest");
if (deployIndexed?.transaction?.hash) deployTx = deployIndexed.transaction.hash;
if (handoffIndexed?.transaction?.hash) handoffTx = handoffIndexed.transaction.hash;
let attestTx = attestIndexed?.transaction?.hash ?? null;
let attestBlock = attestIndexed?.transaction?.block?.height ?? null;
if (!attestTx) {
  log("calling attest");
  const submitted = idOf(await submitCallTx(providers, {
    compiledContract: compiled,
    contractAddress: address,
    privateStateId: "zk-bridge",
    circuitId: "attest",
    args: [bytesOf(BOUND), bytesOf(BLOCK), bytesOf(JOURNAL)],
  }));
  for (let attempt = 1; attempt <= 18 && !attestTx; attempt += 1) {
    await sleep(10_000);
    const again = await indexedActions(config.indexer, address);
    const found = again.find((action) => action.__typename === "ContractCall" && action.entryPoint === "attest");
    if (found?.transaction?.hash) {
      attestTx = found.transaction.hash;
      attestBlock = found.transaction.block?.height ?? null;
      if (!deployTx) deployTx = again.find((action) => action.__typename === "ContractDeploy")?.transaction?.hash ?? null;
      if (!handoffTx) handoffTx = again.find((action) => action.__typename === "ContractUpdate")?.transaction?.hash ?? null;
    }
  }
  if (!attestTx) throw new Error(`submitted ${submitted} but the indexer has not shown attest`);
}
const evidence = {
  profile: "zk-bridge",
  network: "preview",
  contract: address,
  deployTx,
  deployBlock: deployIndexed?.transaction?.block?.height ?? null,
  handoffTx,
  handoffBlock: handoffIndexed?.transaction?.block?.height ?? null,
  attestTx,
  attestBlock,
  entryPoint: "attest",
  midnightBound: BOUND,
  cardanoBlockHash: BLOCK,
  cardanoBlockHeight: 5535995,
  journal: JOURNAL,
  committee: { length: seen.committee.length, threshold: Number(seen.threshold) },
  claims: "keccak256(midnightBound || cardano block hash) stored on Midnight Preview. Not a STARK check. Not a light client. Not a bridge spend. Not mainnet.",
};
writeFileSync(PUBLIC, JSON.stringify(evidence, null, 2) + "\n");
log(`zk-bridge attested ${address.slice(0, 8)}…`);
await fee.wallet.stop().catch(() => {});
