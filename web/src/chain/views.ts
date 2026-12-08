// Conversion of decoded accounts and fixtures into the contract views.

import type { PublicKey } from "@solana/web3.js";

import type {
  BaselineCurveView,
  FuelGrade,
  LoadingCondition,
  NoonReportRow,
  PoolStatus,
  VesselView,
  VoyageStatus,
  VoyageView,
} from "./contract.ts";
import type { VesselFixture, VoyageFixture } from "./fixtures.ts";
import type { BaselineCurveData, VesselAccount, VoyageAccount } from "./program.ts";
import {
  DAILY_MAX_POINT,
  DEVICE_KIND_SCRUBBER,
  SCRUBBER_OFF_FLAG,
  computePriceSpreadSavings,
  computeSavings,
  type DayStatus,
  type PriceSpreadDayStatus,
  type FuelGrade as ReferenceFuelGrade,
  type SavingsResult,
} from "./reference/savings.ts";

const DEFAULT_PUBKEY = "11111111111111111111111111111111";

const REFERENCE_GRADE: Record<FuelGrade, ReferenceFuelGrade> = { Hfo: "HFO", Lfo: "LFO", MdoMgo: "MDO_MGO", Lng: "LNG" };
const FIXTURE_GRADE: Record<ReferenceFuelGrade, FuelGrade> = { HFO: "Hfo", LFO: "Lfo", MDO_MGO: "MdoMgo", LNG: "Lng" };
const EXCLUSION: Record<DayStatus, NoonReportRow["excluded"]> = {
  valid: null,
  weather: "Beaufort",
  short_hours: "Hours",
  speed_out_of_range: "SpeedRange",
};

// One Korean line per exclusion; `excluded` keeps its three baseline codes,
// so a scrubber-off segment is told apart by the reason alone.
const EXCLUSION_REASON: Record<DayStatus | PriceSpreadDayStatus, string | null> = {
  valid: null,
  weather: "기상 제외(보퍼트 초과)",
  short_hours: "항해 시간 부족",
  speed_out_of_range: "유효 속력 범위 밖",
  scrubber_off: "스크러버 미가동",
};

/** Anchor decodes a unit enum variant as `{ variantName: {} }`. */
function variant<T extends string>(value: object): T {
  const key = Object.keys(value)[0];
  return (key.charAt(0).toUpperCase() + key.slice(1)) as T;
}

export function poolStatus(value: object): PoolStatus {
  return variant<PoolStatus>(value);
}

function hex(bytes: readonly number[]): string {
  return Buffer.from(bytes).toString("hex");
}

function signerOrNull(key: PublicKey): string | null {
  const address = key.toBase58();
  return address === DEFAULT_PUBKEY ? null : address;
}

function curveView(curve: BaselineCurveData, loadingCondition: LoadingCondition): BaselineCurveView {
  return {
    loadingCondition,
    minSpeedKn: curve.minSpeedCentikn / 100,
    maxSpeedKn: (curve.minSpeedCentikn + 15 * curve.stepCentikn) / 100,
    stepKn: curve.stepCentikn / 100,
    fuelKgPerDay: [...curve.fuelKgPerDay],
    fitA: curve.fitAMicro.toNumber() / 1e6,
    fitN: curve.fitNMilli / 1000,
    fitR2: curve.fitR2Bps / 10000,
    baselineDays: curve.baselineDays,
  };
}

