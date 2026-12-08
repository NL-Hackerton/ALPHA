// Builds the fixed reference pool shown on the first screen: a pool that has
// gone through the whole flow and holds one voyage in every state.
//
//   tsx scripts/seed-reference.ts --cluster localnet|devnet [--bundle-only]
//
// Voyage states left on chain
// - last voyage of the last vessel: rejected by the verifier
// - last voyage of the first vessel: verified, not settled
// - every other voyage: settled (the device-fault voyage settles at 0 KRW)
//
// Writes ALPHA_REFERENCE_POOL_ID into the cluster's env files.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { TxResult } from "../web/src/chain/contract.ts";
import { VESSELS, VOYAGES } from "../web/src/chain/fixtures.ts";
import { createChainService, loadChainConfigFromEnv } from "../web/src/chain/service.ts";
import { transportStats } from "../web/src/chain/transport.ts";
import {
  ROLE_KEY_DIR,
  ROOT,
  clusterEnvFile,
  clusterFromArgs,
  envFilesFor,
  loadOrCreateKeypair,
  readEnvFile,
  signAndSend,
  writeEnvFile,
} from "./lib/cluster-env.ts";

/** Verifier reason code recorded for the rejected voyage. */
const REJECT_REASON_CODE = 1;
const REFERENCE_TRANSACTIONS_FILE = join(ROOT, "web", "src", "chain", "fixtures", "reference-transactions.json");
const SUBSCRIBED_UNITS = 1_000;
const TRANSFERRED_UNITS = 200;

const cluster = clusterFromArgs(process.argv);
const service = createChainService(loadChainConfigFromEnv(readEnvFile(clusterEnvFile(cluster))));
const investor = loadOrCreateKeypair(join(ROLE_KEY_DIR, "reference-investor.json"));
const secondInvestor = loadOrCreateKeypair(join(ROLE_KEY_DIR, "reference-investor-2.json"));
const wallet = investor.publicKey.toBase58();

function done(step: string, tx: TxResult): void {
  if (!tx.ok) throw new Error(`${step} failed: ${tx.error?.name} (${tx.error?.reason}) ${tx.signature}`);
  console.log(`  ${step}  ${tx.instruction}  ${tx.signature}`);
}

async function createReferencePool(): Promise<string> {
  const session = await service.createSession(wallet);
  const poolId = session.poolId;
  console.log(`reference pool ${poolId} on ${cluster}`);
  session.setupTransactions.forEach((tx) => done("세션 생성", tx));

  done("적격 승인", await service.setEligibility(poolId, secondInvestor.publicKey.toBase58(), true));
  done("청약", await signAndSend(service, await service.buildSubscribe(poolId, wallet, SUBSCRIBED_UNITS), investor));
  done("풀 활성화", await service.activatePool(poolId));

  const rejectedKey = VESSELS[VESSELS.length - 1].voyages.at(-1);
  const unsettledKey = VESSELS[0].voyages.at(-1);
  // Vessels are independent, so their voyage sequences run in parallel.
  await Promise.all(
    VESSELS.map(async (vessel) => {
      for (const voyage of VOYAGES.filter((entry) => entry.imo === vessel.imo)) {
        const label = `${voyage.key}`;
        done(`${label} 운항보고 제출`, await service.submitVoyage(poolId, voyage.imo, voyage.voyage_no));
        if (voyage.key === rejectedKey) {
          done(`${label} 검증 반려`, await service.verifyVoyage(poolId, voyage.imo, voyage.voyage_no, false, REJECT_REASON_CODE));
          continue;
        }
        done(`${label} 검증 승인`, await service.verifyVoyage(poolId, voyage.imo, voyage.voyage_no, true));
        if (voyage.key === unsettledKey) continue;
        done(`${label} 정산`, await service.settleVoyage(poolId, voyage.imo, voyage.voyage_no));
      }
    }),
  );

  done("분배금 청구", await signAndSend(service, await service.buildClaim(poolId, wallet), investor));
  done(
    "이전",
    await signAndSend(
      service,
      await service.buildTransfer(poolId, wallet, secondInvestor.publicKey.toBase58(), TRANSFERRED_UNITS),
      investor,
    ),
  );
  const beforeReconcile = await service.getPool(poolId);
  done("총량 대사", await service.reconcileSupply(poolId, beforeReconcile.mintSupply));
  return poolId;
}

// --bundle-only reads the existing reference pool again (no transactions)
// and rewrites its bundled records.
const existing = readEnvFile(clusterEnvFile(cluster)).ALPHA_REFERENCE_POOL_ID ?? "";
if (process.argv.includes("--bundle-only") && existing === "") {
  throw new Error("--bundle-only needs ALPHA_REFERENCE_POOL_ID in the env file");
}
const poolId = process.argv.includes("--bundle-only") ? existing : await createReferencePool();

const pool = await service.getPool(poolId);
const states = pool.voyages.map((voyage) => `${voyage.imo}-${voyage.voyageNo} ${voyage.status}`).join(", ");
const mismatched = pool.voyages.filter((voyage) => voyage.matchesReference === false);
if (mismatched.length > 0) {
  throw new Error(`on-chain savings differ from the reference implementation: ${mismatched.map((voyage) => `${voyage.imo}-${voyage.voyageNo}`).join(", ")}`);
}
if (!pool.supplyMatches) throw new Error("supply reconciliation did not match");

// Bundle the pool's decoded transaction records with the chain layer, so
// that the server can list the reference pool without fetching one body per
// transaction from a rate-limited endpoint.
let records = await service.listTransactions(poolId, 100);
for (let attempt = 0; attempt < 30 && records.some((record) => record.instruction === "unknown"); attempt++) {
  records = await service.listTransactions(poolId, 100);
}
if (records.some((record) => record.instruction === "unknown")) {
  throw new Error("could not read every transaction of the reference pool; run the seed again later");
}
const bundle = existsSync(REFERENCE_TRANSACTIONS_FILE)
  ? (JSON.parse(readFileSync(REFERENCE_TRANSACTIONS_FILE, "utf8")) as Record<string, unknown>)
  : {};
bundle[cluster] = { poolId, records };
writeFileSync(REFERENCE_TRANSACTIONS_FILE, JSON.stringify(bundle, null, 2) + "\n");
console.log(`${records.length} transaction records written to ${REFERENCE_TRANSACTIONS_FILE}`);

for (const file of envFilesFor(cluster)) {
  writeEnvFile(file, { ...readEnvFile(file), ALPHA_REFERENCE_POOL_ID: poolId });
  console.log(`ALPHA_REFERENCE_POOL_ID=${poolId} written to ${file}`);
}
console.log(`voyages: ${states}`);
console.log(
  `rpc: ${transportStats.requests} requests, ${transportStats.rateLimited} rate limited (429), ${transportStats.retries} retries`,
);
console.log(
  `settled ${pool.totals.settledKrw.toLocaleString("ko-KR")}원 over ${pool.totals.settledVoyages} voyages, ` +
    `saved fuel ${pool.totals.savedFuelKg.toLocaleString("ko-KR")} kg, avoided CO2 ${pool.totals.avoidedCo2Kg.toLocaleString("ko-KR")} kg`,
);
