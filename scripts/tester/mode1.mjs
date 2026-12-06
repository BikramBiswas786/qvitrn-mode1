// Mode 1 (qvitrn-hybrid-3) contract calls for the tester path, store-first.
// Order for every spend:
//   1. the current secret must open the account on chain (or a pending rotation is settled first);
//   2. the next secret is generated and stored (private file or OS keychain, read back) and sealed
//      in an AES-256-GCM backup (read back) by prepareSpendCustody; any failure stops here;
//   3. the proof server is re-checked (127.0.0.1, 9.0.2);
//   4. only then is the spend proved and submitted;
//   5. the pending secret becomes current only when the indexer shows keyOf(next).
import { ed25519 } from "@noble/curves/ed25519.js";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { CompiledContract } from "@midnightntwrk/midnight-js-protocol/v9/compact-js";
import { createUnprovenDeployTx, submitCallTx, submitTxAsync } from "@midnightntwrk/midnight-js-contracts";
import {
  currentSecret,
  custodyDir,
  pendingSecret,
  prepareSpendCustody,
  settleSpendCustody,
  storeCurrentSecret,
} from "../../src/mode1/custody.ts";
import { assertLocalProofServer } from "./preview.mjs";
import { assertRealSecret } from "../../src/mode1/dummy-guard.ts";
import { issueGate } from "./authority.mjs";
import { contractCustodyDir as accountDir } from "./deploy-key.mjs";
import { idOf, log, sleep, causeText } from "./midnight.mjs";
import { REPO_ROOT } from "./wallet-file.mjs";

export const ZK_PATH = join(REPO_ROOT, "managed", "mode1");
if (!existsSync(join(ZK_PATH, "contract", "index.js"))) {
  console.error("ERROR: managed/mode1 is missing. Compile Mode 1 first: npm run compile:mode1:keys (SETUP.md step 3). Nothing was sent.");
  process.exit(1);
}
const { Contract, ledger } = await import(join(ZK_PATH, "contract", "index.js"));
// The register and spend proofs need the proving keys from `npm run compile:mode1:keys`
// (`npm run compile:mode1` skips them). Checked before any wallet is opened.
export function assertProvingKeys() {
  const missing = ["register.prover", "spend.prover"].filter((f) => !existsSync(join(ZK_PATH, "keys", f)));
  if (missing.length) {
    throw new Error(`managed/mode1/keys has no ${missing.join(" or ")}. Run npm run compile:mode1:keys (SETUP.md step 3, about 2 minutes). Nothing was sent.`);
  }
}
export { ledger };

import { pad, keyOf, registerMessage, intentOf, CHAIN, ASSET, FUNGIBLE } from "./encoding.mjs";
export { pad, keyOf, registerMessage, intentOf };

const pointOf = (raw) => {
  const point = ed25519.Point.fromHex(raw);
  return { x: point.x, y: point.y };
};
export const edPublic = (edSecretHex) => pointOf(ed25519.getPublicKey(Buffer.from(edSecretHex, "hex")));
const sigOf = (message, edSecretHex) => {
  const raw = ed25519.sign(message, Buffer.from(edSecretHex, "hex"));
  return { r: pointOf(raw.slice(0, 32)), s: BigInt(`0x${Buffer.from(raw.slice(32)).reverse().toString("hex")}`) };
};

const compiledWith = (open, next) =>
  CompiledContract.make("QvitrnHybrid", Contract).pipe(
    CompiledContract.withWitnesses({
      pqSecret: (context) => [context.privateState, open],
      nextSecret: (context) => [context.privateState, next],
    }),
    CompiledContract.withCompiledFileAssets(ZK_PATH),
  );

export { contractCustodyDir as accountDir } from "./deploy-key.mjs";
const custodyName = (name) => name.replace(/[^A-Za-z0-9-]/g, "-").slice(0, 32);

