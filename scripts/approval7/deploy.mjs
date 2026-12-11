// Preview deploy of the approval registry, then one approve.
// Seat secrets are split 2-of-3 outside the repository. Nothing here prints a seed, share, or secret.
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import ws from "ws";
import * as sdk from "@midnightntwrk/wallet-sdk";
import * as dustSdk from "@midnightntwrk/wallet-sdk-dust-wallet";
import * as rx from "rxjs";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenDeployTx, submitCallTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import { previewConfigFromEnv, assertLocalProofServer } from "../tester/preview.mjs";
import { contractProviders, log, sleep, idOf, indexerLookup } from "../tester/midnight.mjs";
import { REPO_ROOT } from "../tester/wallet-file.mjs";
import { assertRealSecret } from "../../src/mode1/dummy-guard.ts";
import { restore, splitSecret } from "../committee/shamir.mjs";

globalThis.WebSocket = ws;

const HOME = join(homedir(), ".qvitrn");
const WALLET_FILE = join(HOME, "wallet.json");
const HOLDERS = join(HOME, "approval7-holders");
const ZK = join(REPO_ROOT, "managed", "approval7");
const SNAP = "/tmp/dust-preview-1-fresh.snap";
const hidden = [];

function hide(value) {
  if (typeof value === "string" && value.length >= 16) hidden.push(value);
}

function redact(error) {
  let text = String(error?.stack || error);
  for (const secret of hidden) text = text.split(secret).join("[redacted]");
  return text;
}

async function openFeeWallet(config) {
  const parsed = JSON.parse(readFileSync(WALLET_FILE, "utf8"));
  if (parsed.network !== "preview") throw new Error("fee wallet is not Preview");
  const seedHex = String(parsed.seed ?? "").trim().toLowerCase();
  hide(seedHex);
  if (!/^[0-9a-f]{64}$|^[0-9a-f]{128}$/.test(seedHex)) throw new Error("fee wallet seed length is not usable");
  const seeds = sdk.WalletSeeds.fromMasterSeed(Buffer.from(seedHex, "hex"));
  const keystore = sdk.createKeystore({ kind: "schnorr", secret: seeds.unshielded }, "preview");
  log(`fee wallet ${keystore.getBech32Address().toString().slice(0, 16)}…`);
  const history = new sdk.InMemoryTransactionHistoryStorage(sdk.WalletEntrySchema, sdk.mergeWalletEntries);
  const snap = existsSync(SNAP) ? readFileSync(SNAP, "utf8") : null;
  const wallet = await sdk.WalletFacade.init({
    configuration: {
      networkId: "preview",
      costParameters: { feeBlocksMargin: 5, additionalFeeOverhead: 300_000_000_000_000n },
      relayURL: new URL(config.relay),
      indexerClientConnection: { indexerHttpUrl: config.indexer, indexerWsUrl: config.indexerWs, keepAlive: 5_000 },
      txHistoryStorage: history,
      provingServerUrl: new URL(config.proofServer),
    },
    shielded: async (resolved) => await sdk.ShieldedWallet(resolved).startWithSeed(seeds.shielded),
    unshielded: async (resolved) => sdk.UnshieldedWallet(resolved).startWithPublicKey(sdk.PublicKey.fromKeyStore(keystore)),
    dust: async (resolved) => {
      const built = dustSdk.DustWallet({ ...resolved, skipLedgerV8DustHistory: true });
      return snap ? built.restore(snap) : built.startWithSeed(seeds.dust);
    },
  });
  await wallet.start(seeds);
  const deadline = Date.now() + 40 * 60_000;
  let dust = 0n;
  while (Date.now() < deadline) {
    const state = await Promise.race([
      rx.firstValueFrom(wallet.dust.state),
      new Promise((resolve) => setTimeout(() => resolve(null), 8_000)),
    ]);
    const progress = state?.progress || {};
    try {
      const reading = typeof state?.balance === "function" ? state.balance(new Date()) : state?.balance;
      const total = reading && typeof reading === "object" ? reading.total : reading;
      if (typeof total === "bigint") dust = total;
    } catch {}
    const caught = Boolean(progress.isConnected && progress.isCompleteWithin?.(5_000n));
    log(`fee dust ${dust} caught ${caught}`);
    if (caught && dust > 0n) break;
    await sleep(5_000);
  }
  if (dust <= 0n) throw new Error("fee wallet has no dust");
  const shielded = await Promise.race([
    rx.firstValueFrom(wallet.shielded.state),
    new Promise((_, reject) => setTimeout(() => reject(new Error("shielded key timeout")), 30_000)),
  ]);
  const keyHex = (value) => {
    if (typeof value === "string") return value;
    if (value instanceof Uint8Array) return Buffer.from(value).toString("hex");
    if (value?.data) return keyHex(value.data);
    return String(value ?? "");
  };
  return {
    wallet,
    keystore,
    seeds,
    label: "fee wallet",
    coinPublicKey: keyHex(shielded.coinPublicKey),
    encryptionPublicKey: keyHex(shielded.encryptionPublicKey),
  };
}

function loadShare(dir, name) {
  const body = readFileSync(join(dir, name));
  const share = { x: body[0], y: Buffer.from(body.subarray(1)) };
  body.fill(0);
  return share;
}

