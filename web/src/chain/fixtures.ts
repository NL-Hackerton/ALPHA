// Typed access to the mock fixtures synced from data/ (scripts/sync-data.ts).

import { createHash } from "node:crypto";

import { rawExpected, rawPrices, rawVessels, rawVoyages } from "./fixtures/index.ts";
import type { BaselineCurve, FuelGrade, LoadingCondition, NoonReport, SavingsResult } from "./reference/savings.ts";

export interface CurveFixture extends BaselineCurve {
  fuel_kg_per_day: number[];
  fit_a_micro: number;
  fit_n_milli: number;
  fit_r2_bps: number;
  baseline_days: number;
}

export interface VesselFixture {
  imo: number;
  name: string;
  name_ko: string;
  ship_type: string;
  dwt: number;
  device_kind_code: number;
  device_ko: string;
  device_capex_krw: number;
  fuel_grade: FuelGrade;
  baseline: CurveFixture[];
  max_beaufort: number;
  min_hours_x10: number;
  bau_bps: number;
  uncertainty_bps: number;
  charterer_share_bps: number;
  voyages: string[];
}

export interface ReportRowFixture {
  date_utc: string;
  distance_nm: number;
  hours: number;
  speed_kn: number;
  beaufort: number;
  me_fuel_t: number;
}

export interface VoyageFixture {
  key: string;
  imo: number;
  voyage_no: number;
  loading_condition: LoadingCondition;
  eu_coverage_bps: number;
  eu_mrv: {
    port_of_departure: { locode: string; name: string };
    port_of_arrival: { locode: string; name: string };
  };
  program_input: {
    voyage_no: number;
    loading_condition: number;
    departure_port: string;
    arrival_port: string;
    departure_ts: number;
    arrival_ts: number;
    distance_nm_x10: number;
    hours_at_sea_x10: number;
    cargo_tonnes: number;
    fuel_grade: FuelGrade;
    fuel_consumed_kg: number;
    eu_coverage_bps: number;
    report_hash: string;
    noon_reports: NoonReport[];
  };
  rows: ReportRowFixture[];
}

export interface PricesFixture {
  price_date: number;
  eua_price_krw_per_tonne: number;
  fuel_price_krw_per_tonne: Partial<Record<FuelGrade, number>>;
}

export const POOL_NAME: string = rawVessels.pool.name;
export const VESSELS = rawVessels.vessels as VesselFixture[];
export const PRICES = rawPrices as PricesFixture;

const voyagesByKey = rawVoyages as Record<string, { summary: unknown; rows: ReportRowFixture[] }>;

/** Every fixture voyage in vessel order, then voyage order. */
export const VOYAGES: VoyageFixture[] = VESSELS.flatMap((vessel) =>
  vessel.voyages.map((key) => {
    const entry = voyagesByKey[key];
    if (entry === undefined) throw new Error(`fixture voyage ${key} is listed in vessels.json but was not synced`);
    return { ...(entry.summary as Omit<VoyageFixture, "rows">), rows: entry.rows };
  }),
);

export const EXPECTED = new Map<string, SavingsResult>(
  rawExpected.voyages.map((voyage) => [voyage.key, voyage.result as SavingsResult]),
);

export function findVesselFixture(imo: number): VesselFixture | undefined {
  return VESSELS.find((vessel) => vessel.imo === imo);
}

export function findVoyageFixture(imo: number, voyageNo: number): VoyageFixture | undefined {
  return VOYAGES.find((voyage) => voyage.imo === imo && voyage.voyage_no === voyageNo);
}

// The mock data has no Schedule II document, so the hash registered on chain
// commits to the measurement parameters such a document would fix: the two
// baseline curves, the filters and the deduction and sharing ratios.
export function protocolHash(vessel: VesselFixture): Buffer {
  const protocol = {
    imo: vessel.imo,
    baseline: vessel.baseline.map((curve) => ({
      min_speed_centikn: curve.min_speed_centikn,
      step_centikn: curve.step_centikn,
      fuel_kg_per_day: curve.fuel_kg_per_day,
    })),
    max_beaufort: vessel.max_beaufort,
    min_hours_x10: vessel.min_hours_x10,
    bau_bps: vessel.bau_bps,
    uncertainty_bps: vessel.uncertainty_bps,
    charterer_share_bps: vessel.charterer_share_bps,
  };
  return createHash("sha256").update(JSON.stringify(protocol)).digest();
}
