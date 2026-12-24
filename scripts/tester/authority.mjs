// Authority lock for the fresh tester contract (ported from qvitrn-prove-run chain-grade2.mjs).
// A deployed contract starts with a 1-of-1 maintenance committee: the deploying key can replace
// the verifier keys. Grade 2 (8d15ef41…) shows the committee emptied (length 0, threshold 1), so no
// key can sign a replacement. The tester flow does the same BEFORE `issue`, then reads the
// authority back from the indexer and refuses to issue unless the committee length is 0.
import * as ledger from "@midnightntwrk/ledger-v9";
import { sleep, log, causeText, idOf } from "./midnight.mjs";
import { assertNotFrozen } from "../committee/deploy-final.mjs";

export async function authorityOf(indexer, address, fetchImpl = fetch) {
  const res = await fetchImpl(indexer, {
    method: "POST",
    headers: { "content-type": "application/json" },
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      query: "query($a: HexEncoded!){ contract(address:$a){ maintenanceAuthority { threshold counter committee { kind key } } } }",
      variables: { a: address },
    }),
  });
  const body = await res.json();
  return body.data?.contract?.maintenanceAuthority ?? null;
}

export const isLocked = (authority) =>
  !!authority && Array.isArray(authority.committee) && authority.committee.length === 0;

/** Throws unless the indexer shows an empty maintenance committee. */
export function assertAuthorityLocked(authority, address = "the contract") {
  if (!authority) throw new Error(`REFUSED: the indexer shows no maintenance authority for ${address}. Not issuing.`);
  const length = authority.committee?.length;
  if (length !== 0) {
    throw new Error(`REFUSED: ${address} still has a maintenance committee of length ${length} (a deploy key can replace its verifier keys). Lock it first. Not issuing.`);
  }
  return true;
}

const MINT_OPS = new Set(["issue", "nft-mint", "sft-mint", "data-set"]);

/** Empty committee, or length at least 3 and threshold at least 2. A 1-of-1 and a 2-of-2 are refused. */
export function authorityAllowsMint(authority) {
  if (!authority || !Array.isArray(authority.committee)) return false;
  const length = authority.committee.length;
  const threshold = Number(authority.threshold);
  if (length === 0) return true;
  return length >= 3 && threshold >= 2;
}

/** Gate used before a creating op. issue, nft-mint, sft-mint, and data-set need a conforming committee. */
export async function issueGate(op, indexer, address, fetchImpl = fetch) {
  if (!MINT_OPS.has(op)) return true;
  const authority = await authorityOf(indexer, address, fetchImpl);
  if (!authorityAllowsMint(authority)) {
    const length = authority?.committee?.length;
    const why = authority
      ? `still has a maintenance committee of length ${length} (a deploy key can replace its verifier keys). Lock it first.`
      : "the indexer shows no maintenance authority";
    throw new Error(`REFUSED: ${address.slice(0, 8)}… ${why} Not issuing.`);
  }
  return true;
}

const asKey = (value) => {
  if (value && typeof value === "object" && typeof value.tag === "string" && typeof value.value === "string") return value;
  if (typeof value === "string" && value.length > 0) return { tag: "schnorr", value };
  throw new Error("no maintenance signing key for this contract");
};
export const keyForStorage = (value) => asKey(value);

// Replace the 1-of-1 committee by an empty one (threshold 1) and confirm it on the indexer.
// `signingKey` is the deploy key ({tag, value}); `handle` is the wallet that pays the fee.
export async function lockAuthority(handle, indexer, address, signingKey) {
  assertNotFrozen(address);
  let seen = null;
  for (let attempt = 1; attempt <= 8; attempt += 1) {
    seen = await authorityOf(indexer, address);
    if (seen) break;
    log(`authority read ${attempt} not visible yet`);
    await sleep(15_000);
  }
  if (!seen) throw new Error("the authority was not visible on the indexer; refusing to continue");
  if (isLocked(seen)) return { tx: null, already: true };
  if (seen.committee.length !== 1) throw new Error("deploy authority is not the expected 1-of-1; refusing to continue");
  const key = asKey(signingKey);
  const committeeKey = Buffer.from(seen.committee[0].key, "hex").subarray(-32);
  if (!committeeKey.equals(Buffer.from(ledger.signatureVerifyingKey(key).value, "hex"))) {
    throw new Error("the stored deploy key does not match the committee; refusing to continue");
  }
  const against = BigInt(seen.counter);
  const nextCounter = against + 1n;
  const noProof = { check: async () => [], prove: async () => new Uint8Array(), lookupKey: async () => undefined };
  let lastLock = "none";
  for (const updateCounter of [against, nextCounter]) {
    try {
      const empty = new ledger.ContractMaintenanceAuthority([], 1, nextCounter);
      let update = new ledger.MaintenanceUpdate(address, [new ledger.ReplaceAuthority(empty)], updateCounter);
      update = update.addSignature(0n, ledger.signData(key, update.dataToSign));
      const unproven = ledger.Transaction.fromParts("preview", undefined, undefined, ledger.Intent.new(new Date(Date.now() + 3600_000)).addMaintenanceUpdate(update));
      const unbound = await unproven.prove(noProof, ledger.CostModel.initialCostModel());
      const adopted = handle.wallet.adoptTransaction(unbound.serialize(), "Unbound");
      const recipe = await handle.wallet.balanceUnboundTransaction(adopted, { ttl: new Date(Date.now() + 3600_000) });
      const signed = await handle.wallet.signRecipe(recipe, (data) => handle.keystore.signDataAsync(data));
      const finalized = await handle.wallet.finalizeRecipe(signed);
      const submitted = await handle.wallet.submitTransaction(handle.wallet.adoptTransaction(finalized.serialize(), "Finalized"));
      for (let attempt = 1; attempt <= 8; attempt += 1) {
        await sleep(15_000);
        const now = await authorityOf(indexer, address);
        log(`authority now ${JSON.stringify({ threshold: now?.threshold, counter: now?.counter, committee: now?.committee?.length ?? null })}`);
        if (isLocked(now)) return { tx: idOf(submitted), already: false };
      }
      lastLock = `submitted counter ${updateCounter} but the committee is still present`;
    } catch (error) {
      lastLock = causeText(error);
      log(`lock counter ${updateCounter} failed: ${lastLock.slice(0, 300)}`);
    }
  }
  throw new Error(`the empty committee was not confirmed; refusing to issue: ${lastLock.slice(0, 300)}`);
}
