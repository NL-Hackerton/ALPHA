// Builds the fixed reference pools shown on the first screen. A pool that
// already exists on the cluster is kept; only missing ones are created.
//
//   tsx scripts/seed-reference.ts --cluster localnet|devnet
//
// Retrofit pool (three baseline vessels): a pool that has gone through the
// whole flow and holds one voyage in every state
// - last voyage of the last vessel: rejected by the verifier
// - last voyage of the first vessel: verified, not settled
// - every other voyage: settled (the device-fault voyage settles at 0 KRW)
//
// Scrubber pool (one vessel, price-spread method): three voyages submitted,
// verified and settled (full operation, partial operation, scrubber fault at
// 0 KRW) and one claim.
//
// Writes ALPHA_REFERENCE_POOL_ID (retrofit pool) and ALPHA_REFERENCE_POOL_IDS
// (further pools) into the cluster's env files, and bundles each pool's
// transaction records with the chain layer.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { TxResult } from "../web/src/chain/contract.ts";
import { ChainError } from "../web/src/chain/failures.ts";
import { POOL_TEMPLATES, SCRUBBER_VOYAGES, VESSELS, VOYAGES, type PoolTemplate } from "../web/src/chain/fixtures.ts";
import {
  createChainService,
  loadChainConfigFromEnv,
  type BundledPool,
  type ReferenceBundle,
} from "../web/src/chain/service.ts";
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
const env = readEnvFile(clusterEnvFile(cluster));
const service = createChainService(loadChainConfigFromEnv(env));
const investor = loadOrCreateKeypair(join(ROLE_KEY_DIR, "reference-investor.json"));
const secondInvestor = loadOrCreateKeypair(join(ROLE_KEY_DIR, "reference-investor-2.json"));
const wallet = investor.publicKey.toBase58();

function done(step: string, tx: TxResult): void {
  if (!tx.ok) throw new Error(`${step} failed: ${tx.error?.name} (${tx.error?.reason}) ${tx.signature}`);
  console.log(`  ${step}  ${tx.instruction}  ${tx.signature}`);
}

/** Session setup, subscription of the reference investor and activation. */
async function openPool(template: PoolTemplate): Promise<string> {
  const session = await service.createSession(wallet, { template: template.key });
  const poolId = session.poolId;
  console.log(`${template.displayName}: pool ${poolId} on ${cluster}`);
  session.setupTransactions.forEach((tx) => done("세션 생성", tx));
  done("청약", await signAndSend(service, await service.buildSubscribe(poolId, wallet, SUBSCRIBED_UNITS), investor));
  done("풀 활성화", await service.activatePool(poolId));
  return poolId;
}

async function createRetrofitPool(): Promise<string> {
  const poolId = await openPool(POOL_TEMPLATES.baseline);
  done("적격 승인", await service.setEligibility(poolId, secondInvestor.publicKey.toBase58(), true));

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
  return poolId;
}

async function createScrubberPool(): Promise<string> {
  const poolId = await openPool(POOL_TEMPLATES.priceSpread);
  for (const voyage of SCRUBBER_VOYAGES) {
    done(`${voyage.key} 운항보고 제출`, await service.submitVoyage(poolId, voyage.imo, voyage.voyage_no));
    done(`${voyage.key} 검증 승인`, await service.verifyVoyage(poolId, voyage.imo, voyage.voyage_no, true));
    done(`${voyage.key} 정산`, await service.settleVoyage(poolId, voyage.imo, voyage.voyage_no));
  }
  done("분배금 청구", await signAndSend(service, await service.buildClaim(poolId, wallet), investor));
  return poolId;
}

/** True when the pool id is set and its account still exists (a localnet reset removes it). */
async function poolExists(poolId: string): Promise<boolean> {
  if (poolId === "") return false;
  try {
    await service.getPool(poolId);
    return true;
  } catch (error) {
    if (error instanceof ChainError && error.code === "not_found") return false;
    throw error;
  }
}

const previousBundle: ReferenceBundle = existsSync(REFERENCE_TRANSACTIONS_FILE)
  ? (JSON.parse(readFileSync(REFERENCE_TRANSACTIONS_FILE, "utf8")) as ReferenceBundle)
  : {};

