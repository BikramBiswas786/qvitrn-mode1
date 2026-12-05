import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { check, keyOf, pad, WORKED } from "./keyof.mjs";

const vectors = JSON.parse(readFileSync(new URL("../checker/vectors-hybrid3.json", import.meta.url), "utf8"));
const w = vectors.worked_example;
const b = (h) => Uint8Array.from(Buffer.from(h, "hex"));

test("the JS checker passes every vector check", () => {
  assert.deepEqual(check(), []);
});

test("keyOf matches vectors-hybrid3.json", () => {
  assert.equal(Buffer.from(keyOf(b(w.contract), b(w.account), b(w.secret))).toString("hex"), w.keyOf);
  assert.equal(w.keyOf, WORKED);
  assert.equal(Buffer.from(pad("account-a")).toString("hex"), w.account);
});
