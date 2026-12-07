#!/usr/bin/env bash
# Starts a fresh local validator with the alpha program preloaded at its
# fixed program id, upgradeable by the admin role key. The ledger lives in test-ledger/ (ignored by git) and is
# reset on every start, so run `pnpm setup:localnet` again afterwards.
set -euo pipefail

export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROGRAM_ID="AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen"
PROGRAM_SO="$ROOT/target/deploy/alpha.so"

ADMIN_KEY="$ROOT/.private/keys/roles/admin.json"

if [ ! -f "$PROGRAM_SO" ]; then
  echo "missing $PROGRAM_SO: run 'anchor build' first" >&2
  exit 1
fi

# initialize_config is restricted to the program's upgrade authority, so the
# program is loaded as upgradeable with the admin role key as authority.
if [ ! -f "$ADMIN_KEY" ]; then
  mkdir -p "$(dirname "$ADMIN_KEY")"
  solana-keygen new --no-bip39-passphrase --silent --outfile "$ADMIN_KEY"
fi

# The default ledger size limit purges blocks after about a minute, which
# empties getSignaturesForAddress for older pools; keep the whole history.
exec solana-test-validator \
  --reset \
  --ledger "$ROOT/test-ledger" \
  --bind-address 127.0.0.1 \
  --rpc-port 8899 \
  --limit-ledger-size 100000000 \
  --upgradeable-program "$PROGRAM_ID" "$PROGRAM_SO" "$ADMIN_KEY" \
  "$@"
