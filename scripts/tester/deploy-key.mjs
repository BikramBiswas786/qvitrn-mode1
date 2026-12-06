// The deploy key of a fresh tester contract is the only thing that can lock its maintenance
// authority, and it exists only in the deploying process. So, BEFORE the lock step:
//   1. seal it (PBKDF2-SHA-256 + AES-256-GCM, same scheme as the custody backups) under the run passphrase;
//   2. write it 0600 into the contract's custody folder as `deploy-key.backup.json`, which matches the
//      sealed-file patterns the workflow uploads (`tester-custody-sealed`, `tester-deploy-key-sealed`);
//   3. read it back and decrypt it; refuse to continue to the lock if any of that fails.
// The plaintext is never written into the custody folder. The local plaintext copy in the tester file is removed
// after the lock by the caller. The sealed file is deleted locally only after the indexer shows length 0.
import { readFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { openText, sealText } from "../../src/mode1/backup.ts";
import { committeeLength } from "../evidence-labels.mjs";
import { accountFile, custodyDir, writePrivate } from "../../src/mode1/custody.ts";

export const DEPLOY_KEY_ACCOUNT = "deploy-key";
export const contractCustodyDir = (address) => join(custodyDir(), address.slice(0, 16));
export const sealedDeployKeyPath = (address, dir = contractCustodyDir(address)) => accountFile(dir, DEPLOY_KEY_ACCOUNT, "backup");

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export async function sealDeployKey({ address, signingKey, passphrase, dir = contractCustodyDir(address) }) {
  if (!signingKey || typeof signingKey.tag !== "string" || typeof signingKey.value !== "string") {
    throw new Error("REFUSED: no deploy key to seal. Not locking, not issuing.");
  }
  const path = sealedDeployKeyPath(address, dir);
  try {
    const sealed = await sealText(JSON.stringify({ address, key: signingKey }), passphrase);
    await writePrivate(path, Buffer.from(sealed, "utf8"));
    const reread = await readFile(path, "utf8");
    const opened = JSON.parse(await openText(reread, passphrase));
    if (reread !== sealed || opened.address !== address || !same(opened.key, signingKey)) throw new Error("mismatch");
    if ((await stat(path)).mode & 0o077) throw new Error("mode");
    if (reread.includes(signingKey.value)) throw new Error("plaintext");
  } catch {
    throw new Error("REFUSED: the sealed deploy key did not write and decrypt back. Not locking, not issuing.");
  }
  return path;
}

export async function loadSealedDeployKey({ address, passphrase, dir = contractCustodyDir(address) }) {
  const path = sealedDeployKeyPath(address, dir);
  let file;
  try {
    file = await readFile(path, "utf8");
  } catch {
    throw new Error(`REFUSED: no sealed deploy key for ${address.slice(0, 8)}… in ${dir}. Nothing was sent.`);
  }
  let opened;
  try {
    opened = JSON.parse(await openText(file, passphrase));
  } catch {
    throw new Error("REFUSED: the passphrase did not open the sealed deploy key. Nothing was sent.");
  }
  if (opened.address !== address) throw new Error("REFUSED: the sealed deploy key belongs to another contract. Nothing was sent.");
  return opened.key;
}

export async function removeSealedDeployKey(address, dir = contractCustodyDir(address)) {
  await rm(sealedDeployKeyPath(address, dir), { force: true });
}

/** Keeps an existing sealed file that decrypts; otherwise seals `signingKey`. Refuses if neither works. */
export async function ensureSealedDeployKey({ address, signingKey, passphrase, dir = contractCustodyDir(address) }) {
  try {
    return await loadSealedDeployKey({ address, passphrase, dir });
  } catch {
    await sealDeployKey({ address, signingKey, passphrase, dir });
    return signingKey;
  }
}

/**
 * Seal (if not already sealed and verified) -> lock -> delete the sealed copy only when `lock` resolved.
 * `lock(signingKey)` must resolve only after the indexer showed committee length 0.
 * A throwing `lock` leaves the sealed file in place.
 */
export async function sealThenLock({ address, signingKey, passphrase, lock, dir = contractCustodyDir(address) }) {
  const key = await ensureSealedDeployKey({ address, signingKey, passphrase, dir });
  const result = await lock(key);
  await removeSealedDeployKey(address, dir);
  return result;
}

/** Re-run cleanup: once the indexer shows committee length 0, the local sealed deploy key is not needed. */
export async function removeSealedIfLocked(address, authority, dir = contractCustodyDir(address)) {
  if (committeeLength(authority) !== 0) return false;
  const path = sealedDeployKeyPath(address, dir);
  const had = await stat(path).then(() => true, () => false);
  await removeSealedDeployKey(address, dir);
  return had;
}
