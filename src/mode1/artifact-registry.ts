export type ArtifactStatus = "active" | "legacy" | "refused";

export type ArtifactRecord = {
  verifierKeySha256: string;
  profileId: string;
  status: ArtifactStatus;
  artifactSha256: string;
};

export type AuthorityShape = {
  length: number;
  threshold: number;
  immutable?: boolean;
};

const HEX64 = /^[0-9a-f]{64}$/;

export function warnAuthority(authority: AuthorityShape): string | null {
  if (authority.immutable) return "This contract cannot be re-keyed.";
  if (authority.length === 1) return "One committee key can replace the verifier keys alone.";
  if (authority.length === 2 && authority.threshold === 2) return "A 2-of-2 committee stalls if either key is lost.";
  return null;
}

export function pickArtifacts(registry: ArtifactRecord[], verifierKeySha256: string): ArtifactRecord {
  if (!HEX64.test(verifierKeySha256)) throw new Error("REFUSED: verifier-key hash is not 32 bytes");
  const found = registry.find((row) => row.verifierKeySha256 === verifierKeySha256);
  if (!found) throw new Error("REFUSED: verifier-key hash is not in the artifact registry");
  if (found.status === "refused") throw new Error("REFUSED: this verifier-key hash is refused");
  if (!HEX64.test(found.artifactSha256)) throw new Error("REFUSED: artifact hash is not 32 bytes");
  return found;
}
