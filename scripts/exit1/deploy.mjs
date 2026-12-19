import "../tester/use-ws.mjs";
// Preview deploy of exit-1, then a 2-of-3 handoff, minter register, and Keel digest bind.
// The fee seed comes from QVITRN_WALLET_SEED or ~/.qvitrn/wallet.json. It is not printed.
// The minter preimage and the deploy signing key are written mode 0600 outside the repo.
import { randomBytes } from "node:crypto";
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
import { contractProviders, indexerLookup, log, sleep, idOf } from "../tester/midnight.mjs";
import { fastDustClass } from "../tester/fast-dust.mjs";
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
  if (members.length !== 3) throw new Error("REFUSED: exit-1 committee file is not three verifying keys");
  for (const member of members) {
    if (member.signingKey) throw new Error("REFUSED: committee file contains a signing key");
    assertVerifyingKey(member.verifyingKey);
  }
  return members;
}

function secrets() {
  if (existsSync(PRIVATE)) {
    const body = JSON.parse(readFileSync(PRIVATE, "utf8"));
    if (/^[0-9a-f]{64}$/.test(body.minterSecret ?? "") && /^[0-9a-f]{64}$/.test(body.nextSecret ?? "")) {
      return {
        minterSecret: Uint8Array.from(Buffer.from(body.minterSecret, "hex")),
        nextSecret: Uint8Array.from(Buffer.from(body.nextSecret, "hex")),
        address: typeof body.address === "string" ? body.address : null,
        deployKey: body.deployKey ?? null,
      };
    }
  }
  const minterSecret = randomBytes(32);
  const nextSecret = randomBytes(32);
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  writeFileSync(PRIVATE, JSON.stringify({
    network: "preview",
    minterSecret: Buffer.from(minterSecret).toString("hex"),
    nextSecret: Buffer.from(nextSecret).toString("hex"),
  }), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
  return { minterSecret, nextSecret, address: null, deployKey: null };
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
  if (wallet.currentVersion() < 2000000n) {
    const [shieldedNow, unshieldedNow, dustNow] = await Promise.all([
      rx.firstValueFrom(wallet.shielded.state).catch(() => null),
      rx.firstValueFrom(wallet.unshielded.state).catch(() => null),
      rx.firstValueFrom(wallet.dust.state).catch(() => null),
    ]);
    throw new Error(`fee wallet is at protocol version ${wallet.currentVersion()} (shielded ${shieldedNow?.protocolVersion} unshielded ${unshieldedNow?.protocolVersion} dust ${dustNow?.protocolVersion})`);
  }
  const shielded = await Promise.race([
    rx.firstValueFrom(wallet.shielded.state),
    new Promise((_, reject) => setTimeout(() => reject(new Error("shielded key timeout")), 30_000)),
  ]);
  return {
    wallet,
    keystore,
    seeds,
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
const saved = secrets();
const { minterSecret, nextSecret } = saved;
hide(Buffer.from(minterSecret).toString("hex"));
hide(Buffer.from(nextSecret).toString("hex"));
if (saved.deployKey?.value) hide(saved.deployKey.value);

const exit1 = await import(join(ZK, "contract", "index.js"));
const minterAccount = exit1.pureCircuits.accountOf(minterSecret);
const compiled = CompiledContract.make("QvitrnExit1", exit1.Contract).pipe(
  CompiledContract.withWitnesses({
    pqSecret: (context) => [context.privateState, minterSecret],
    nextSecret: (context) => [context.privateState, nextSecret],
  }),
  CompiledContract.withCompiledFileAssets(ZK),
);

async function contractActions(address) {
  const res = await fetch(config.indexer, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: `query($a: HexEncoded!){ contract(address:$a){ actions { __typename
        ... on ContractDeploy { transaction { hash } }
        ... on ContractCall { transaction { hash } }
        ... on ContractUpdate { transaction { hash } }
      } } }`,
      variables: { a: address },
    }),
  });
  const body = await res.json();
  return body.data?.contract?.actions ?? [];
}

log("opening preview fee wallet");
const fee = await openFee(loaded.seed, config);
const providers = contractProviders(fee, config, ZK, "qvitrn-exit1");
let address = saved.address;
let deployKey = saved.deployKey;
let deployTx = null;
if (!address) {
  log("creating exit-1 deploy");
  const made = await createUnprovenDeployTx(providers, {
    compiledContract: compiled,
    privateStateId: "exit1",
    initialPrivateState: {},
    args: [minterAccount],
  });
  address = made.public.contractAddress;
  deployKey = made.private.signingKey;
  hide(deployKey?.value);
  const existing = JSON.parse(readFileSync(PRIVATE, "utf8"));
  existing.address = address;
  existing.deployKey = deployKey;
  writeFileSync(PRIVATE, JSON.stringify(existing), { mode: 0o600 });
  chmodSync(PRIVATE, 0o600);
  log(`submitting exit-1 ${address.slice(0, 8)}…`);
  deployTx = idOf(await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx }));
} else {
  log(`resuming exit-1 ${address.slice(0, 8)}…`);
}
const prior = await contractActions(address);
if (!deployTx) deployTx = prior.find((action) => action.__typename === "ContractDeploy")?.transaction?.hash ?? null;
let seen = null;
for (let attempt = 1; attempt <= 24 && !seen; attempt += 1) {
  seen = await authorityOf(config.indexer, address).catch(() => null);
  if (!seen) await sleep(10_000);
}
if (!seen) throw new Error(`submitted ${deployTx} but the indexer has not shown the contract`);
if (deployKey) await providers.privateStateProvider.setSigningKey(address, deployKey);
const states = providers.privateStateProvider.forContract(address);
if (!(await states.get("exit1"))) await states.set("exit1", {});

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
      log(`handoff waiting for spendable dust, round ${round}`);
      await sleep(25_000);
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
const calls = prior.filter((action) => action.__typename === "ContractCall");
const update = prior.find((action) => action.__typename === "ContractUpdate");
if (!handoffTx && update?.transaction?.hash) handoffTx = update.transaction.hash;
let registerTx = calls[0]?.transaction?.hash ?? null;
if (registerTx) {
  log("register already indexed");
} else {
  log("registering minter");
  registerTx = idOf(await submitCallTx(providers, {
    compiledContract: compiled,
    contractAddress: address,
    privateStateId: "exit1",
    circuitId: "register",
    args: [minterAccount, key],
  }));
}
const digest = bytesOf(KEEL);
let bindTx = calls[1]?.transaction?.hash ?? null;
if (bindTx) {
  log("keel bind already indexed");
} else {
  log("binding keel digest");
  bindTx = idOf(await submitCallTx(providers, {
    compiledContract: compiled,
    contractAddress: address,
    privateStateId: "exit1",
    circuitId: "bindKeel",
    args: [digest],
  }));
}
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
