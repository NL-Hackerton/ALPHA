// End-to-end run of a visitor's scrubber session (price-spread method):
// the same API calls as the baseline session, on a pool with one scrubber
// vessel and three voyages.
//
//   tsx scripts/e2e-price-spread.ts --cluster localnet|devnet
//
// Run on its own it writes .private/e2e-<cluster>-price-spread.json;
// scripts/e2e.ts runs it as the last part of the full flow.

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { BN } from "@anchor-lang/core";
import { Connection, Keypair, SystemProgram } from "@solana/web3.js";

import type { ChainService } from "../web/src/chain/contract.ts";
import { POOL_TEMPLATES, PRICES, SCRUBBER_EXPECTED, SCRUBBER_VESSELS, SCRUBBER_VOYAGES } from "../web/src/chain/fixtures.ts";
import { alphaProgram, parsePoolId, poolAddress, vesselAddress, voyageAddress } from "../web/src/chain/program.ts";
import {
  SESSION_TERMS,
  createChainService,
  loadChainConfigFromEnv,
  submitVoyageArgs,
  type ChainConfig,
} from "../web/src/chain/service.ts";
import { transportStats } from "../web/src/chain/transport.ts";
import { ROOT, clusterEnvFile, clusterFromArgs, readEnvFile, signAndSend } from "./lib/cluster-env.ts";
import { createRecorder, sendCustom, type E2eStep } from "./lib/e2e-kit.ts";

export interface PriceSpreadRun {
  poolId: string;
  poolAddressUrl: string;
  poolName: string;
  spreadKrwPerTonne: number;
  /** Units the visitor subscribed: the per-investor cap. */
  visitorUnits: number;
  soldUnits: number;
  sessionCreateMs: number;
  /** Relayer lamports spent by createSession. */
  sessionLamports: number;
  /** Wall time from the start of createSession to the last transaction. */
  flowMs: number;
  /** Relayer lamports spent by the whole session, creation included. */
  lamports: number;
  voyages: {
    key: string;
    imo: number;
    voyageNo: number;
    eligibleFuelKg: number;
    creditableFuelKg: number;
    savingKrw: number;
    payableKrw: number;
    /** Part of the payable that went to the investors' vault. */
    investorsKrw: number;
    /** What this voyage added to the visitor's claimable amount. */
    visitorClaimableKrw: number;
  }[];
  steps: E2eStep[];
  checks: number;
}

