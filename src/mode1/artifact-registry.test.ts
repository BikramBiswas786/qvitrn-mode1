import assert from "node:assert/strict";
import test from "node:test";
import { pickArtifacts, warnAuthority, type ArtifactRecord } from "./artifact-registry.ts";

const oldHash = "ab".repeat(32);
const newHash = "cd".repeat(32);
const registry: ArtifactRecord[] = [
  { verifierKeySha256: oldHash, profileId: "hybrid-7", status: "legacy", artifactSha256: "11".repeat(32) },
  { verifierKeySha256: newHash, profileId: "hybrid-7", status: "active", artifactSha256: "22".repeat(32) },
];

test("the client follows a verifier-key hash with no extra choice", () => {
  assert.equal(pickArtifacts(registry, newHash).artifactSha256, "22".repeat(32));
  assert.equal(pickArtifacts(registry, oldHash).status, "legacy");
});

test("an unknown or refused hash stops", () => {
  assert.throws(() => pickArtifacts(registry, "ee".repeat(32)), /not in the artifact registry/);
  const refused = registry.map((row) => (row.verifierKeySha256 === newHash ? { ...row, status: "refused" as const } : row));
  assert.throws(() => pickArtifacts(refused, newHash), /refused/);
});

test("one-key, two-of-two, and immutable authorities warn", () => {
  assert.match(warnAuthority({ length: 1, threshold: 1 }) ?? "", /One committee key/);
  assert.match(warnAuthority({ length: 2, threshold: 2 }) ?? "", /2-of-2/);
  assert.match(warnAuthority({ length: 3, threshold: 2, immutable: true }) ?? "", /cannot be re-keyed/);
  assert.equal(warnAuthority({ length: 3, threshold: 2 }), null);
});
