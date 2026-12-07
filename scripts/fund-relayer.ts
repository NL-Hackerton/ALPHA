// Tops up the relayer.
//
//   pnpm fund:relayer --sol <n>                      devnet: deployer -> relayer
//   tsx scripts/fund-relayer.ts --cluster localnet --sol <n>   localnet: airdrop

import { join } from "node:path";

import { Connection, LAMPORTS_PER_SOL, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";

import {
  DEPLOYER_RESERVE_LAMPORTS,
  FULL_SESSION_SOL,
  ROLE_KEY_DIR,
  clusterEnvFile,
  clusterFromArgs,
  deployerKeypair,
  loadOrCreateKeypair,
  readEnvFile,
} from "./lib/cluster-env.ts";

const cluster = clusterFromArgs(process.argv);
const solArg = process.argv.indexOf("--sol");
const sol = solArg < 0 ? Number.NaN : Number(process.argv[solArg + 1]);
if (!Number.isFinite(sol) || sol <= 0) throw new Error("usage: --sol <positive number>");
const lamports = Math.round(sol * LAMPORTS_PER_SOL);

const env = readEnvFile(clusterEnvFile(cluster));
if (env.ALPHA_RPC_URL === undefined) throw new Error(`missing ${clusterEnvFile(cluster)}: run setup-cluster first`);
const connection = new Connection(process.env.ALPHA_RPC_URL ?? env.ALPHA_RPC_URL, "confirmed");
const relayer = loadOrCreateKeypair(join(ROLE_KEY_DIR, "relayer.json")).publicKey;

if (cluster === "localnet") {
  const signature = await connection.requestAirdrop(relayer, lamports);
  await connection.confirmTransaction({ signature, ...(await connection.getLatestBlockhash()) }, "confirmed");
} else {
  const deployer = deployerKeypair();
  const spare = (await connection.getBalance(deployer.publicKey)) - DEPLOYER_RESERVE_LAMPORTS;
  if (spare < lamports) {
    throw new Error(
      `the deployer ${deployer.publicKey.toBase58()} can spare ${(Math.max(0, spare) / LAMPORTS_PER_SOL).toFixed(3)} SOL, ` +
        `${sol} SOL requested`,
    );
  }
  await sendAndConfirmTransaction(
    connection,
    new Transaction().add(SystemProgram.transfer({ fromPubkey: deployer.publicKey, toPubkey: relayer, lamports })),
    [deployer],
  );
}

const balance = (await connection.getBalance(relayer)) / LAMPORTS_PER_SOL;
const sessionThreshold = Number(env.ALPHA_SESSION_MIN_LAMPORTS ?? "300000000") / LAMPORTS_PER_SOL;
const sessions = Math.max(0, Math.floor((balance - sessionThreshold) / FULL_SESSION_SOL));
console.log(`relayer ${relayer.toBase58()}: ${sol} SOL added, balance ${balance.toFixed(3)} SOL`);
console.log(`about ${sessions} more full sessions before new sessions stop at ${sessionThreshold} SOL`);