export function vesselView(address: PublicKey, vessel: VesselAccount, fixture: VesselFixture): VesselView {
  const priceSpread = vessel.deviceKind === DEVICE_KIND_SCRUBBER;
  return {
    method: priceSpread ? "priceSpread" : "baseline",
    priceSpread: priceSpread
      ? {
          equivalenceBps: vessel.bauBps,
          meteringErrorBps: vessel.uncertaintyBps,
          dailyMaxFuelKg: vessel.baseline[0].fuelKgPerDay[DAILY_MAX_POINT],
        }
      : null,
    address: address.toBase58(),
    imo: vessel.imo,
    name: vessel.name,
    displayName: fixture.name_ko,
    shipType: fixture.ship_type,
    dwt: fixture.dwt,
    deviceKind: fixture.device_ko,
    deviceCostKrw: fixture.device_capex_krw,
    owner: vessel.owner.toBase58(),
    charterer: vessel.charterer.toBase58(),
    dataProvider: vessel.dataProvider.toBase58(),
    verifier: vessel.verifier.toBase58(),
    baseline: [curveView(vessel.baseline[0], "Laden"), curveView(vessel.baseline[1], "Ballast")],
    maxBeaufort: vessel.maxBeaufort,
    minHours: vessel.minHoursX10 / 10,
    bauBps: vessel.bauBps,
    uncertaintyBps: vessel.uncertaintyBps,
    chartererShareBps: vessel.chartererShareBps,
    protocolHash: hex(vessel.protocolHash),
    voyageCount: vessel.voyageCount,
    savedFuelKg: vessel.savedFuelKg.toNumber(),
    avoidedCo2Kg: vessel.avoidedCo2Kg.toNumber(),
    settledKrw: vessel.settledKrw.toNumber(),
  };
}

function fixtureRows(fixture: VoyageFixture): NoonReportRow[] {
  return fixture.rows.map((row) => ({
    dateUtc: row.date_utc,
    distanceNm: row.distance_nm,
    hours: row.hours,
    speedKn: row.speed_kn,
    beaufort: row.beaufort,
    fuelTonnes: row.me_fuel_t,
    excluded: null,
    excludedReason: null,
    scrubberOn: row.scrubber_on ?? null,
  }));
}

/** View of a fixture voyage that has no account on chain yet. */
export function pendingVoyageView(poolId: string, fixture: VoyageFixture): VoyageView {
  const input = fixture.program_input;
  return {
    // Only a scrubber vessel's report rows say whether the scrubber ran.
    method: fixture.rows.some((row) => row.scrubber_on !== undefined) ? "priceSpread" : "baseline",
    priceSpread: null,
    address: null,
    poolId,
    imo: fixture.imo,
    voyageNo: fixture.voyage_no,
    status: "NotSubmitted",
    departurePort: input.departure_port,
    departurePortName: fixture.eu_mrv.port_of_departure.name,
    arrivalPort: input.arrival_port,
    arrivalPortName: fixture.eu_mrv.port_of_arrival.name,
    departureTs: input.departure_ts,
    arrivalTs: input.arrival_ts,
    distanceNm: input.distance_nm_x10 / 10,
    hoursAtSea: input.hours_at_sea_x10 / 10,
    cargoTonnes: input.cargo_tonnes,
    loadingCondition: fixture.loading_condition === "laden" ? "Laden" : "Ballast",
    fuelGrade: FIXTURE_GRADE[input.fuel_grade],
    fuelConsumedKg: input.fuel_consumed_kg,
    euCoverageBps: input.eu_coverage_bps,
    reportHash: input.report_hash,
    noonReports: fixtureRows(fixture),
    savings: null,
    distribution: null,
    rejectReasonCode: null,
    submittedBy: null,
    verifiedBy: null,
    settledBy: null,
    submittedAt: 0,
    verifiedAt: 0,
    settledAt: 0,
    matchesReference: null,
  };
}

// Recomputes the saving from what is stored on chain (vessel parameters, noon
// reports and the prices the verifier supplied) with the reference
// implementation.
function referenceSavings(vessel: VesselAccount, voyage: VoyageAccount): SavingsResult {
  const grade = REFERENCE_GRADE[variant<FuelGrade>(voyage.fuelGrade)];
  return computeSavings(
    {
      baseline: vessel.baseline.map((curve) => ({
        min_speed_centikn: curve.minSpeedCentikn,
        step_centikn: curve.stepCentikn,
        fuel_kg_per_day: curve.fuelKgPerDay,
      })),
      max_beaufort: vessel.maxBeaufort,
      min_hours_x10: vessel.minHoursX10,
      bau_bps: vessel.bauBps,
      uncertainty_bps: vessel.uncertaintyBps,
      charterer_share_bps: vessel.chartererShareBps,
    },
    {
      loading_condition: variant<LoadingCondition>(voyage.loadingCondition) === "Laden" ? "laden" : "ballast",
      fuel_grade: grade,
      eu_coverage_bps: voyage.euCoverageBps,
      noon_reports: voyage.noonReports.map((report) => ({
        speed_centikn: report.speedCentikn,
        hours_x10: report.hoursX10,
        fuel_10kg: report.fuel10kg,
        beaufort: report.beaufort,
      })),
    },
    {
      price_date: voyage.priceDate,
      eua_price_krw_per_tonne: voyage.euaPriceKrwPerTonne.toNumber(),
      fuel_price_krw_per_tonne: { [grade]: voyage.fuelPriceKrwPerTonne.toNumber() },
    },
  );
}

