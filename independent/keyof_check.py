#!/usr/bin/env python3
"""Independent second implementation of Q-VITRN keyOf and Option S account derivation.

Uses pysha3 for real Keccak-256 (not NIST SHA3). Matches published vectors-hybrid3.json
worked example. Does not use Compact, the prover, or a Midnight client.

primary Node checker: scripts/keyof.mjs
this file: second independent implementation for the Preview gate
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

try:
    import sha3
except ImportError:
    print("need pysha3", file=sys.stderr)
    raise SystemExit(2)

WORKED = "c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1"
WORD_25 = "545bd83f11ea144bbad616cbd6b3b7bdc1bce29111f4d03e2c9b894750ed57ea"
DOMAIN = "qvitrn-hybrid-key3"


def keccak256(data: bytes) -> bytes:
    k = sha3.keccak_256()
    k.update(data)
    return k.digest()


def pad(text: str) -> bytes:
    raw = text.encode()
    if len(raw) > 32:
        raise ValueError("pad overflow")
    return raw + bytes(32 - len(raw))


def key_of(contract: bytes, account: bytes, secret: bytes, domain: str = DOMAIN) -> bytes:
    if not (len(contract) == len(account) == len(secret) == 32):
        raise ValueError("each field is 32 bytes")
    return keccak256(pad(domain) + contract + account + secret)


def account_of(secret0: bytes) -> bytes:
    """Option S: accountSeed = keccak256(pad('qvitrn-account-seed4') || secret0)
    account = keccak256(pad('qvitrn-account4') || accountSeed)
    """
    if len(secret0) != 32:
        raise ValueError("secret0 must be 32 bytes")
    account_seed = keccak256(pad("qvitrn-account-seed4") + secret0)
    return keccak256(pad("qvitrn-account4") + account_seed)


def check() -> list[str]:
    failures = []
    contract = bytes.fromhex("11" * 32)
    account = pad("account-a")
    secret = bytes.fromhex("07" * 32)
    got = key_of(contract, account, secret).hex()
    if got != WORKED:
        failures.append(f"worked keyOf {got} != {WORKED}")

    word = keccak256((25).to_bytes(8, "little")).hex()
    if word != WORD_25:
        failures.append(f"wordOf(25) {word} != {WORD_25}")

    # Option S smoke: deterministic, different secret0 gives different account
    s0 = bytes.fromhex("11" * 32)
    s1 = bytes.fromhex("22" * 32)
    a0 = account_of(s0)
    a1 = account_of(s1)
    if a0 == a1:
        failures.append("Option S accountOf not distinguishing secrets")
    if len(a0) != 32:
        failures.append("Option S account not 32 bytes")

    return failures


def main() -> int:
    failures = check()
    vectors_path = Path(__file__).resolve().parent.parent / "checker" / "vectors-hybrid3.json"
    if vectors_path.exists():
        with open(vectors_path) as f:
            v = json.load(f)
        worked = v.get("worked_example", {})
        if worked.get("keyOf") == WORKED:
            print("vectors-hybrid3.json worked keyOf matches")
        else:
            failures.append("vectors file keyOf mismatch")
    else:
        print("vectors file not found (optional)")

    if failures:
        for f in failures:
            print("FAIL", f)
        return 1
    print("PASS independent keyOf + Option S structural checks")
    print(f"worked keyOf = {WORKED}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
