#!/bin/sh
set -eu
cd "$(dirname "$0")"
python3 ratchet_invariants.py
if command -v tamarin-prover >/dev/null 2>&1; then
  tamarin-prover --prove quantum_migration_shield.spthy
else
  echo "tamarin-prover not installed; theory is source only"
fi
