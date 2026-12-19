import assert from "node:assert/strict";
import { bytesToHex, journalOf, keyOf, midnightBound, mode1IssueIntent, pad, receiptV1, wordOf } from "./index.js";

const contract = Uint8Array.from(Buffer.from("11".repeat(32), "hex"));
const account = pad("account-a");
const secret = Uint8Array.from(Buffer.from("07".repeat(32), "hex"));
assert.equal(bytesToHex(keyOf(contract, account, secret)), "c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1");
assert.equal(bytesToHex(wordOf(25)), "545bd83f11ea144bbad616cbd6b3b7bdc1bce29111f4d03e2c9b894750ed57ea");
const nextKey = Uint8Array.from(Buffer.from("22".repeat(32), "hex"));
assert.equal(
  bytesToHex(mode1IssueIntent(contract, account, 25, nextKey)),
  "9f89be7b2ded2fa22c6a7d2891141a77315828f4b1d10e30c72fe40df445b72a",
);
const bound = bytesToHex(midnightBound(
  "6a952eb45a1c2ed0fccabaf78b1cd9fbbf77f6c07c3cd2101eb3e201",
  "faaffac2408b90269b4b997cbaefc5e255271aa2a376858d9242cc0c318f260f",
));
assert.equal(bound, "08a36527c0e57804c42e126e2a9bffddb0379e0058898277e8bf3bd99d400fe4");
assert.equal(
  bytesToHex(journalOf(bound, "56414fd37866632c0256d92585fc0cb80cc0c405d164da43e05bbe97d4a14d4c")),
  "f503313edda9a1a55261a4e9df78b859fc2be4c3643ed6a78b731d0c6bd4000e",
);
const receipt = receiptV1({
  sourceChain: { recover: "02b499a7" },
  bridgeBinding: { midnightBound: bound },
  targetChain: { intentWord9Data: bound, submitted: false },
});
assert.equal(receipt.schema, "receipt-v1");
assert.throws(() => receiptV1({ sourceChain: {}, bridgeBinding: { midnightBound: bound }, targetChain: { intentWord9Data: "00" } }));
console.log(JSON.stringify({ ok: true, bound }));
