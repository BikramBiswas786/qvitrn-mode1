import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  currentSecret,
  generateNextSecret,
  pendingSecret,
  prepareSpendCustody,
  settleSpendCustody,
  storeCurrentSecret,
  restoreFromSealed,
} from "./custody.ts";

// Stand-in for keyOf(contract, account, secret); the custody layer only compares hex strings.
const keyOf = (secret: Uint8Array) => createHash("sha256").update(secret).digest("hex");
const hex = (bytes: Uint8Array | null) => (bytes ? Buffer.from(bytes).toString("hex") : null);

async function withDir(run: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), "qvitrn-pending-"));
  const saved = process.env.QVITRN_KEYCHAIN;
  process.env.QVITRN_KEYCHAIN = "/nonexistent/no-keychain";
  try {
    await run(dir);
  } finally {
    if (saved === undefined) delete process.env.QVITRN_KEYCHAIN;
    else process.env.QVITRN_KEYCHAIN = saved;
    await rm(dir, { recursive: true, force: true });
  }
}

test("old bug: a second prepare before the chain accepts must not overwrite the pending next secret", async () => {
  await withDir(async (dir) => {
    const first = generateNextSecret();
    const second = generateNextSecret();
    const a = await prepareSpendCustody({ account: "w1", passphrase: "desktop-user", next: first, dir });
    assert.equal(a.ok, true);
    const backupBefore = await readFile(join(dir, "w1.backup.json"));
    const successorBefore = await readFile(join(dir, "w1.successor"));
    // The proof for `first` may already be in flight. A retry, a crash-restart or a second
    // click calls prepare again. Before the fix this replaced `first` with `second`.
    const b = await prepareSpendCustody({ account: "w1", passphrase: "desktop-user", next: second, dir });
    assert.equal(b.ok, true);
    assert.equal(b.ok && b.reused, true);
    assert.equal(hex(await pendingSecret("w1", dir)), hex(first));
    assert.equal((await readFile(join(dir, "w1.secret"), "utf8")).trim(), hex(first));
    assert.deepEqual(await readFile(join(dir, "w1.backup.json")), backupBefore);
    assert.deepEqual(await readFile(join(dir, "w1.successor")), successorBefore);
  });
});

test("the pending secret is promoted only when the indexer shows keyOf(pending)", async () => {
  await withDir(async (dir) => {
    const opening = generateNextSecret();
    assert.deepEqual(await storeCurrentSecret({ account: "w2", secret: opening, passphrase: "desktop-user", dir }), { ok: true });
    const next = generateNextSecret();
    assert.equal((await prepareSpendCustody({ account: "w2", passphrase: "desktop-user", next, dir })).ok, true);

    const notYet = await settleSpendCustody({ account: "w2", chainKey: keyOf(opening), keyOf, dir });
    assert.equal(notYet.settled, false);
    assert.equal(hex(await pendingSecret("w2", dir)), hex(next));
    assert.equal(hex(await currentSecret("w2", dir)), hex(opening));

    const unknown = await settleSpendCustody({ account: "w2", chainKey: null, keyOf, dir });
    assert.equal(unknown.settled, false);
    assert.equal(hex(await pendingSecret("w2", dir)), hex(next));

    const done = await settleSpendCustody({ account: "w2", chainKey: keyOf(next), keyOf, dir });
    assert.equal(done.settled, true);
    assert.equal(hex(await currentSecret("w2", dir)), hex(next));
    assert.equal(await pendingSecret("w2", dir), null);

    // Only now may a new pending secret be cut.
    const after = await prepareSpendCustody({ account: "w2", passphrase: "desktop-user", dir });
    assert.equal(after.ok && !after.reused, true);
    const fresh = await pendingSecret("w2", dir);
    assert.notEqual(hex(fresh), hex(next));
    assert.equal(hex(await currentSecret("w2", dir)), hex(next));
  });
});

test("a pending record that does not verify is refused, never replaced", async () => {
  await withDir(async (dir) => {
    const first = generateNextSecret();
    assert.equal((await prepareSpendCustody({ account: "w3", passphrase: "desktop-user", next: first, dir })).ok, true);
    await writeFile(join(dir, "w3.receipt.json"), "{not json", { mode: 0o600 });
    const again = await prepareSpendCustody({ account: "w3", passphrase: "desktop-user", dir });
    assert.equal(again.ok, false);
    assert.equal((await readFile(join(dir, "w3.secret"), "utf8")).trim(), hex(first));
  });
});

