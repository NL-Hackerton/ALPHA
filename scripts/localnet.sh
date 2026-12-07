#!/usr/bin/env bash
# Starts a fresh local validator with the alpha program preloaded at its
# fixed program id. The ledger lives in test-ledger/ (ignored by git) and is
# reset on every start, so run `pnpm setup:localnet` again afterwards.
set -euo pipefail

export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROGRAM_ID="AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen"
PROGRAM_SO="$ROOT/target/deploy/alpha.so"

if [ ! -f "$PROGRAM_SO" ]; then
  echo "missing $PROGRAM_SO: run 'anchor build' first" >&2
  exit 1
fi

exec solana-test-validator \
  --reset \
  --ledger "$ROOT/test-ledger" \
  --bind-address 127.0.0.1 \
  --rpc-port 8899 \
  --bpf-program "$PROGRAM_ID" "$PROGRAM_SO" \
  "$@"
