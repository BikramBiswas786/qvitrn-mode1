// Read-only acceptance check against the public Midnight Preview indexer:
// the two lookups the testers use. Sends no transaction. Usage: npm run check-live
const INDEXER = process.env.INDEXER_URL || "https://indexer.preview.midnight.network/api/v4/graphql";
const MODE1 = "f125cd8d14d0d13f43e779508ad74a026401c123f09e7493de87a94122a8561c";
const CASES = [
  { kind: "identifier", value: "0064fea128f190aa0a90b61a323eed3f1b8538604cf7a63eb881916bae0c2c1e3c",
    hash: "f956fff2225abdb2949af7e7b17abb0ada9818aa93a0e29dd7e01a0005cf8012", height: 395627, entryPoint: "spend" },
  { kind: "hash", value: "3a295c3d8a398e432a706bcb6aa805253c9280bb211734dfcaa88f1f9f15b5fb",
    hash: "3a295c3d8a398e432a706bcb6aa805253c9280bb211734dfcaa88f1f9f15b5fb", height: 395563, entryPoint: "register" },
];
let failed = 0;
for (const c of CASES) {
  const res = await fetch(INDEXER, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ query: "query($v: HexEncoded!) { transactions(offset: { " + c.kind + ": $v }) { hash block { height } contractActions { address ... on ContractCall { entryPoint } } } }", variables: { v: c.value } }) });
  const tx = (await res.json()).data?.transactions?.[0];
  const act = tx?.contractActions?.find((a) => a.address === MODE1);
  const ok = tx && tx.hash === c.hash && tx.block.height === c.height && act?.entryPoint === c.entryPoint;
  if (!ok) failed++;
  console.log((ok ? "ok   " : "FAIL ") + c.kind + " " + c.value.slice(0, 8) + "… -> hash " + (tx?.hash ?? "none") + " block " + (tx?.block?.height ?? "?") + " " + (act?.entryPoint ?? "?") + " on Mode 1");
}
process.exit(failed ? 1 : 0);