export async function runPriceSpreadSession(service: ChainService, config: ChainConfig): Promise<PriceSpreadRun> {
  const program = alphaProgram(new Connection(config.rpcUrl, "confirmed"));
  const roles = (await service.status()).roles;
  const { steps, check, equal, succeeded, rejected, checks } = createRecorder();
  const relayerLamports = async (): Promise<number> => {
    const lamports = (await service.status()).relayerLamports;
    if (lamports === null) throw new Error("relayer balance is unavailable");
    return lamports;
  };

  const template = POOL_TEMPLATES.priceSpread;
  const vessel = SCRUBBER_VESSELS[0];
  const investor = Keypair.generate();
  const wallet = investor.publicKey.toBase58();
  const startLamports = await relayerLamports();
  const startedAt = Date.now();

  // Session: same call as the baseline session, with the template named.
  const session = await service.createSession(wallet, { template: "priceSpread" });
  const sessionCreateMs = Date.now() - startedAt;
  const sessionLamports = startLamports - (await relayerLamports());
  session.setupTransactions.forEach((tx) => succeeded("스크러버 세션 생성", tx));
  const poolId = session.poolId;
  console.log(`  scrubber pool ${poolId}, session created in ${sessionCreateMs} ms, ${sessionLamports} lamports`);
  equal(session.template, "priceSpread", "session template");
  equal(session.method, "priceSpread", "session method");

  let pool = await service.getPool(poolId);
  equal(pool.name, template.name, "pool name");
  equal(pool.status, "Subscribing", "pool status after session");
  equal(pool.targetUnits, vessel.device_capex_krw / SESSION_TERMS.unitPriceKrw, "target units");
  equal(pool.targetUnits - pool.soldUnits, SESSION_TERMS.visitorRoomUnits, "units left for the visitor");
  equal(pool.investorCapKrw, SESSION_TERMS.investorCapKrw, "investor cap");
  equal(pool.vessels.length, 1, "vessels");
  equal(pool.vessels[0].method, "priceSpread", "vessel method");
  equal(pool.vessels[0].priceSpread?.equivalenceBps, vessel.bau_bps, "equivalence correction");
  equal(pool.vessels[0].priceSpread?.meteringErrorBps, vessel.uncertainty_bps, "metering error");
  equal(pool.vessels[0].priceSpread?.dailyMaxFuelKg, vessel.daily_max_fuel_kg, "daily maximum consumption");
  equal(pool.vessels[0].chartererShareBps, vessel.charterer_share_bps, "charterer share");
  equal(pool.voyages.length, SCRUBBER_VOYAGES.length, "voyages");
  check(pool.voyages.every((entry) => entry.method === "priceSpread" && entry.status === "NotSubmitted"), "voyages start as NotSubmitted");
  let me = await service.getInvestor(poolId, wallet);
  check(me.exists && me.eligible && me.tier === 1, "visitor is an approved retail investor");
  equal(me.tkrwBalance, SESSION_TERMS.visitorTkrw, "visitor tKRW");

  // Subscription up to the cap, and one unit past it.
  const units = pool.investorCapKrw / pool.unitPriceKrw;
  succeeded("청약", await signAndSend(service, await service.buildSubscribe(poolId, wallet, units), investor));
  me = await service.getInvestor(poolId, wallet);
  equal(me.units, units, "units after subscription");
  equal(me.remainingCapKrw, 0, "remaining cap at the cap");
  rejected(
    "한도 초과 청약",
    await signAndSend(service, await service.buildSubscribe(poolId, wallet, 1), investor),
    6003,
    "InvestorCapExceeded",
    `1인 한도 ${pool.investorCapKrw.toLocaleString("ko-KR")}원 초과`,
  );

  succeeded("풀 활성화", await service.activatePool(poolId));
  pool = await service.getPool(poolId);
  equal(pool.status, "Active", "pool status after activation");
  const soldUnits = pool.soldUnits;

  // Voyages: submit, (first one) rejected settlement, verify, settle.
  const voyages: PriceSpreadRun["voyages"] = [];
  let toInvestors = 0;
  let claimableSoFar = 0;
  for (const [index, fixture] of SCRUBBER_VOYAGES.entries()) {
    const want = SCRUBBER_EXPECTED.get(fixture.key);
    if (want === undefined) throw new Error(`no expected result for ${fixture.key}`);
    const vesselKey = vesselAddress(poolAddress(parsePoolId(poolId)), fixture.imo);
    const voyageKey = voyageAddress(vesselKey, fixture.voyage_no);
    if (index === 0) {
      // A report row above the registered daily maximum. The voyage total is
      // raised with it, so that only the per-row bound can fail.
      const args = submitVoyageArgs(fixture.program_input);
      const excessKg = 2 * (vessel.daily_max_fuel_kg ?? 0);
      args.fuelConsumedKg = args.fuelConsumedKg.addn(excessKg - args.noonReports[1].fuel10kg * 10);
      args.noonReports[1].fuel10kg = excessKg / 10;
      rejected(
        "일 최대 소모량을 넘는 운항보고",
        await sendCustom(
          service,
          config,
          poolId,
          await program.methods
            .submitVoyage(args)
            .accountsStrict({
              dataProvider: roles.dataProvider,
              payer: roles.relayer,
              vessel: vesselKey,
              voyage: voyageKey,
              systemProgram: SystemProgram.programId,
            })
            .instruction(),
          ["dataProvider"],
        ),
        6033,
        "FuelExceedsDailyMax",
        "구간 소모량이 일 최대 소모량을 넘음",
      );
    }
    succeeded(`${fixture.key} 운항보고 제출`, await service.submitVoyage(poolId, fixture.imo, fixture.voyage_no));
    if (index === 0) {
      // Both prices of the price-spread method must be positive.
      rejected(
        "가격 0으로 검증",
        await sendCustom(
          service,
          config,
          poolId,
          await program.methods
            .verifyVoyage(true, 0, new BN(0), new BN(PRICES.fuel_price_krw_per_tonne.HFO ?? 0), PRICES.price_date)
            .accountsStrict({ verifier: roles.verifier, vessel: vesselKey, voyage: voyageKey })
            .instruction(),
          ["verifier"],
        ),
        6023,
        "InvalidPrice",
        "연료 가격이 0",
      );
      rejected(
        "미검증 항차 정산",
        await service.settleVoyage(poolId, fixture.imo, fixture.voyage_no),
        6008,
        "VoyageNotVerified",
        "검증되지 않은 항차",
      );
    }
    succeeded(`${fixture.key} 검증 승인`, await service.verifyVoyage(poolId, fixture.imo, fixture.voyage_no, true));
    let view = await service.getVoyage(poolId, fixture.imo, fixture.voyage_no);
    const got = view.savings;
    const spread = view.priceSpread;
    if (got === null || spread === null) throw new Error(`${fixture.key}: verified scrubber voyage has no savings`);
    equal(view.status, "Verified", `${fixture.key} verified`);
    equal(got.validDays, want.valid_days, `${fixture.key} valid segments`);
    equal(got.excludedDays, want.excluded_days, `${fixture.key} excluded segments`);
    equal(got.baselineFuelKg, 0, `${fixture.key} has no baseline`);
    equal(got.actualFuelKg, want.actual_fuel_kg, `${fixture.key} eligible fuel`);
    equal(got.creditableSavingKg, want.creditable_saving_kg, `${fixture.key} creditable fuel`);
    equal(got.avoidedCo2Kg, 0, `${fixture.key} avoids no CO2`);
    equal(got.etsSavingKrw, 0, `${fixture.key} has no ETS saving`);
    equal(got.fuelSavingKrw, want.fuel_saving_krw, `${fixture.key} saving`);
    equal(got.payableKrw, want.payable_krw, `${fixture.key} payable`);
    // The server supplies both prices from the price fixture.
    equal(got.fuelPriceKrwPerTonne, PRICES.fuel_price_krw_per_tonne.LFO, `${fixture.key} VLSFO price`);
    equal(got.euaPriceKrwPerTonne, PRICES.fuel_price_krw_per_tonne.HFO, `${fixture.key} HSFO price`);
    equal(view.matchesReference, true, `${fixture.key} matches the reference implementation`);
    // The values a notice of the verification shows: quantity, saving, payable.
    equal(spread.eligibleFuelKg, want.actual_fuel_kg, `${fixture.key} eligible fuel in the price-spread view`);
    equal(spread.savingKrw, want.fuel_saving_krw, `${fixture.key} saving in the price-spread view`);
    equal(spread.payableKrw, want.payable_krw, `${fixture.key} payable in the price-spread view`);
    equal(spread.spreadKrwPerTonne, PRICES.price_spread_krw_per_tonne, `${fixture.key} price spread`);
    equal(spread.substituteCostKrw, want.substitute_cost_krw, `${fixture.key} substitute fuel cost`);
    equal(spread.actualCostKrw, want.actual_cost_krw, `${fixture.key} actual fuel cost`);
    // Saving follows from the gross difference alone.
    equal(
      Math.floor((spread.grossKrw * (10000 - spread.meteringErrorBps)) / 10000),
      want.fuel_saving_krw,
      `${fixture.key} saving follows from the gross difference`,
    );
    check(
      spread.substituteCostKrw - spread.actualCostKrw - spread.grossKrw === 0 ||
        spread.substituteCostKrw - spread.actualCostKrw - spread.grossKrw === 1,
      `${fixture.key} gross difference is the cost difference, less at most 1 KRW`,
    );
    equal(spread.creditableFuelKg, want.creditable_saving_kg, `${fixture.key} creditable fuel in the price-spread view`);
    equal(spread.scrubberOffSegments, want.excluded_reasons.scrubber_off, `${fixture.key} idle segments`);
    equal(spread.shortSegments, want.excluded_reasons.short_hours, `${fixture.key} short segments`);
    equal(
      view.noonReports.filter((row) => row.excludedReason === "스크러버 미가동").length,
      want.excluded_reasons.scrubber_off,
      `${fixture.key} rows marked as scrubber idle`,
    );
    equal(
      view.noonReports.filter((row) => row.scrubberOn === false).length,
      fixture.rows.filter((row) => row.scrubber_on === false).length,
      `${fixture.key} scrubberOn flags`,
    );
    check(view.noonReports.every((row) => row.beaufort <= 12), `${fixture.key} Beaufort shown without the idle bit`);

    succeeded(`${fixture.key} 정산`, await service.settleVoyage(poolId, fixture.imo, fixture.voyage_no));
    view = await service.getVoyage(poolId, fixture.imo, fixture.voyage_no);
    equal(view.status, "Settled", `${fixture.key} settled`);
    const split = view.distribution;
    if (split === null) throw new Error(`${fixture.key}: settled voyage has no distribution`);
    equal(split.feeKrw + split.reserveKrw + split.investorsKrw + split.ownerKrw, want.payable_krw, `${fixture.key} distribution sums to the payable`);
    toInvestors += split.investorsKrw;

    // The visitor's claim grows by its share of this voyage's investor part.
    const claimable = (await service.getInvestor(poolId, wallet)).claimableKrw;
    const added = claimable - claimableSoFar;
    check(
      Math.abs(added - (split.investorsKrw * units) / soldUnits) < 1,
      `${fixture.key}: claimable grew by ${added}, not by the holding ratio of ${split.investorsKrw}`,
    );
    claimableSoFar = claimable;
    voyages.push({
      key: fixture.key,
      imo: fixture.imo,
      voyageNo: fixture.voyage_no,
      eligibleFuelKg: got.actualFuelKg,
      creditableFuelKg: got.creditableSavingKg,
      savingKrw: got.fuelSavingKrw,
      payableKrw: got.payableKrw,
      investorsKrw: split.investorsKrw,
      visitorClaimableKrw: added,
    });
  }
  check(voyages.some((entry) => entry.payableKrw === 0), "one scrubber voyage settles at 0 KRW");

  pool = await service.getPool(poolId);
  equal(pool.totals.settledVoyages, SCRUBBER_VOYAGES.length, "every voyage settled");
  equal(pool.totals.settledKrw, template.payableTotalKrw, "settled total");
  equal(pool.totals.savedFuelKg, 0, "a scrubber adds no saved fuel to the vessel totals");
  equal(pool.totals.avoidedCo2Kg, 0, "a scrubber adds no avoided CO2 to the vessel totals");
  equal(pool.totalDistributedKrw, toInvestors, "total distributed equals the investor parts");
  equal(pool.vaultKrw, toInvestors, "distribution vault holds the investor parts");

  // Claim after all three voyages.
  me = await service.getInvestor(poolId, wallet);
  equal(me.claimableKrw, claimableSoFar, "claimable before the claim");
  check(Math.abs(claimableSoFar - (toInvestors * units) / soldUnits) < SCRUBBER_VOYAGES.length, "claim equals the holding ratio of the distributed total");
  const tkrwBefore = me.tkrwBalance;
  succeeded("분배금 청구", await signAndSend(service, await service.buildClaim(poolId, wallet), investor));
  me = await service.getInvestor(poolId, wallet);
  equal(me.tkrwBalance - tkrwBefore, claimableSoFar, "tKRW received by the claim");
  equal(me.claimableKrw, 0, "claimable after the claim");

  // Transfers and their rejections.
  const moved = 100;
  succeeded(
    "명의 변경",
    await signAndSend(service, await service.buildTransfer(poolId, wallet, session.counterparty, moved), investor),
  );
  const counterparty = await service.getInvestor(poolId, session.counterparty);
  equal(counterparty.units, SESSION_TERMS.counterpartyUnits + moved, "recipient units after transfer");
  rejected(
    "받는 쪽 한도 초과 명의 변경",
    await signAndSend(
      service,
      await service.buildTransfer(poolId, wallet, session.counterparty, pool.investorCapKrw / pool.unitPriceKrw - counterparty.units + 1),
      investor,
    ),
    6003,
    "InvestorCapExceeded",
    `받는 지갑의 1인 한도 ${pool.investorCapKrw.toLocaleString("ko-KR")}원 초과`,
  );
  rejected(
    "미적격 지갑 명의 변경",
    await signAndSend(service, await service.buildTransfer(poolId, wallet, session.ineligibleWallet, moved), investor),
    6002,
    "NotEligible",
    "받는 지갑이 적격 투자자가 아님",
  );
  rejected(
    "승인된 적 없는 지갑 명의 변경",
    await signAndSend(service, await service.buildTransfer(poolId, wallet, session.unapprovedWallet, moved), investor),
    3012,
    "AccountNotInitialized",
    "적격 승인을 받지 않은 지갑",
  );
  equal((await service.getInvestor(poolId, wallet)).units, units - moved, "units after the transfers");
  const flowMs = Date.now() - startedAt;

  // Receipts of the setup transactions come from the pool's list, which must hold every step.
  let records = await service.listTransactions(poolId, 100);
  for (let attempt = 0; attempt < 30 && records.some((record) => record.instruction === "unknown"); attempt++) {
    records = await service.listTransactions(poolId, 100);
  }
  for (const { step, tx } of steps) {
    const record = records.find((entry) => entry.signature === tx.signature);
    if (record === undefined) throw new Error(`check failed: ${step} is missing from the pool's transaction list`);
    tx.feeLamports ??= record.feeLamports;
    tx.computeUnits ??= record.computeUnits;
    equal(record.ok, tx.ok, `${step} listed ok`);
    equal(record.instruction, tx.instruction, `${step} listed instruction`);
  }

  return {
    poolId,
    poolAddressUrl: service.explorerAddress(pool.address),
    poolName: template.displayName,
    spreadKrwPerTonne: PRICES.price_spread_krw_per_tonne,
    visitorUnits: units,
    soldUnits,
    sessionCreateMs,
    sessionLamports,
    flowMs,
    lamports: startLamports - (await relayerLamports()),
    voyages,
    steps,
    checks: checks(),
  };
}

