const INDEXER = "https://indexer.preview.midnight.network/api/v4/graphql";
const BOOK = {
  address: "8d15ef411a2824bb37010c69198bb32af60508b92dfc635edd182ef80faf8a0a",
  stateHash: "4d353d7c9a9aec3569d2677034c232372e0168b264fb029aed1abb0ed5abc705",
  officerA: "account-a",
  officerB: "account-b",
  compliance: "compliance",
  cap: "100",
  issued: "1",
  remaining: "99",
  holders: [
    { name: "account-a", balance: "1", allowed: true },
    { name: "compliance", balance: "0", allowed: true },
    { name: "account-user", balance: "0", allowed: true },
    { name: "account-b", balance: "0", allowed: true },
  ],
};
async function sha256Hex(hexText) {
  const bytes = new Uint8Array(hexText.match(/.{2}/g).map((pair) => parseInt(pair, 16)));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
fetch(INDEXER, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    query: "query($a: HexEncoded!) { contract(address: $a) { state maintenanceAuthority { committee { kind } } } }",
    variables: { a: BOOK.address },
  }),
}).then((response) => response.json()).then(async (body) => {
  const contract = body.data && body.data.contract;
  if (!contract || !contract.state) throw new Error("Grade 2 did not answer.");
  const committee = contract.maintenanceAuthority && contract.maintenanceAuthority.committee ? contract.maintenanceAuthority.committee.length : "?";
  const hash = await sha256Hex(contract.state);
  document.getElementById("roles").textContent = "Mint needs " + BOOK.officerA + " and " + BOOK.officerB + ". The list is changed by " + BOOK.compliance + ". Committee length " + committee + ".";
  if (hash !== BOOK.stateHash) {
    document.getElementById("sampleStatus").textContent = "The contract state changed. These figures are no longer current.";
    return;
  }
  document.getElementById("issued").textContent = BOOK.issued;
  document.getElementById("cap").textContent = BOOK.cap;
  document.getElementById("left").textContent = BOOK.remaining;
  document.getElementById("holders").innerHTML = BOOK.holders.map((holder) => "<p>" + holder.name + " · " + holder.balance + " SHARE" + (holder.allowed ? "" : " · not on the list") + "</p>").join("");
  document.getElementById("bookAddress").textContent = BOOK.address;
  document.getElementById("sampleStatus").innerHTML = '<span class="ok">Live Grade 2. Same state. Not a new token.</span>';
}).catch((error) => {
  document.getElementById("sampleStatus").textContent = error.message;
});
