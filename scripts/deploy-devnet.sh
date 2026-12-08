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

# Agave 4.4.2 (SBPFv3 toolchain and validator), installed side by side with
# the default release. ALPHA_SOLANA_BIN overrides the directory.
export PATH="${ALPHA_SOLANA_BIN:-$HOME/.local/share/solana/install-4.4.2/active_release/bin}:$PATH"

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
# Relayer budget written by setup-cluster: the 0.3 SOL session threshold plus
# 15 full sessions at 0.035 SOL each (measured by scripts/e2e.ts on devnet).
RELAYER_TARGET_LAMPORTS=825000000
SESSION_LAMPORTS=35000000
SESSION_THRESHOLD_LAMPORTS=300000000

for file in "$PROGRAM_SO" "$DEPLOYER_KEY" "$PROGRAM_KEY"; do
  if [ ! -f "$file" ]; then
    echo "missing $file" >&2
    exit 1
  fi
done
# Devnet rejects deployment of SBPF v0-v2 programs (SIMD-0500). The SBPF
# version is the ELF e_flags field: 4 bytes, little-endian, at offset 48.
SBPF_VERSION="$(od -An -tu4 -j48 -N4 "$PROGRAM_SO" | tr -d ' ')"
if [ "$SBPF_VERSION" != "3" ]; then
  echo "$PROGRAM_SO is SBPF v$SBPF_VERSION (ELF e_flags), devnet accepts v3 only" >&2
  echo "rebuild with: pnpm build:program" >&2
  exit 1
fi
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

# After the deploy one rent stays locked in the program; the rest can go to
# the relayer. setup-cluster sends what is available and warns when short.
AFTER_DEPLOY_LAMPORTS=$((BALANCE_LAMPORTS - RENT_LAMPORTS - 20000000))
if [ "$AFTER_DEPLOY_LAMPORTS" -lt "$RELAYER_TARGET_LAMPORTS" ]; then
  SESSIONS=$(( (AFTER_DEPLOY_LAMPORTS - SESSION_THRESHOLD_LAMPORTS) / SESSION_LAMPORTS ))
  if [ "$SESSIONS" -lt 0 ]; then SESSIONS=0; fi
  echo "warning: about $(lamports_to_sol "$AFTER_DEPLOY_LAMPORTS") SOL will be left for the relayer," >&2
  echo "  short of its $(lamports_to_sol "$RELAYER_TARGET_LAMPORTS") SOL budget: roughly $SESSIONS full sessions (0.035 SOL each)" >&2
  echo "  before new sessions stop. Deploy + full budget needs $(lamports_to_sol $((RENT_LAMPORTS + 20000000 + RELAYER_TARGET_LAMPORTS))) SOL;" >&2
  echo "  top up later with: pnpm fund:relayer --sol <n>" >&2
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

cat <<EOF

Upgrade authority
  The admin role key is the program's upgrade authority right now, and the
  same key is in the web server's environment (ALPHA_KEY_ADMIN). Whoever
  reads that environment could replace the program. Now that initialize_config
  has run, move the authority to the offline deployer key (not run for you):

    solana program set-upgrade-authority $PROGRAM_ID \\
      --url $RPC_URL --keypair $DEPLOYER_KEY \\
      --upgrade-authority $ADMIN_KEY \\
      --new-upgrade-authority $DEPLOYER_KEY

  Nothing else depends on the upgrade authority: create_pool, register_vessel
  and activate_pool check config.admin only, and only initialize_config reads
  the program data account. The server keeps working with the admin key, and
  setup-cluster and later upgrades (signed by the deployer) are unaffected.
EOF
