// Prepares a cluster for the demo. Safe to run again: every step checks the
// chain first and only does what is missing.
//
//   tsx scripts/setup-cluster.ts --cluster localnet|devnet [--relayer-sol N] [--web-env]
//
// 1. role keys in .private/keys/roles/ (created once, reused afterwards)
// 2. SOL for the relayer (airdrop on localnet, transfer from the deployer on devnet)
// 3. the tKRW mint (0 decimals, mint authority = admin) and the role token accounts
// 4. initialize_config
// 5. web/.env.local and .private/env.<cluster> (cluster settings, role keys, session secret)

import { randomBytes } from "node:crypto";
import { join } from "node:path";

import { BN } from "@anchor-lang/core";
import {
  MINT_SIZE,
  createAssociatedTokenAccountIdempotentInstruction,
  createInitializeMint2Instruction,
} from "@solana/spl-token";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";

import {
  CONFIG_ADDRESS,
  PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  alphaProgram,
  ataAddress,
  parsePoolId,
  poolAddress,
} from "../web/src/chain/program.ts";
import { KEY_ENV, type ServerKeyName } from "../web/src/chain/service.ts";
import {
  DEPLOYER_RESERVE_LAMPORTS,
  FULL_SESSION_SOL,
  ROLE_KEY_DIR,
  WEB_ENV_FILE,
  clusterEnvFile,
  clusterFromArgs,
  deployerKeypair,
  loadOrCreateKeypair,
  readEnvFile,
  writeEnvFile,
} from "./lib/cluster-env.ts";

const FEE_BPS = 200;
const BPF_LOADER_UPGRADEABLE = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
const DEFAULT_RPC = { localnet: "http://127.0.0.1:8899", devnet: "https://api.devnet.solana.com" } as const;
// devnet: the session threshold (0.3 SOL) plus about 15 full sessions.
const DEFAULT_RELAYER_SOL = { localnet: 100, devnet: 0.3 + 15 * FULL_SESSION_SOL } as const;

const KEY_FILE: Record<ServerKeyName, string> = {
  admin: "admin.json",
  accountManager: "account-manager.json",
  dataProvider: "data-provider.json",
  verifier: "verifier.json",
  charterer: "charterer.json",
  owner: "owner.json",
  relayer: "relayer.json",
  counterparty: "counterparty.json",
  institution: "institution.json",
};

const cluster = clusterFromArgs(process.argv);
const envFile = clusterEnvFile(cluster);
const previous = readEnvFile(envFile);
const rpcUrl = process.env.ALPHA_RPC_URL ?? previous.ALPHA_RPC_URL ?? DEFAULT_RPC[cluster];
const fallbackUrl = process.env.ALPHA_RPC_FALLBACK_URL ?? previous.ALPHA_RPC_FALLBACK_URL;
const relayerSolArg = process.argv.indexOf("--relayer-sol");
const relayerSol = relayerSolArg < 0 ? DEFAULT_RELAYER_SOL[cluster] : Number(process.argv[relayerSolArg + 1]);
if (!Number.isFinite(relayerSol) || relayerSol <= 0) throw new Error("--relayer-sol must be a positive number");

const connection = new Connection(rpcUrl, "confirmed");
const program = alphaProgram(connection);

const keys = Object.fromEntries(
  (Object.keys(KEY_FILE) as ServerKeyName[]).map((name) => [name, loadOrCreateKeypair(join(ROLE_KEY_DIR, KEY_FILE[name]))]),
) as Record<ServerKeyName, Keypair>;
const mint = loadOrCreateKeypair(join(ROLE_KEY_DIR, "tkrw-mint.json"));
const relayer = keys.relayer;

// initialize_config only accepts the program's upgrade authority as admin.
// ProgramData layout: u32 tag, u64 slot, Option<Pubkey> upgrade authority.
const programData = PublicKey.findProgramAddressSync([PROGRAM_ID.toBuffer()], BPF_LOADER_UPGRADEABLE)[0];
const [programInfo, programDataInfo] = await connection.getMultipleAccountsInfo([PROGRAM_ID, programData]);
if (programInfo === null || !programInfo.executable) {
  throw new Error(`program ${PROGRAM_ID.toBase58()} is not deployed on ${cluster} (${rpcUrl})`);
}
if (programDataInfo === null || !programInfo.owner.equals(BPF_LOADER_UPGRADEABLE)) {
  throw new Error("the program is not upgradeable: deploy it with the upgradeable loader (scripts/localnet.sh, scripts/deploy-devnet.sh)");
}
const upgradeAuthority = programDataInfo.data[12] === 1 ? new PublicKey(programDataInfo.data.subarray(13, 45)) : null;

