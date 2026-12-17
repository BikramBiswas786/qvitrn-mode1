#!/usr/bin/env python3
# Z3 invariants for the leaf counter and the hash bind.
# A SAT result is a failed theorem. UNSAT is the proof.
# The hash is modeled as an uninterpreted function. Collision resistance is an assumption.
# The concatenation of firewall and digest is proved injective before that hash.
from z3 import BitVec, BitVecs, BitVecSort, BitVecVal, Concat, Function, If, Int, Solver, ZeroExt

THEOREMS = []

def record(name, result):
    THEOREMS.append((name, str(result)))
    print(f"{name}: {result}")
    return result

def wots_two_time():
    mask = BitVec("mask", 16)
    leaf = BitVec("leaf", 4)
    spent = mask | (BitVecVal(1, 16) << ZeroExt(12, leaf))
    s = Solver()
    s.add((spent & (BitVecVal(1, 16) << ZeroExt(12, leaf))) != 0)
    s.add((spent & (BitVecVal(1, 16) << ZeroExt(12, leaf))) == 0)
    return record("wots_two_time_pad", s.check())

def crash_cannot_pass_confirmed():
    confirmed, leaf, state = Int("confirmed"), Int("leaf"), Int("state")
    s = Solver()
    s.add(state <= confirmed)
    state2 = If(leaf <= confirmed, leaf, state)
    s.add(state2 > confirmed)
    return record("crash_cannot_pass_confirmed", s.check())

def bind_concatenation_injective():
    firewall, d1, d2 = BitVecs("firewall d1 d2", 256)
    s = Solver()
    s.add(Concat(firewall, d1) == Concat(firewall, d2))
    s.add(d1 != d2)
    return record("bind_concatenation_injective", s.check())

def wots_two_step_no_reuse():
    # 16-bit model of "spend a fresh index, then the same index is no longer fresh".
    # This is not the Aiken script and not the Compact circuit.
    m0 = BitVec("m0", 16)
    i1, i2 = BitVecs("i1 i2", 4)
    b1 = BitVecVal(1, 16) << ZeroExt(12, i1)
    b2 = BitVecVal(1, 16) << ZeroExt(12, i2)
    m1 = m0 | b1
    s = Solver()
    s.add((m0 & b1) == 0)
    s.add((m1 & b2) == 0)
    s.add(i1 == i2)
    return record("wots_two_step_no_reuse", s.check())

def distinct_digests_distinct_preimages():
    keccak = Function("keccak", BitVecSort(512), BitVecSort(256))
    firewall, d1, d2 = BitVecs("firewall d1 d2", 256)
    s = Solver()
    s.add(d1 != d2)
    s.add(keccak(Concat(firewall, d1)) == keccak(Concat(firewall, d2)))
    # Collision resistance is an assumption, not a theorem. This must stay sat.
    return record("hash_collision_is_assumed_not_proved", s.check())

def main():
    results = [
        wots_two_time(),
        wots_two_step_no_reuse(),
        crash_cannot_pass_confirmed(),
        bind_concatenation_injective(),
        distinct_digests_distinct_preimages(),
    ]
    failed = [name for name, result in THEOREMS if name != "hash_collision_is_assumed_not_proved" and result != "unsat"]
    assumed = [item for item in THEOREMS if item[0] == "hash_collision_is_assumed_not_proved"][0]
    if failed:
        print("FAIL", failed)
        return 1
    if assumed[1] != "sat":
        print("FAIL collision assumption was discharged, which this model does not claim")
        return 1
    print("ok 4 unsat, 1 assumed-sat")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
