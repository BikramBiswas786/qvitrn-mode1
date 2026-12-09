#!/bin/sh
# Compile hybrid-7 proving keys one circuit at a time.
# A single compact compile of all three circuits is killed on a 4 GB machine.
# Register fits. Exit and spend need more RAM; this script still runs them
# separately so a larger machine can finish without a code change.
set -eu
cd "$(dirname "$0")/../.."
OUT=managed/hybrid7
mkdir -p "$OUT"
compact compile --skip-zk contracts/qvitrn-hybrid-7.compact "$OUT"
ZKIR=/root/.compact/versions/0.37.0/x86_64-unknown-linux-musl/zkir-v3
if [ ! -x "$ZKIR" ]; then
  ZKIR=$(command -v zkir-v3)
fi
mkdir -p "$OUT/keys"
for circuit in register exit spend; do
  tmp=$(mktemp -d)
  mkdir -p "$tmp/zkir" "$tmp/keys"
  cp "$OUT/zkir/$circuit.zkir" "$tmp/zkir/"
  echo "compiling $circuit"
  "$ZKIR" compile-many "$tmp/zkir" "$tmp/keys"
  cp "$tmp/keys/$circuit.prover" "$tmp/keys/$circuit.verifier" "$OUT/keys/"
  rm -rf "$tmp"
  echo "$circuit keys written"
done
echo "hybrid-7 keys ready in $OUT/keys"