function writeShare(dir, name, share) {
  const body = Buffer.concat([Buffer.from([share.x]), share.y]);
  writeFileSync(join(dir, name), body, { mode: 0o600 });
  body.fill(0);
  share.y.fill(0);
}

const config = previewConfigFromEnv();
await assertLocalProofServer(config.proofServer);
if (!existsSync(join(ZK, "contract", "index.js")) || !existsSync(join(ZK, "keys", "approve.prover"))) {
  console.error("managed/approval7 keys are missing");
  process.exit(1);
}

const { Contract, pureCircuits } = await import(pathToFileURL(join(ZK, "contract", "index.js")).href);
const secrets = [randomBytes(32), randomBytes(32), randomBytes(32)];
for (const secret of secrets) assertRealSecret(secret, "seat secret");
const seats = secrets.map((secret) => Uint8Array.from(pureCircuits.seatOf(secret)));
const holderDirs = [0, 1, 2].map((index) => join(HOLDERS, `holder-${index}`));
mkdirSync(HOLDERS, { recursive: true, mode: 0o700 });
for (const dir of holderDirs) mkdirSync(dir, { recursive: true, mode: 0o700 });
for (let index = 0; index < secrets.length; index += 1) {
  const shares = splitSecret(secrets[index]);
  for (let holder = 0; holder < shares.length; holder += 1) writeShare(holderDirs[holder], `seat-${index}.share`, shares[holder]);
}
const restored = [0, 1, 2].map((index) => restore([loadShare(holderDirs[0], `seat-${index}.share`), loadShare(holderDirs[1], `seat-${index}.share`)]));
const refuseOne = restore([loadShare(holderDirs[0], "seat-0.share")]) === null ? "pass" : "fail";
const restoreTwo = restored.every((bytes, index) => bytes && bytes.equals(secrets[index])) ? "pass" : "fail";
if (restoreTwo !== "pass" || refuseOne !== "pass") throw new Error("seat split did not restore");
for (const secret of secrets) secret.fill(0);

const open = (secret) => (context) => [context.privateState, secret];
const compiled = CompiledContract.make("QvitrnApproval7", Contract).pipe(
  CompiledContract.withWitnesses({ leftSecret: open(restored[0]), rightSecret: open(restored[1]) }),
  CompiledContract.withCompiledFileAssets(ZK),
);

const fee = await openFeeWallet(config);
const providers = contractProviders(fee, config, ZK, "approval7-deploy");
log("creating approval-7 deploy");
const made = await createUnprovenDeployTx(providers, {
  compiledContract: compiled,
  privateStateId: "approval7",
  initialPrivateState: {},
  args: seats,
});
const address = made.public.contractAddress;
log(`submitting ${address.slice(0, 8)}…`);
const sent = await submitTxAsync(providers, { unprovenTx: made.private.unprovenTx });
const deployTx = idOf(sent);
log(`deploy tx ${deployTx.slice(0, 16)}…`);
if (made.private.signingKey) await providers.privateStateProvider.setSigningKey(address, made.private.signingKey);
const states = providers.privateStateProvider.forContract(address);
if (!(await states.get("approval7"))) await states.set("approval7", {});

let seen = null;
for (let attempt = 1; attempt <= 30 && !seen; attempt += 1) {
  seen = await indexerLookup(deployTx, config.indexer).catch(() => null);
  if (!seen) await sleep(10_000);
}
if (!seen) throw new Error("deploy is not on the indexer yet");

const approvedHash = createHash("sha256").update("qvitrn-approval-7-preview-record").digest();
log("approving with seats 0 and 1");
const approveTx = idOf(await submitCallTx(providers, {
  compiledContract: compiled,
  contractAddress: address,
  privateStateId: "approval7",
  circuitId: "approve",
  args: [0n, 1n, approvedHash, 0n],
}));
log(`approve tx ${approveTx.slice(0, 16)}…`);
let approved = null;
for (let attempt = 1; attempt <= 30 && !approved; attempt += 1) {
  approved = await indexerLookup(approveTx, config.indexer).catch(() => null);
  if (!approved) await sleep(10_000);
}

const record = {
  profile: "qvitrn-approval-7",
  status: approved ? "pass" : "submitted",
  level: "L4",
  network: "preview",
  address,
  deployTx,
  deployBlock: seen?.block?.height ?? null,
  approveTx,
  approveBlock: approved?.block?.height ?? null,
  approvedHash: approvedHash.toString("hex"),
  seats: "constructor-bound",
  threshold: 2,
  custody: {
    scheme: "shamir-2-of-3",
    holders: 3,
    restoreTwo,
    refuseOne,
    store: "outside the repository",
  },
  note: "Side module. No authority over verifier keys. The proof system is unchanged.",
  secrets: "none",
};
writeFileSync(join(REPO_ROOT, "evidence", "approval7-deploy.json"), `${JSON.stringify(record, null, 2)}\n`);
chmodSync(join(REPO_ROOT, "evidence", "approval7-deploy.json"), 0o644);
for (const bytes of restored) if (bytes) bytes.fill(0);
log(`recorded ${address.slice(0, 8)}…`);
await fee.wallet.stop().catch(() => {});
