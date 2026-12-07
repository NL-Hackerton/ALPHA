// Builds the fixed reference pool shown on the first screen: a pool that has
// gone through the whole flow and holds one voyage in every state.
//
//   tsx scripts/seed-reference.ts --cluster localnet|devnet
//
// Voyage states left on chain
// - last voyage of the last vessel: rejected by the verifier
// - last voyage of the first vessel: verified, not settled
// - every other voyage: settled (the device-fault voyage settles at 0 KRW)
//
// Writes ALPHA_REFERENCE_POOL_ID into the cluster's env files.

import { join } from "node:path";

import type { TxResult } from "../web/src/chain/contract.ts";
import { VESSELS, VOYAGES } from "../web/src/chain/fixtures.ts";
import { createChainService, loadChainConfigFromEnv } from "../web/src/chain/service.ts";
import {
  ROLE_KEY_DIR,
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

const pool = await service.getPool(poolId);
const states = pool.voyages.map((voyage) => `${voyage.imo}-${voyage.voyageNo} ${voyage.status}`).join(", ");
const mismatched = pool.voyages.filter((voyage) => voyage.matchesReference === false);
if (mismatched.length > 0) {
  throw new Error(`on-chain savings differ from the reference implementation: ${mismatched.map((voyage) => `${voyage.imo}-${voyage.voyageNo}`).join(", ")}`);
}
if (!pool.supplyMatches) throw new Error("supply reconciliation did not match");

for (const file of envFilesFor(cluster)) {
  writeEnvFile(file, { ...readEnvFile(file), ALPHA_REFERENCE_POOL_ID: poolId });
  console.log(`ALPHA_REFERENCE_POOL_ID=${poolId} written to ${file}`);
}
console.log(`voyages: ${states}`);
console.log(
  `settled ${pool.totals.settledKrw.toLocaleString("ko-KR")}원 over ${pool.totals.settledVoyages} voyages, ` +
    `saved fuel ${pool.totals.savedFuelKg.toLocaleString("ko-KR")} kg, avoided CO2 ${pool.totals.avoidedCo2Kg.toLocaleString("ko-KR")} kg`,
);