// Relayer SOL.
const targetLamports = Math.round(relayerSol * LAMPORTS_PER_SOL);
const balance = await connection.getBalance(relayer.publicKey);
if (balance < targetLamports) {
  if (cluster === "localnet") {
    const signature = await connection.requestAirdrop(relayer.publicKey, targetLamports - balance);
    await connection.confirmTransaction({ signature, ...(await connection.getLatestBlockhash()) }, "confirmed");
  } else {
    // Send what the deployer can spare; a partly funded relayer still serves fewer sessions.
    const deployer = deployerKeypair();
    const spare = (await connection.getBalance(deployer.publicKey)) - DEPLOYER_RESERVE_LAMPORTS;
    const lamports = Math.min(targetLamports - balance, Math.max(0, spare));
    if (lamports < targetLamports - balance) {
      console.warn(
        `warning: the deployer can spare ${(Math.max(0, spare) / LAMPORTS_PER_SOL).toFixed(3)} SOL of the ` +
          `${((targetLamports - balance) / LAMPORTS_PER_SOL).toFixed(3)} SOL the relayer needs; ` +
          "top up later with `pnpm fund:relayer --sol <n>`",
      );
    }
    if (lamports > 0) {
      await sendAndConfirmTransaction(
        connection,
        new Transaction().add(
          SystemProgram.transfer({ fromPubkey: deployer.publicKey, toPubkey: relayer.publicKey, lamports }),
        ),
        [deployer],
      );
    }
  }
  const funded = await connection.getBalance(relayer.publicKey);
  console.log(`relayer funded: ${((funded - balance) / LAMPORTS_PER_SOL).toFixed(3)} SOL added`);
}

// tKRW mint: a plain SPL Token mint, because a Token-2022 transfer fee
// would make vault balances diverge from the recorded amounts.
if ((await connection.getAccountInfo(mint.publicKey)) === null) {
  await sendAndConfirmTransaction(
    connection,
    new Transaction().add(
      SystemProgram.createAccount({
        fromPubkey: relayer.publicKey,
        newAccountPubkey: mint.publicKey,
        lamports: await connection.getMinimumBalanceForRentExemption(MINT_SIZE),
        space: MINT_SIZE,
        programId: TOKEN_PROGRAM_ID,
      }),
      createInitializeMint2Instruction(mint.publicKey, 0, keys.admin.publicKey, null, TOKEN_PROGRAM_ID),
    ),
    [relayer, mint],
  );
  console.log(`tKRW mint created: ${mint.publicKey.toBase58()}`);
}

// Token accounts that must exist before the first session: the fee vault
// (admin), the proceeds and owner-share account, the charterer and the
// counterparty investor.
const feeVault = ataAddress(keys.admin.publicKey, mint.publicKey, TOKEN_PROGRAM_ID);
const tokenOwners = [keys.admin, keys.owner, keys.charterer, keys.counterparty, keys.institution].map((key) => key.publicKey);
const tokenAccounts = tokenOwners.map((owner) => ataAddress(owner, mint.publicKey, TOKEN_PROGRAM_ID));
const tokenInfos = await connection.getMultipleAccountsInfo(tokenAccounts);
if (tokenInfos.some((info) => info === null)) {
  await sendAndConfirmTransaction(
    connection,
    new Transaction().add(
      ...tokenOwners.map((owner, index) =>
        createAssociatedTokenAccountIdempotentInstruction(relayer.publicKey, tokenAccounts[index], owner, mint.publicKey, TOKEN_PROGRAM_ID),
      ),
    ),
    [relayer],
  );
  console.log("role token accounts created");
}