/**
 * Keeps or creates one reference pool, checks it and returns its bundle
 * entry: the decoded transaction records, so that the server can list the
 * pool without fetching one body per transaction from a rate-limited endpoint.
 */
async function reference(template: PoolTemplate, configuredId: string, create: () => Promise<string>): Promise<BundledPool> {
  // A pool is kept only while its stored results still equal the reference
  // implementation; one settled by an earlier program version that rounded
  // differently is replaced by a new pool.
  let kept = await poolExists(configuredId);
  if (kept && (await service.getPool(configuredId)).voyages.some((voyage) => voyage.matchesReference === false)) {
    console.log(`${template.displayName}: pool ${configuredId} no longer matches the reference implementation and is replaced`);
    kept = false;
  }
  const poolId = kept ? configuredId : await create();
  if (kept) console.log(`${template.displayName}: pool ${poolId} already exists and is kept`);
  else {
    const supply = (await service.getPool(poolId)).mintSupply;
    done("총량 대사", await service.reconcileSupply(poolId, supply));
  }

  const pool = await service.getPool(poolId);
  const mismatched = pool.voyages.filter((voyage) => voyage.matchesReference === false);
  if (mismatched.length > 0) {
    throw new Error(`on-chain savings differ from the reference implementation: ${mismatched.map((voyage) => `${voyage.imo}-${voyage.voyageNo}`).join(", ")}`);
  }
  if (!pool.supplyMatches) throw new Error(`${template.displayName}: supply reconciliation did not match`);
  console.log(`  voyages: ${pool.voyages.map((voyage) => `${voyage.imo}-${voyage.voyageNo} ${voyage.status}`).join(", ")}`);
  console.log(`  settled ${pool.totals.settledKrw.toLocaleString("ko-KR")}원 over ${pool.totals.settledVoyages} voyages`);

  const bundled = previousBundle[cluster]?.pools.find((entry) => entry.poolId === poolId);
  if (kept && bundled !== undefined) return { ...bundled, name: template.displayName, method: template.method };

  let records = await service.listTransactions(poolId, 100);
  for (let attempt = 0; attempt < 30 && records.some((record) => record.instruction === "unknown"); attempt++) {
    records = await service.listTransactions(poolId, 100);
  }
  if (records.some((record) => record.instruction === "unknown")) {
    throw new Error("could not read every transaction of the reference pool; run the seed again later");
  }
  return { poolId, name: template.displayName, method: template.method, records };
}

// ALPHA_REFERENCE_POOL_ID is the retrofit pool; the scrubber pool is the first of ALPHA_REFERENCE_POOL_IDS.
const retrofit = await reference(POOL_TEMPLATES.baseline, env.ALPHA_REFERENCE_POOL_ID ?? "", createRetrofitPool);
const scrubber = await reference(
  POOL_TEMPLATES.priceSpread,
  (env.ALPHA_REFERENCE_POOL_IDS ?? "").split(",")[0].trim(),
  createScrubberPool,
);

const bundle: ReferenceBundle = { ...previousBundle, [cluster]: { pools: [retrofit, scrubber] } };
writeFileSync(REFERENCE_TRANSACTIONS_FILE, JSON.stringify(bundle, null, 2) + "\n");
console.log(`${retrofit.records.length} + ${scrubber.records.length} transaction records written to ${REFERENCE_TRANSACTIONS_FILE}`);

for (const file of envFilesFor(cluster)) {
  writeEnvFile(file, {
    ...readEnvFile(file),
    ALPHA_REFERENCE_POOL_ID: retrofit.poolId,
    ALPHA_REFERENCE_POOL_IDS: scrubber.poolId,
  });
  console.log(`ALPHA_REFERENCE_POOL_ID=${retrofit.poolId} ALPHA_REFERENCE_POOL_IDS=${scrubber.poolId} written to ${file}`);
}
console.log(
  `rpc: ${transportStats.requests} requests, ${transportStats.rateLimited} rate limited (429), ${transportStats.retries} retries`,
);
