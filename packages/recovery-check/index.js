import { bytesToHex, journalOf, midnightBound } from "../quantum-shield-sdk/index.js";

export const RELEASE_PREPROD_AGGREGATOR =
  "https://aggregator.release-preprod.api.mithril.network/aggregator";
export const RELEASE_PREPROD_GENESIS =
  "5b3132372c37332c3132342c3136312c362c3133372c3133312c3231332c3230372c3131372c3139382c38352c3137362c3139392c3136322c3234312c36382c3132332c3131392c3134352c31332c3233322c3234332c34392c3232392c322c3234392c3230352c3230352c33392c3233352c34345d";
export const MIN_K = 2160;

const LIMITS = [
  "a Praos VRF check in this process",
  "a KES check in this process",
  "header CBOR parsing",
  "a Compact verification of the Mithril certificate",
  "a bridge spend",
  "mainnet",
  "an on-chain ML-DSA or SLH-DSA check",
];

function hex32(value, label, errors) {
  if (typeof value !== "string" || !/^[0-9a-fA-F]{64}$/.test(value)) {
    errors.push(`${label} is not 32 bytes of hex`);
    return null;
  }
  return value.toLowerCase();
}

function hexFirewall(value, errors) {
  if (typeof value !== "string" || !/^[0-9a-fA-F]+$/.test(value) || value.length === 0 || value.length > 64) {
    errors.push("firewall is not 1 to 32 bytes of hex");
    return null;
  }
  return value.toLowerCase();
}

export function recompute(vault) {
  const errors = [];
  const firewall = hexFirewall(vault?.firewall, errors);
  const keel = hex32(vault?.keelDigest, "keelDigest", errors);
  const block = hex32(vault?.blockHash, "blockHash", errors);
  if (errors.length) return { errors };
  const bound = bytesToHex(midnightBound(firewall, keel));
  const journal = bytesToHex(journalOf(bound, block));
  return { errors, firewall, keel, block, bound, journal };
}

function numberOf(value, label, errors) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    errors.push(`${label} is not a non-negative integer`);
    return null;
  }
  return value;
}

export function joinRecovery({ vault, mithril, midnight }) {
  const errors = [];
  if (vault?.network && vault.network !== "preprod") errors.push("only preprod is accepted");
  const computed = recompute(vault);
  errors.push(...computed.errors);
  const bound = computed.bound ?? null;
  const journal = computed.journal ?? null;
  const block = computed.block ?? null;
  const keel = computed.keel ?? null;
  const tx = hex32(vault?.recoverTx, "recoverTx", errors);

  if (vault?.recoverHeight != null) numberOf(vault.recoverHeight, "recoverHeight", errors);

  if (!mithril || mithril.verified !== true) errors.push("mithril file is not verified");
  if (mithril?.network !== "preprod") errors.push("mithril network is not preprod");
  if (mithril?.aggregator !== RELEASE_PREPROD_AGGREGATOR) errors.push("mithril aggregator is not release-preprod");
  if (mithril?.genesis_verification_key !== RELEASE_PREPROD_GENESIS) {
    errors.push("mithril genesis verification key is not the published release-preprod key");
  }
  if (block && mithril?.block_hash !== block) errors.push("mithril block hash is not the vault block");
  if (tx && mithril?.recover_tx !== tx) errors.push("mithril transaction is not the recovery");
  if (keel && mithril?.keelDigest !== keel) errors.push("mithril keel digest does not match");
  if (bound && mithril?.midnightBound !== bound) errors.push("mithril midnightBound was not recomputed");
  if (journal && mithril?.journal !== journal) errors.push("mithril journal was not recomputed");

  const height = numberOf(mithril?.block_number, "mithril block_number", errors);
  const k = numberOf(mithril?.cardano_k, "mithril cardano_k", errors);
  const depth = numberOf(mithril?.depth, "mithril depth", errors);
  const tip = numberOf(mithril?.latest_certified_block, "mithril latest_certified_block", errors);
  if (k != null && k < MIN_K) errors.push(`cardano k ${k} is under ${MIN_K}`);
  if (depth != null && k != null && depth < k) errors.push(`depth ${depth} is under k=${k}`);
  if (height != null && tip != null && depth != null && tip - height !== depth) {
    errors.push("depth is not tip minus height");
  }
  if (vault?.recoverHeight != null && height != null && height !== vault.recoverHeight) {
    errors.push("certified height is not the recovery height");
  }
  hex32(mithril?.certificate_hash, "certificate_hash", errors);
  if (mithril?.block_certificate_hash != null) hex32(mithril.block_certificate_hash, "block_certificate_hash", errors);
  if (mithril?.transaction_certificate_hash != null) {
    hex32(mithril.transaction_certificate_hash, "transaction_certificate_hash", errors);
  }
  if (
    mithril?.block_certificate_hash
    && mithril?.certificate_hash
    && mithril.block_certificate_hash !== mithril.certificate_hash
  ) {
    errors.push("block certificate hash does not match certificate_hash");
  }

  const nightBound = midnight?.midnightBound;
  const nightBlock = midnight?.cardanoBlockHash ?? midnight?.cardanoBlock;
  const nightJournal = midnight?.journal;
  if (bound && nightBound !== bound) errors.push("midnight attest bound does not match");
  if (block && nightBlock !== block) errors.push("midnight attest block does not match");
  if (journal && nightJournal !== journal) errors.push("midnight attest journal does not match");
  if (midnight?.contract != null) hex32(midnight.contract, "midnight contract", errors);
  if (midnight?.entryPoint != null && midnight.entryPoint !== "attest") {
    errors.push("midnight record is not an attest");
  }

  const ok = errors.length === 0;
  return {
    ok,
    errors,
    network: "preprod",
    recoverTx: tx,
    blockHash: block,
    keelDigest: keel,
    midnightBound: bound,
    journal,
    certificateHash: typeof mithril?.certificate_hash === "string" ? mithril.certificate_hash : null,
    depth,
    cardanoK: k,
    midnightContract: midnight?.contract ?? null,
    statement: ok
      ? "Recomputed journal matches the Mithril evidence and the Midnight attest. The Mithril file names the release-preprod genesis and a depth of at least k."
      : "Refused.",
    not: LIMITS,
  };
}