// Config. It cannot be changed once written, so an existing one must match
// the local role keys.
const configInfo = await connection.getAccountInfo(CONFIG_ADDRESS);
if (configInfo === null) {
  // Only the first initialization needs the admin to be the upgrade
  // authority; afterwards the authority may be moved to an offline key.
  if (upgradeAuthority === null || !upgradeAuthority.equals(keys.admin.publicKey)) {
    throw new Error(
      `the program's upgrade authority is ${upgradeAuthority?.toBase58() ?? "none"}, expected the admin role key ${keys.admin.publicKey.toBase58()}`,
    );
  }
  const instruction = await program.methods
    .initializeConfig(keys.accountManager.publicKey, FEE_BPS)
    .accountsStrict({
      admin: keys.admin.publicKey,
      payer: relayer.publicKey,
      config: CONFIG_ADDRESS,
      settlementMint: mint.publicKey,
      feeVault,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
      program: PROGRAM_ID,
      programData,
    })
    .instruction();
  await sendAndConfirmTransaction(connection, new Transaction().add(instruction), [relayer, keys.admin]);
  console.log(`config initialized: fee ${FEE_BPS} bps`);
} else {
  const config = program.coder.accounts.decode("config", configInfo.data);
  const mismatches = [
    config.admin.equals(keys.admin.publicKey) ? null : "admin",
    config.accountManager.equals(keys.accountManager.publicKey) ? null : "account_manager",
    config.settlementMint.equals(mint.publicKey) ? null : "settlement_mint",
    config.feeVault.equals(feeVault) ? null : "fee_vault",
    config.feeBps === FEE_BPS ? null : "fee_bps",
  ].filter((field) => field !== null);
  if (mismatches.length > 0) {
    throw new Error(
      `the on-chain Config does not match the local keys (${mismatches.join(", ")}). ` +
        "Config has no update instruction: restart the local validator, or restore the original role keys on devnet.",
    );
  }
  console.log("config already initialized and matches the local keys");
}

// Keep the reference pool id only while that pool still exists (a localnet
// reset removes it).
const poolExists = async (id: string) =>
  id !== "" && (await connection.getAccountInfo(poolAddress(parsePoolId(id)))) !== null;
const referencePoolId = (await poolExists(previous.ALPHA_REFERENCE_POOL_ID ?? "")) ? previous.ALPHA_REFERENCE_POOL_ID : "";
const extraReferencePoolIds: string[] = [];
for (const id of (previous.ALPHA_REFERENCE_POOL_IDS ?? "").split(",").map((entry) => entry.trim())) {
  if (await poolExists(id)) extraReferencePoolIds.push(id);
}

const entries: Record<string, string> = {
  ALPHA_CLUSTER: cluster,
  ALPHA_RPC_URL: rpcUrl,
  ...(fallbackUrl === undefined || fallbackUrl === "" ? {} : { ALPHA_RPC_FALLBACK_URL: fallbackUrl }),
  ALPHA_SETTLEMENT_MINT: mint.publicKey.toBase58(),
  ALPHA_REFERENCE_POOL_ID: referencePoolId,
  ALPHA_REFERENCE_POOL_IDS: extraReferencePoolIds.join(","),
  ALPHA_SESSION_MIN_LAMPORTS: previous.ALPHA_SESSION_MIN_LAMPORTS ?? "300000000",
  ALPHA_MUTATION_MIN_LAMPORTS: previous.ALPHA_MUTATION_MIN_LAMPORTS ?? "20000000",
  // Signs the web server's session cookies; kept across runs so that open sessions survive.
  ALPHA_SESSION_SECRET: previous.ALPHA_SESSION_SECRET || randomBytes(32).toString("hex"),
};
for (const name of Object.keys(KEY_ENV) as ServerKeyName[]) {
  entries[KEY_ENV[name]] = Buffer.from(keys[name].secretKey).toString("base64");
}
writeEnvFile(envFile, entries);
// web/.env.local follows one cluster at a time: it is written when it is
// missing or already points at this cluster, so that preparing localnet does
// not repoint a web app that is set up for devnet. --web-env switches it.
const webCluster = readEnvFile(WEB_ENV_FILE).ALPHA_CLUSTER;
const writeWebEnv = webCluster === undefined || webCluster === cluster || process.argv.includes("--web-env");
if (writeWebEnv) writeEnvFile(WEB_ENV_FILE, entries);

console.log(`cluster ${cluster} ready`);
console.log(`  admin    ${keys.admin.publicKey.toBase58()} (config.admin)`);
console.log(`  upgrade  ${upgradeAuthority?.toBase58() ?? "none"} (program upgrade authority)`);
console.log(`  rpc      ${rpcUrl}`);
console.log(`  program  ${PROGRAM_ID.toBase58()}`);
console.log(`  tKRW     ${mint.publicKey.toBase58()}`);
console.log(`  relayer  ${relayer.publicKey.toBase58()} (${((await connection.getBalance(relayer.publicKey)) / LAMPORTS_PER_SOL).toFixed(3)} SOL)`);
console.log(`  env      ${envFile}${writeWebEnv ? `, ${WEB_ENV_FILE}` : ` (${WEB_ENV_FILE} stays on ${webCluster}; pass --web-env to switch)`}`);