test("a pending secret file without a receipt is refused, never replaced", async () => {
  await withDir(async (dir) => {
    const stray = hex(generateNextSecret())!;
    await writeFile(join(dir, "w4.secret"), stray, { mode: 0o600 });
    const gate = await prepareSpendCustody({ account: "w4", passphrase: "desktop-user", dir });
    assert.equal(gate.ok, false);
    assert.equal((await readFile(join(dir, "w4.secret"), "utf8")).trim(), stray);
  });
});

test("the opening secret is stored with read-back and a sealed backup, and is never replaced", async () => {
  await withDir(async (dir) => {
    const opening = generateNextSecret();
    assert.deepEqual(await storeCurrentSecret({ account: "w5", secret: opening, passphrase: "desktop-user", dir }), { ok: true });
    const raw = await readFile(join(dir, "w5.current-backup.json"), "utf8");
    assert.equal(raw.includes(hex(opening)!), false);
    const other = await storeCurrentSecret({ account: "w5", secret: generateNextSecret(), passphrase: "desktop-user", dir });
    assert.equal(other.ok, false);
    assert.equal(hex(await currentSecret("w5", dir)), hex(opening));
    assert.equal((await storeCurrentSecret({ account: "w6", secret: opening, passphrase: "short", dir })).ok, false);
  });
});

test("sealed-only copies (no plaintext) restore both the current and the pending secret", async () => {
  await withDir(async (dir) => {
    const opening = generateNextSecret();
    const next = generateNextSecret();
    assert.deepEqual(await storeCurrentSecret({ account: "w7", secret: opening, passphrase: "desktop-user", dir }), { ok: true });
    assert.equal((await prepareSpendCustody({ account: "w7", passphrase: "desktop-user", next, dir })).ok, true);
    const sealedDir = await mkdtemp(join(tmpdir(), "qvitrn-sealed-"));
    const target = await mkdtemp(join(tmpdir(), "qvitrn-restore-"));
    try {
      for (const f of ["w7.current-backup.json", "w7.backup.json", "w7.receipt.json"]) {
        await writeFile(join(sealedDir, f), await readFile(join(dir, f)), { mode: 0o600 });
      }
      const wrong = await restoreFromSealed({ account: "w7", sealedDir, passphrase: "not-the-one", dir: target });
      assert.equal(wrong.ok, false);
      const target2 = await mkdtemp(join(tmpdir(), "qvitrn-restore-"));
      const restored = await restoreFromSealed({ account: "w7", sealedDir, passphrase: "desktop-user", dir: target2 });
      assert.deepEqual([restored.ok, restored.current, restored.pending], [true, true, true], restored.reason);
      assert.equal(hex(await currentSecret("w7", target2)), hex(opening));
      assert.equal(hex(await pendingSecret("w7", target2)), hex(next));
      const again = await restoreFromSealed({ account: "w7", sealedDir, passphrase: "desktop-user", dir: target2 });
      assert.equal(again.ok, false);
      await rm(target2, { recursive: true, force: true });
    } finally {
      await rm(sealedDir, { recursive: true, force: true });
      await rm(target, { recursive: true, force: true });
    }
  });
});

test("custody refuses dummy secrets before storing anything", async () => {
  await withDir(async (dir) => {
    for (const dummy of [Buffer.alloc(32, 7), Buffer.alloc(32, 0xab), Buffer.from(Array.from({ length: 32 }, (_, i) => i))]) {
      const next = await prepareSpendCustody({ account: "w8", passphrase: "desktop-user", next: dummy, dir });
      assert.equal(next.ok, false);
      assert.equal(JSON.stringify(next).includes(hex(dummy)!), false);
      const cur = await storeCurrentSecret({ account: "w8", secret: dummy, passphrase: "desktop-user", dir });
      assert.equal(cur.ok, false);
    }
    assert.equal(await currentSecret("w8", dir), null);
    assert.equal(await pendingSecret("w8", dir), null);
  });
});
