#!/bin/sh
# Compile only the named circuits. Does not edit contract source.
# Usage: compile-circuits.sh source.compact out-dir circuit [circuit...]
set -eu
cd "$(dirname "$0")/../.."
SRC=$1
OUT=$2
shift 2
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
if [ "${1:-}" = "ALL" ]; then
  set --
  for z in "$OUT"/zkir/*.zkir; do
    [ -f "$z" ] || continue
    set -- "$@" "$(basename "$z" .zkir)"
  done
fi
for circuit in "$@"; do
  test -f "$OUT/zkir/$circuit.zkir"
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
