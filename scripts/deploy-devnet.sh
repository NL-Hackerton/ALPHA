#!/usr/bin/env bash
# Deploys the alpha program to devnet and initializes it in the same run.
#
#   fee and rent payer   .private/keys/deployer.json
#   program address      .private/keys/alpha-program-keypair.json
#   upgrade authority    .private/keys/roles/admin.json (the admin role key)
#
# initialize_config accepts only the upgrade authority, so `pnpm setup:devnet`
# runs right after the deploy and fails if config.admin is not the admin key.
#
# ALPHA_RPC_URL overrides the RPC endpoint (default: public devnet).
set -euo pipefail

export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RPC_URL="${ALPHA_RPC_URL:-https://api.devnet.solana.com}"
PROGRAM_ID="AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen"
PROGRAM_SO="$ROOT/target/deploy/alpha.so"
DEPLOYER_KEY="$ROOT/.private/keys/deployer.json"
PROGRAM_KEY="$ROOT/.private/keys/alpha-program-keypair.json"
ADMIN_KEY="$ROOT/.private/keys/roles/admin.json"
# A fixed buffer keypair lets a rerun resume an interrupted upload.
BUFFER_KEY="$ROOT/.private/keys/deploy-buffer.json"
MARGIN_LAMPORTS=500000000

for file in "$PROGRAM_SO" "$DEPLOYER_KEY" "$PROGRAM_KEY"; do
  if [ ! -f "$file" ]; then
    echo "missing $file" >&2
    exit 1
  fi
done
if [ "$(solana-keygen pubkey "$PROGRAM_KEY")" != "$PROGRAM_ID" ]; then
  echo "$PROGRAM_KEY is not the keypair of $PROGRAM_ID" >&2
  exit 1
fi
if [ ! -f "$ADMIN_KEY" ]; then
  mkdir -p "$(dirname "$ADMIN_KEY")"
  solana-keygen new --no-bip39-passphrase --silent --outfile "$ADMIN_KEY"
fi
if [ ! -f "$BUFFER_KEY" ]; then
  solana-keygen new --no-bip39-passphrase --silent --outfile "$BUFFER_KEY"
fi

DEPLOYER="$(solana-keygen pubkey "$DEPLOYER_KEY")"
ADMIN="$(solana-keygen pubkey "$ADMIN_KEY")"
BUFFER="$(solana-keygen pubkey "$BUFFER_KEY")"

lamports_to_sol() {
  awk -v lamports="$1" 'BEGIN { printf "%.4f", lamports / 1000000000 }'
}

# During a deploy the buffer and the program data account both hold the
# program, so twice its rent is locked until the buffer is closed.
PROGRAM_BYTES="$(wc -c < "$PROGRAM_SO" | tr -d ' ')"
RENT_LAMPORTS="$(solana rent --url "$RPC_URL" --lamports "$PROGRAM_BYTES" | awk '/Rent-exempt minimum/ { print $3 }')"
REQUIRED_LAMPORTS=$((RENT_LAMPORTS * 2 + MARGIN_LAMPORTS))
BALANCE_LAMPORTS="$(solana balance --url "$RPC_URL" --lamports "$DEPLOYER" | awk '{ print $1 }')"

echo "program    $PROGRAM_ID ($PROGRAM_BYTES bytes, rent $(lamports_to_sol "$RENT_LAMPORTS") SOL)"
echo "deployer   $DEPLOYER ($(lamports_to_sol "$BALANCE_LAMPORTS") SOL)"
echo "authority  $ADMIN"
echo "required   $(lamports_to_sol "$REQUIRED_LAMPORTS") SOL (2 x rent + $(lamports_to_sol "$MARGIN_LAMPORTS") SOL margin)"

if [ "$BALANCE_LAMPORTS" -lt "$REQUIRED_LAMPORTS" ]; then
  echo "deployer balance is too low: need $(lamports_to_sol "$REQUIRED_LAMPORTS") SOL, have $(lamports_to_sol "$BALANCE_LAMPORTS") SOL" >&2
  echo "fund $DEPLOYER on devnet and run this script again" >&2
  exit 1
fi

if ! solana program deploy \
  --url "$RPC_URL" \
  --keypair "$DEPLOYER_KEY" \
  --fee-payer "$DEPLOYER_KEY" \
  --program-id "$PROGRAM_KEY" \
  --upgrade-authority "$ADMIN_KEY" \
  --buffer "$BUFFER_KEY" \
  "$PROGRAM_SO"; then
  cat >&2 <<EOF
deploy failed. The upload buffer $BUFFER may still hold SOL.
  resume:   run this script again (it reuses the same buffer)
  inspect:  solana program show --buffers --url $RPC_URL --buffer-authority $ADMIN
  reclaim:  solana program close $BUFFER --url $RPC_URL --keypair $DEPLOYER_KEY --authority $ADMIN_KEY --recipient $DEPLOYER
EOF
  exit 1
fi

solana program show --url "$RPC_URL" "$PROGRAM_ID"

# Initialize at once: setup-cluster checks that the upgrade authority is the
# admin role key and that config.admin matches it, and exits non-zero otherwise.
cd "$ROOT"
ALPHA_RPC_URL="$RPC_URL" pnpm -s setup:devnet
echo "deployed and initialized: config.admin = $ADMIN"
