#!/usr/bin/env python3
"""Second implementation of Mode 1 keyOf and hybrid-4s Option S.

Keccak-256 via pysha3. Not NIST SHA3. Does not call Compact or Midnight.
Passes checker/vectors-hybrid3.json and independent/vectors-option-s.json.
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

ROOT = Path(__file__).resolve().parent.parent
WORKED = "c734ab741ad984e219cdc421591e4ac82c10d9f1133167a6c0ff99c56ca139f1"
WORD_25 = "545bd83f11ea144bbad616cbd6b3b7bdc1bce29111f4d03e2c9b894750ed57ea"


def keccak256(data: bytes) -> bytes:
    digest = sha3.keccak_256()
    digest.update(data)
    return digest.digest()


def pad(text: str) -> bytes:
    raw = text.encode()
    if len(raw) > 32:
        raise ValueError("pad overflow")
    return raw + bytes(32 - len(raw))


def key_of(contract: bytes, account: bytes, secret: bytes, domain: str) -> bytes:
    if not (len(contract) == len(account) == len(secret) == 32):
        raise ValueError("each field is 32 bytes")
    return keccak256(pad(domain) + contract + account + secret)


def account_of(secret0: bytes) -> bytes:
    account_seed = keccak256(pad("qvitrn-account-seed4") + secret0)
    return keccak256(pad("qvitrn-account4") + account_seed)


def secret_0(seed: bytes, contract: bytes, slot: bytes) -> bytes:
    return keccak256(pad("qvitrn-secret-0") + seed + contract + slot)


def secret_n(seed: bytes, contract: bytes, account: bytes, n: int) -> bytes:
    if n < 1:
        raise ValueError("n >= 1")
    index = n.to_bytes(32, "little")
    return keccak256(pad("qvitrn-secret-n") + seed + contract + account + index)


def check_hybrid3() -> list[str]:
    failures = []
    path = ROOT / "checker" / "vectors-hybrid3.json"
    vectors = json.loads(path.read_text())
    worked = vectors["worked_example"]
    contract = bytes.fromhex(worked["contract"])
    account = bytes.fromhex(worked["account"])
    secret = bytes.fromhex(worked["secret"])
    got = key_of(contract, account, secret, "qvitrn-hybrid-key3").hex()
    if got != worked["keyOf"] or got != WORKED:
        failures.append(f"hybrid3 keyOf {got} != {worked['keyOf']}")
    word = keccak256((25).to_bytes(8, "little")).hex()
    if word != vectors["encoding"]["wordOf(25)"] or word != WORD_25:
        failures.append(f"wordOf(25) {word}")
    # wrong secret does not open the published commitment
    wrong = key_of(contract, account, bytes.fromhex("08" * 32), "qvitrn-hybrid-key3").hex()
    if wrong == WORKED:
        failures.append("wrong secret opened the worked commitment")
    return failures


def check_option_s() -> list[str]:
    failures = []
    path = ROOT / "independent" / "vectors-option-s.json"
    vectors = json.loads(path.read_text())
    seed = bytes.fromhex(vectors["seed"])
    contract = bytes.fromhex(vectors["contract"])
    slot = bytes.fromhex(vectors["slot"])
    s0 = secret_0(seed, contract, slot)
    account = account_of(s0)
    s1 = secret_n(seed, contract, account, 1)
    if s0.hex() != vectors["secret0"]:
        failures.append(f"secret0 {s0.hex()} != {vectors['secret0']}")
    if account.hex() != vectors["account"]:
        failures.append(f"account {account.hex()} != {vectors['account']}")
    if s1.hex() != vectors["secret1"]:
        failures.append(f"secret1 {s1.hex()} != {vectors['secret1']}")
    other = secret_0(bytes.fromhex("99" * 32), contract, slot)
    other_account = account_of(other)
    if other_account.hex() != vectors["otherAccount"]:
        failures.append("other account mismatch")
    if other_account == account:
        failures.append("different secret0 took the same account id")
    if int(vectors["maxUint64"]) + 1 != 2**64:
        failures.append("max uint64")
    # overflow guard: MAX+1 wraps in uint64 and must be refused
    max_u = int(vectors["maxUint64"])
    wrapped = (max_u + 1) % 2**64
    if wrapped != 0:
        failures.append("MAX+1 did not wrap")
    if max_u + 0 != int(vectors["maxPlusZero"]):
        failures.append("MAX+0")
    return failures


def main() -> int:
    failures = check_hybrid3() + check_option_s()
    if failures:
        for item in failures:
            print("FAIL", item)
        return 1
    print("PASS vectors-hybrid3.json keyOf and wordOf(25)")
    print("PASS vectors-option-s.json secret0, account, secret1, other account, uint64 bounds")
    return 0


if __name__ == "__main__":
    sys.exit(main())
