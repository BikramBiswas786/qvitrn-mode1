#!/bin/sh
# Compile proving keys one circuit at a time and keep the .bzkir the proof server reads.
# Usage: compile-keys.sh [source.compact] [out-dir]
set -eu
cd "$(dirname "$0")/../.."
SRC=${1:-contracts/qvitrn-hybrid-7.compact}
OUT=${2:-managed/hybrid7}
mkdir -p "$OUT"
compact compile --skip-zk "$SRC" "$OUT"
ZKIR=${ZKIR:-}
if [ -z "$ZKIR" ]; then
  for cand in \
    "$HOME/.compact/versions/0.37.0/x86_64-unknown-linux-musl/zkir-v3" \
    /root/.compact/versions/0.37.0/x86_64-unknown-linux-musl/zkir-v3
  do
    if [ -x "$cand" ]; then ZKIR=$cand; break; fi
  done
fi
if [ -z "$ZKIR" ]; then ZKIR=$(command -v zkir-v3); fi
mkdir -p "$OUT/keys" "$OUT/zkir"
for circuit in register exit spend; do
  tmp=$(mktemp -d)
  mkdir -p "$tmp/zkir" "$tmp/keys"
  cp "$OUT/zkir/$circuit.zkir" "$tmp/zkir/"
  echo "compiling $circuit"
  "$ZKIR" compile-many "$tmp/zkir" "$tmp/keys"
  cp "$tmp/keys/$circuit.prover" "$tmp/keys/$circuit.verifier" "$OUT/keys/"
  cp "$tmp/zkir/$circuit.bzkir" "$OUT/zkir/"
  rm -rf "$tmp"
  echo "$circuit keys and bzkir written"
done
echo "ready in $OUT"