async function readAccount(providers, address, account) {
  const state = await providers.publicDataProvider.queryContractState(address);
  if (!state) throw new Error(`no contract state for ${address}`);
  const view = ledger(state.data);
  if (!view.keyHash.member(account)) return null;
  return {
    keyHash: Buffer.from(view.keyHash.lookup(account)).toString("hex"),
    nonce: Buffer.from(view.nonceOf.lookup(account)),
    previous: Buffer.from(view.stateOf.lookup(account)),
    balance: view.balances.member(account) ? view.balances.lookup(account) : 0n,
  };
}
export const readMode1Account = readAccount;

async function waitForKey(providers, address, account, expectedHex, timeoutMs = 600_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const row = await readAccount(providers, address, account).catch(() => null);
    if (row?.keyHash === expectedHex) return row;
    await sleep(10_000);
  }
  return null;
}

const retryable = (text) => text.includes("138") || text.includes("196") || text.includes("170") || text.includes("Balance");
async function submitWithRetry(providers, address, circuitId, args, compiled, label) {
  let last = "none";
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    await assertLocalProofServer(providers.proofServerUrl);
    try {
      return await submitCallTx(providers, { compiledContract: compiled, contractAddress: address, privateStateId: "mode1", circuitId, args });
    } catch (error) {
      last = causeText(error);
      log(`${label} attempt ${attempt} failed: ${last.slice(0, 300)}`);
      if (!retryable(last)) throw new Error(`${label} refused: ${last.slice(0, 300)}`);
      await sleep(60_000);
    }
  }
  throw new Error(`${label} failed after retries: ${last.slice(0, 300)}`);
}

// Deploy in resumable steps (see deploy.mjs): the address and deploy key exist after `create`, before anything
// is submitted; `submit` returns the tx id as soon as the node accepts it (no wait for finalization);
// `confirm` polls the indexer; `adopt` stores the key and the (empty) private state in the local provider,
// which is what deployContract does after finalization.
export function mode1DeploySteps(providers, minterName, minterEdSecretHex, { authorityOf, timeoutMs = 15 * 60_000 } = {}) {
  return {
    async create() {
      assertRealSecret(minterEdSecretHex, "issuer Ed25519 key");
      await assertLocalProofServer(providers.proofServerUrl);
      const made = await createUnprovenDeployTx(providers, {
        compiledContract: compiledWith(new Uint8Array(32), new Uint8Array(32)),
        privateStateId: "mode1",
        initialPrivateState: {},
        args: [pad(minterName), edPublic(minterEdSecretHex)],
      });
      return { address: made.public.contractAddress, signingKey: made.private.signingKey, unprovenTx: made.private.unprovenTx };
    },
    async submit(created) {
      await assertLocalProofServer(providers.proofServerUrl);
      return submitTxAsync(providers, { unprovenTx: created.unprovenTx });
    },
    async confirm(address) {
      const deadline = Date.now() + timeoutMs;
      for (;;) {
        const seen = await authorityOf(address).catch(() => null);
        if (seen) return true;
        if (Date.now() > deadline) return false;
        await sleep(10_000);
      }
    },
    async adopt(address, signingKey) {
      if (signingKey) await providers.privateStateProvider.setSigningKey(address, signingKey);
      const states = providers.privateStateProvider.forContract(address);
      if (!(await states.get("mode1"))) await states.set("mode1", {});
    },
  };
}

