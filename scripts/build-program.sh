#!/usr/bin/env bash
# Builds the alpha program as SBPFv3 and regenerates the IDL.
#
# Devnet rejects deployment of SBPF v0-v2 programs (SIMD-0500). Anchor CLI
# 1.1.2 pins platform-tools v1.52, which cannot emit v3, so the program is
# built with cargo-build-sbf from Agave 4.4.2 (platform-tools v1.57, v3 by
# default) and the IDL is generated separately with `anchor idl build`.
set -euo pipefail

# Agave 4.4.2 (SBPFv3 toolchain and validator), installed side by side with
# the default release. ALPHA_SOLANA_BIN overrides the directory.
export PATH="${ALPHA_SOLANA_BIN:-$HOME/.local/share/solana/install-4.4.2/active_release/bin}:$HOME/.cargo/bin:$HOME/.avm/bin:$PATH"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROGRAM_SO="$ROOT/target/deploy/alpha.so"
PROGRAM_KEY="$ROOT/.private/keys/alpha-program-keypair.json"
cd "$ROOT"

# target/ is not tracked. Without this copy cargo-build-sbf would generate a
# new keypair and later deploys would go to a different address.
if [ -f "$PROGRAM_KEY" ]; then
  mkdir -p target/deploy
  cp "$PROGRAM_KEY" target/deploy/alpha-keypair.json
fi

cargo build-sbf --arch v3
anchor idl build -p alpha -o target/idl/alpha.json -t target/types/alpha.ts

# The SBPF version is the ELF e_flags field: 4 bytes, little-endian, offset 48.
SBPF_VERSION="$(od -An -tu4 -j48 -N4 "$PROGRAM_SO" | tr -d ' ')"
if [ "$SBPF_VERSION" != "3" ]; then
  echo "$PROGRAM_SO is SBPF v$SBPF_VERSION, expected v3" >&2
  exit 1
fi
echo "built $PROGRAM_SO: SBPF v$SBPF_VERSION, $(wc -c < "$PROGRAM_SO" | tr -d ' ') bytes"