/** floor(max(0, Q × VLSFO × (10000 − bau_bps) − Q × HSFO × 10000) / 10^7), as verify_voyage computes it. */
function priceSpreadGross(fuelKg: number, vlsfoKrw: number, hsfoKrw: number, equivalenceBps: number): number {
  const quantity = BigInt(fuelKg);
  const substitute = quantity * BigInt(vlsfoKrw) * BigInt(10000 - equivalenceBps);
  const actual = quantity * BigInt(hsfoKrw) * 10000n;
  return substitute > actual ? Number((substitute - actual) / 10000000n) : 0;
}

export function voyageView(
  poolId: string,
  address: PublicKey,
  vessel: VesselAccount,
  voyage: VoyageAccount,
  fixture: VoyageFixture,
): VoyageView {
  const status = variant<Exclude<VoyageStatus, "NotSubmitted">>(voyage.status);
  const verified = status === "Verified" || status === "Settled";
  const priceSpread = vessel.deviceKind === DEVICE_KIND_SCRUBBER;
  const reports = voyage.noonReports.map((report) => ({
    speed_centikn: report.speedCentikn,
    hours_x10: report.hoursX10,
    fuel_10kg: report.fuel10kg,
    beaufort: report.beaufort,
  }));
  // Recomputed from what is stored on chain, by the method the vessel is registered for.
  const reference = priceSpread
    ? computePriceSpreadSavings(
        {
          min_hours_x10: vessel.minHoursX10,
          bau_bps: vessel.bauBps,
          uncertainty_bps: vessel.uncertaintyBps,
          charterer_share_bps: vessel.chartererShareBps,
        },
        reports,
        {
          vlsfo_price_krw_per_tonne: voyage.fuelPriceKrwPerTonne.toNumber(),
          hsfo_price_krw_per_tonne: voyage.euaPriceKrwPerTonne.toNumber(),
        },
      )
    : referenceSavings(vessel, voyage);

  const savings = verified
    ? {
        validDays: voyage.validDays,
        excludedDays: voyage.excludedDays,
        baselineFuelKg: voyage.baselineFuelKg.toNumber(),
        adjustedBaselineKg: voyage.adjustedBaselineKg.toNumber(),
        actualFuelKg: voyage.actualFuelKg.toNumber(),
        creditableSavingKg: voyage.creditableSavingKg.toNumber(),
        avoidedCo2Kg: voyage.avoidedCo2Kg.toNumber(),
        emissionFactor: voyage.emissionFactorX1000 / 1000,
        fuelSavingKrw: voyage.fuelSavingKrw.toNumber(),
        etsSavingKrw: voyage.etsSavingKrw.toNumber(),
        payableKrw: voyage.payableKrw.toNumber(),
        fuelPriceKrwPerTonne: voyage.fuelPriceKrwPerTonne.toNumber(),
        euaPriceKrwPerTonne: voyage.euaPriceKrwPerTonne.toNumber(),
        priceDate: voyage.priceDate,
      }
    : null;

  const matchesReference =
    savings === null
      ? null
      : savings.validDays === reference.valid_days &&
        savings.excludedDays === reference.excluded_days &&
        savings.baselineFuelKg === reference.baseline_fuel_kg &&
        savings.adjustedBaselineKg === reference.adjusted_baseline_kg &&
        savings.actualFuelKg === reference.actual_fuel_kg &&
        savings.creditableSavingKg === reference.creditable_saving_kg &&
        savings.avoidedCo2Kg === reference.avoided_co2_kg &&
        voyage.emissionFactorX1000 === reference.emission_factor_x1000 &&
        savings.fuelSavingKrw === reference.fuel_saving_krw &&
        savings.etsSavingKrw === reference.ets_saving_krw &&
        savings.payableKrw === reference.payable_krw;

  // Dates and distances exist only in the source CSV; everything else is
  // shown as stored on chain.
  const noonReports = voyage.noonReports.map((report, index): NoonReportRow => {
    const row = fixture.rows[index];
    const dayStatus = reference.day_status[index];
    return {
      dateUtc: row?.date_utc ?? "",
      distanceNm: row?.distance_nm ?? 0,
      hours: report.hoursX10 / 10,
      speedKn: report.speedCentikn / 100,
      beaufort: report.beaufort & ~SCRUBBER_OFF_FLAG,
      fuelTonnes: report.fuel10kg / 100,
      excluded: dayStatus === "scrubber_off" ? null : EXCLUSION[dayStatus],
      excludedReason: EXCLUSION_REASON[dayStatus],
      scrubberOn: priceSpread ? (report.beaufort & SCRUBBER_OFF_FLAG) === 0 : null,
    };
  });

  const priceSpreadView =
    priceSpread && savings !== null
      ? {
          eligibleFuelKg: savings.actualFuelKg,
          scrubberOffSegments: noonReports.filter((row) => row.excludedReason === EXCLUSION_REASON.scrubber_off).length,
          shortSegments: noonReports.filter((row) => row.excluded === "Hours").length,
          equivalenceBps: vessel.bauBps,
          meteringErrorBps: vessel.uncertaintyBps,
          vlsfoPriceKrwPerTonne: savings.fuelPriceKrwPerTonne,
          hsfoPriceKrwPerTonne: savings.euaPriceKrwPerTonne,
          spreadKrwPerTonne: savings.fuelPriceKrwPerTonne - savings.euaPriceKrwPerTonne,
          // Not stored on chain: both follow from the stored quantity, prices and coefficient.
          substituteCostKrw: "substitute_cost_krw" in reference ? reference.substitute_cost_krw : 0,
          actualCostKrw: "actual_cost_krw" in reference ? reference.actual_cost_krw : 0,
          grossKrw: priceSpreadGross(savings.actualFuelKg, savings.fuelPriceKrwPerTonne, savings.euaPriceKrwPerTonne, vessel.bauBps),
          creditableFuelKg: savings.creditableSavingKg,
          savingKrw: savings.fuelSavingKrw,
          payableKrw: savings.payableKrw,
        }
      : null;

  return {
    method: priceSpread ? "priceSpread" : "baseline",
    priceSpread: priceSpreadView,
    address: address.toBase58(),
    poolId,
    imo: vessel.imo,
    voyageNo: voyage.voyageNo,
    status,
    departurePort: Buffer.from(voyage.departurePort).toString("ascii"),
    departurePortName: fixture.eu_mrv.port_of_departure.name,
    arrivalPort: Buffer.from(voyage.arrivalPort).toString("ascii"),
    arrivalPortName: fixture.eu_mrv.port_of_arrival.name,
    departureTs: voyage.departureTs.toNumber(),
    arrivalTs: voyage.arrivalTs.toNumber(),
    distanceNm: voyage.distanceNmX10 / 10,
    hoursAtSea: voyage.hoursAtSeaX10 / 10,
    cargoTonnes: voyage.cargoTonnes,
    loadingCondition: variant<LoadingCondition>(voyage.loadingCondition),
    fuelGrade: variant<FuelGrade>(voyage.fuelGrade),
    fuelConsumedKg: voyage.fuelConsumedKg.toNumber(),
    euCoverageBps: voyage.euCoverageBps,
    reportHash: hex(voyage.reportHash),
    noonReports,
    savings,
    distribution:
      status === "Settled"
        ? {
            feeKrw: voyage.feeKrw.toNumber(),
            reserveKrw: voyage.reserveKrw.toNumber(),
            investorsKrw: voyage.investorsKrw.toNumber(),
            ownerKrw: voyage.ownerKrw.toNumber(),
          }
        : null,
    rejectReasonCode: status === "Rejected" ? voyage.reasonCode : null,
    submittedBy: signerOrNull(voyage.submittedBy),
    verifiedBy: signerOrNull(voyage.verifiedBy),
    settledBy: signerOrNull(voyage.settledBy),
    submittedAt: voyage.submittedAt.toNumber(),
    verifiedAt: voyage.verifiedAt.toNumber(),
    settledAt: voyage.settledAt.toNumber(),
    matchesReference,
  };
}
