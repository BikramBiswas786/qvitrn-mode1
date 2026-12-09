// Resubmit one already-included hybrid-5 transaction to the Preview node.
// Prints only the public identifier, the computed extrinsic hash, and the
// node's rejection. Does not print the raw transaction.
import { writeFileSync } from "node:fs";
import { ApiPromise, WsProvider } from "@polkadot/api";

const INDEXER = process.env.INDEXER_URL || "https://indexer.preview.midnight.network/api/v4/graphql";
const RPC = process.env.RPC_URL || "wss://rpc.preview.midnight.network";
const CONTRACT = "8b6b569da070f3ce2709cf275eee1ea1c02fa88fc278495efcf9f6a83498759e";
const identifier = process.argv[2] || "0042e280492a81edc2042e944cff22df584ebe83dac9a5b2c8d2df038a7e6ab055";
if (!/^[0-9a-f]{64}([0-9a-f]{2})?$/.test(identifier)) {
  console.error("identifier must be 64 hex characters");
  process.exit(2);
}

async function graphql(query, variables) {
  const response = await fetch(INDEXER, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const body = await response.json();
  if (body.errors) throw new Error(body.errors.map((error) => error.message).join("; "));
  return body.data;
}

const data = await graphql(
  `query($i: HexEncoded!) {
    transactions(offset: { identifier: $i }) {
      hash
      raw
      block { height }
      contractActions { __typename address ... on ContractCall { entryPoint } }
      ... on RegularTransaction { identifiers transactionResult { status } }
    }
  }`,
  { i: identifier },
);
const tx = data?.transactions?.[0];
if (!tx?.raw) {
  console.error("indexer has no raw transaction for that identifier");
  process.exit(1);
}
const onContract = (tx.contractActions ?? []).some((action) => action.address === CONTRACT);
if (!onContract) {
  console.error("that transaction does not call the hybrid-5 contract");
  process.exit(1);
}

const provider = new WsProvider(RPC, 2000);
const api = await ApiPromise.create({ provider, noInitWarn: true });
const chain = (await api.rpc.system.chain()).toString();
const extrinsic = api.tx.midnight.sendMnTransaction(`0x${tx.raw}`);
const extrinsicHash = extrinsic.hash.toHex();
let rejection = null;
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("node did not answer")), 30000);
    extrinsic.send((result) => {
      if (result.status.isInvalid || result.status.isFinalized || result.status.isInBlock || result.status.isDropped) {
        clearTimeout(timer);
        resolve(result.status.type);
      }
    }).catch((error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
} catch (error) {
  rejection = {
    code: error?.code ?? null,
    data: typeof error?.data === "string" ? error.data : null,
    message: typeof error?.message === "string" ? error.message.split("\n")[0].slice(0, 240) : "rejected",
  };
}
await api.disconnect();

const publicResult = {
  network: chain,
  contract: CONTRACT,
  identifier,
  indexerHash: tx.hash,
  includedStatus: tx.transactionResult?.status ?? null,
  block: tx.block?.height ?? null,
  entryPoint: (tx.contractActions ?? []).find((action) => action.entryPoint)?.entryPoint ?? null,
  extrinsicHash,
  rejection,
  chainResult: false,
};
const out = process.argv[3];
if (out) writeFileSync(out, `${JSON.stringify(publicResult, null, 2)}\n`);
console.log(JSON.stringify(publicResult));
if (!rejection) process.exit(1);