// Register: the opening secret is stored (read-back + sealed backup) BEFORE the proof starts.
export async function registerAccount(providers, address, { name, edSecret }, passphrase) {
  const contractId = Buffer.from(address, "hex");
  assertRealSecret(edSecret, `${name} Ed25519 key`);
  const account = pad(name);
  const dir = accountDir(address);
  const who = custodyName(name);
  let opening = await currentSecret(who, dir);
  const existing = await readAccount(providers, address, account);
  if (existing) {
    if (opening && keyOf(contractId, account, opening).toString("hex") === existing.keyHash) return { tx: null, already: true };
    throw new Error(`${name} is already registered with a key this machine does not hold. Nothing was sent.`);
  }
  if (!opening) {
    opening = assertRealSecret(randomBytes(32), `${name} opening secret`);
    const stored = await storeCurrentSecret({ account: who, secret: opening, passphrase, dir });
    if (!stored.ok) throw new Error(`${name}: ${stored.reason}`);
    opening = await currentSecret(who, dir);
    if (!opening) throw new Error(`${name}: the opening secret did not read back. Nothing was sent.`);
  }
  assertRealSecret(opening, `${name} opening secret`);
  const keyHash = keyOf(contractId, account, opening);
  const sent = await submitWithRetry(
    providers, address, "register",
    [account, keyHash, sigOf(registerMessage(contractId, account, keyHash), edSecret), edPublic(edSecret)],
    compiledWith(opening, new Uint8Array(32)),
    `register ${name}`,
  );
  const row = await waitForKey(providers, address, account, keyHash.toString("hex"));
  if (!row) throw new Error(`register ${name}: submitted ${idOf(sent)} but the indexer does not show the key yet.`);
  return { tx: idOf(sent), keyHash: keyHash.toString("hex") };
}

// One spend (issue / transfer). Store-first; settles only when the indexer shows the rotation.
export async function spendAccount(providers, address, { name, edSecret }, passphrase, { op, amount, recipient = "" }) {
  const contractId = Buffer.from(address, "hex");
  const account = pad(name);
  const dir = accountDir(address);
  const who = custodyName(name);
  const keyFn = (secret) => keyOf(contractId, account, secret).toString("hex");
  assertRealSecret(edSecret, `${name} Ed25519 key`);
  // Authority lock gate: `issue` is refused unless the indexer shows committee length 0.
  // This runs before any secret is generated, stored or proved.
  await issueGate(op, providers.indexerUrl, address);

  let row = await readAccount(providers, address, account);
  if (!row) throw new Error(`${name} is not registered. Nothing was sent.`);
  // Crash recovery: a rotation that landed after the last run is settled first.
  if (await pendingSecret(who, dir)) await settleSpendCustody({ account: who, chainKey: row.keyHash, keyOf: keyFn, dir });
  const open = await currentSecret(who, dir);
  if (!open || keyFn(open) !== row.keyHash) {
    throw new Error(`${name}: the stored current secret does not open the chain key. Nothing was sent.`);
  }

  const gate = await prepareSpendCustody({ account: who, passphrase, dir });
  if (!gate.ok) throw new Error(`${name}: ${gate.reason}`);
  const next = await pendingSecret(who, dir);
  if (!next) throw new Error(`${name}: the next secret did not read back. Nothing was proved.`);
  assertRealSecret(next, `${name} next secret`);
  assertRealSecret(open, `${name} current secret`);
  const nextKey = keyOf(contractId, account, next);
  if (nextKey.toString("hex") === row.keyHash) throw new Error(`${name}: next key equals the current key. Nothing was proved.`);

  const opBytes = pad(op);
  const recipientBytes = pad(recipient);
  const intent = intentOf({
    contractId, account, tokenId: FUNGIBLE, previous: row.previous, recipient: recipientBytes,
    data: pad(""), op: opBytes, amount, nonce: row.nonce, nextKey,
  });
  const sent = await submitWithRetry(
    providers, address, "spend",
    [CHAIN, contractId, account, ASSET, FUNGIBLE, recipientBytes, pad(""), opBytes, amount, nextKey, sigOf(intent, edSecret), edPublic(edSecret)],
    compiledWith(open, next),
    `${op} ${name}`,
  );
  const tx = idOf(sent);
  row = await waitForKey(providers, address, account, nextKey.toString("hex"));
  const settled = await settleSpendCustody({ account: who, chainKey: row?.keyHash ?? null, keyOf: keyFn, dir });
  if (!settled.settled) log(`${name}: ${settled.reason} (tx ${tx}). Re-run to settle; the pending secret is kept.`);
  return { tx, settled: settled.settled };
}