export function summarize(run: PriceSpreadRun): string {
  const rejectedCount = run.steps.filter((entry) => entry.expected === "거절").length;
  return (
    `scrubber session ${run.poolId}: ${run.checks} checks, ${run.steps.length - rejectedCount} successful and ${rejectedCount} rejected transactions; ` +
    `payables ${run.voyages.map((entry) => entry.payableKrw.toLocaleString("ko-KR")).join(" / ")} KRW; ` +
    `visitor (${run.visitorUnits.toLocaleString("ko-KR")} of ${run.soldUnits.toLocaleString("ko-KR")} units) claimable per voyage ` +
    `${run.voyages.map((entry) => entry.visitorClaimableKrw.toLocaleString("ko-KR")).join(" / ")} KRW; ` +
    `session ${(run.sessionLamports / 1e9).toFixed(6)} SOL in ${(run.sessionCreateMs / 1000).toFixed(1)} s, ` +
    `whole flow ${(run.lamports / 1e9).toFixed(6)} SOL in ${(run.flowMs / 1000).toFixed(0)} s`
  );
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cluster = clusterFromArgs(process.argv);
  const config = loadChainConfigFromEnv(readEnvFile(clusterEnvFile(cluster)));
  const run = await runPriceSpreadSession(createChainService(config), config);
  const reportFile = join(ROOT, ".private", `e2e-${cluster}-price-spread.json`);
  writeFileSync(reportFile, JSON.stringify({ cluster, rpc: { ...transportStats }, ...run }, null, 2) + "\n");
  console.log(summarize(run));
  console.log(`rpc: ${transportStats.requests} requests, ${transportStats.rateLimited} rate limited (429), ${transportStats.retries} retries`);
  console.log(`report: ${reportFile}`);
}
