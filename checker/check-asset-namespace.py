#!/usr/bin/env python3
"""Independent asset-namespace checker for qvitrn-fungible-1.

Encoding matches Compact pad(32, text) and keccak256 of a 3-vector:
  domain || profile || name
Does not use the prove runner, Compact, or a Midnight client.
"""

from __future__ import annotations

import sys

try:
    from Crypto.Hash import keccak
except ImportError:
    sys.stderr.write("need pycryptodome: pip install -r checker/requirements.txt\n")
    raise SystemExit(2)


ALPHA = "b3e928ed0a5904869c0731c7eec18332e19777df1e79d05875efb1a2a0154f63"
BETA = "cb095b91499d00316af5fdfe8caccf48b2b2f4072dd39679626c487edde0f995"
OTHER_PROFILE = "085ec57997478d2f10c0d1f433e4696df46471f10de297c606655a72f8305dd1"


def keccak256(data: bytes) -> bytes:
    digest = keccak.new(digest_bits=256)
    digest.update(data)
    return digest.digest()


def pad(text: str) -> bytes:
    raw = text.encode()
    if len(raw) > 32:
        raise ValueError("pad overflow")
    return raw + bytes(32 - len(raw))


def asset_id(profile: str, name: str) -> bytes:
    return keccak256(pad("qvitrn-fungible-1-asset") + pad(profile) + pad(name))


def check() -> list[str]:
    failures: list[str] = []
    alpha = asset_id("qvitrn-fungible-1", "alpha")
    beta = asset_id("qvitrn-fungible-1", "beta")
    other = asset_id("qvitrn-token-1", "alpha")
    if alpha.hex() != ALPHA:
        failures.append(f"alpha {alpha.hex()} != {ALPHA}")
    if beta.hex() != BETA:
        failures.append(f"beta {beta.hex()} != {BETA}")
    if other.hex() != OTHER_PROFILE:
        failures.append(f"other profile {other.hex()} != {OTHER_PROFILE}")
    if alpha == beta:
        failures.append("two asset names collided")
    if alpha == other:
        failures.append("two profiles collided")
    if asset_id("qvitrn-fungible-1", "") == alpha:
        failures.append("empty asset name collided with alpha")
    return failures


def main() -> int:
    failures = check()
    if failures:
        for line in failures:
            print("FAIL", line)
        return 1
    print("ok", ALPHA)
    print("refused colliding asset name")
    print("refused colliding profile")
    print("refused empty asset name")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
