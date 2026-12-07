// Shared plumbing of the cluster scripts: the --cluster argument, the
// git-ignored env files and investor-side signing.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { Keypair, Transaction } from "@solana/web3.js";

import type { ChainService, Cluster, TxResult, UnsignedTx } from "../../web/src/chain/contract.ts";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const ROLE_KEY_DIR = join(ROOT, ".private", "keys", "roles");
export const WEB_ENV_FILE = join(ROOT, "web", ".env.local");

// Relayer SOL one session costs when taken to the end (9 setup transactions,
// 7 voyages submitted, verified and settled, claims, transfers, approvals),
// as measured by scripts/e2e.ts on localnet: 0.122 SOL, almost all of it
// rent. Rounded up.
export const FULL_SESSION_SOL = 0.125;
/** Smallest balance the deployer keeps for its own fees. */
export const DEPLOYER_RESERVE_LAMPORTS = 10_000_000;

export function deployerKeypair(): Keypair {
  const file = join(ROOT, ".private", "keys", "deployer.json");
  if (!existsSync(file)) throw new Error(`missing ${file}: the deployer funds the relayer on devnet`);
  return loadOrCreateKeypair(file);
}

export function clusterEnvFile(cluster: Cluster): string {
  return join(ROOT, ".private", `env.${cluster}`);
}

export function clusterFromArgs(argv: readonly string[]): Cluster {
  const index = argv.indexOf("--cluster");
  const value = index < 0 ? undefined : argv[index + 1];
  if (value !== "localnet" && value !== "devnet") {
    throw new Error("usage: --cluster localnet|devnet");
  }
  return value;
}

export function readEnvFile(path: string): Record<string, string> {
  if (!existsSync(path)) return {};
  const entries: Record<string, string> = {};
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const separator = line.indexOf("=");
    if (separator <= 0 || line.startsWith("#")) continue;
    entries[line.slice(0, separator)] = line.slice(separator + 1);
  }
  return entries;
}

export function writeEnvFile(path: string, entries: Record<string, string>): void {
  mkdirSync(dirname(path), { recursive: true });
  const body = Object.entries(entries)
    .map(([name, value]) => `${name}=${value}`)
    .join("\n");
  writeFileSync(path, `${body}\n`, { mode: 0o600 });
}

/** Env files that configure `cluster`: its own file, and web/.env.local while it points at the same cluster. */
export function envFilesFor(cluster: Cluster): string[] {
  const files = [clusterEnvFile(cluster)];
  if (readEnvFile(WEB_ENV_FILE).ALPHA_CLUSTER === cluster) files.push(WEB_ENV_FILE);
  return files;
}

/** Loads a keypair in the solana-keygen JSON format, creating it on first use. */
export function loadOrCreateKeypair(path: string): Keypair {
  if (existsSync(path)) {
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, "utf8")) as number[]));
  }
  const keypair = Keypair.generate();
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify([...keypair.secretKey]), { mode: 0o600 });
  return keypair;
}

/** What the browser does with an UnsignedTx: add the investor signature and post it back. */
export function signAndSend(service: ChainService, unsigned: UnsignedTx, investor: Keypair): Promise<TxResult> {
  const tx = Transaction.from(Buffer.from(unsigned.txBase64, "base64"));
  tx.partialSign(investor);
  return service.sendSigned(tx.serialize().toString("base64"));
}
