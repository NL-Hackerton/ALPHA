// Typed access to the mock fixtures synced from data/ (scripts/sync-data.ts).

import { createHash } from "node:crypto";

import { rawExpected, rawPrices, rawVessels, rawVoyages } from "./fixtures/index.ts";
import type {
  BaselineCurve,
  FuelGrade,
  LoadingCondition,
  NoonReport,
  PriceSpreadResult,
  SavingsResult,
} from "./reference/savings.ts";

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
  /** Two curves (laden, ballast); empty for a price-spread vessel, which has no baseline. */
  baseline: CurveFixture[];
  /** Price-spread vessel only: upper bound on consumption per 24 hours, enforced on report rows. */
  daily_max_fuel_kg?: number;
  max_beaufort: number;
  min_hours_x10: number;
  bau_bps: number;
  uncertainty_bps: number;
  charterer_share_bps: number;
  voyages: string[];
}

export interface ReportRowFixture {
  /** Present on the rows of a scrubber vessel only. */
  scrubber_on?: boolean;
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
  /** Low-sulphur minus high-sulphur price: the price input of the price-spread method. */
  price_spread_krw_per_tonne: number;
}

export const POOL_NAME: string = rawVessels.pool.name;
export const VESSELS = rawVessels.vessels as VesselFixture[];
export const PRICES = rawPrices as PricesFixture;

const voyagesByKey = rawVoyages as Record<string, { summary: unknown; rows: ReportRowFixture[] }>;

function voyagesOf(vessels: readonly VesselFixture[]): VoyageFixture[] {
  return vessels.flatMap((vessel) =>
    vessel.voyages.map((key) => {
      const entry = voyagesByKey[key];
      if (entry === undefined) throw new Error(`fixture voyage ${key} is listed in vessels.json but was not synced`);
      return { ...(entry.summary as Omit<VoyageFixture, "rows">), rows: entry.rows };
    }),
  );
}

/** Every fixture voyage of the retrofit pool in vessel order, then voyage order. */
export const VOYAGES: VoyageFixture[] = voyagesOf(VESSELS);

export const EXPECTED = new Map<string, SavingsResult>(
  rawExpected.voyages.map((voyage) => [voyage.key, voyage.result as SavingsResult]),
);

// The scrubber vessel has no baseline curves and no wind filter; the wind
// limit is registered at its maximum because the method does not read it.
export const SCRUBBER_VESSELS: VesselFixture[] = rawVessels.price_spread_pool.vessels.map((vessel) => ({
  ...vessel,
  fuel_grade: vessel.fuel_grade as FuelGrade,
  baseline: [],
  max_beaufort: 12,
}));
export const SCRUBBER_VOYAGES: VoyageFixture[] = voyagesOf(SCRUBBER_VESSELS);
export const SCRUBBER_EXPECTED = new Map<string, PriceSpreadResult>(
  rawExpected.price_spread_voyages.map((voyage) => [voyage.key, voyage.result as PriceSpreadResult]),
);

export type PoolTemplateKey = "baseline" | "priceSpread";
export type SavingMethod = "baseline" | "priceSpread";

/** What a demo pool is made from: its name, vessels and voyages. */
export interface PoolTemplate {
  key: PoolTemplateKey;
  /** On-chain pool name (at most 32 bytes). */
  name: string;
  /** Display name, marked as mock. */
  displayName: string;
  method: SavingMethod;
  vessels: VesselFixture[];
  voyages: VoyageFixture[];
  /** Sum of the payables of every voyage: what the charterer needs to settle them all. */
  payableTotalKrw: number;
}

function payableTotal(results: Iterable<{ payable_krw: number }>): number {
  let total = 0;
  for (const result of results) total += result.payable_krw;
  return total;
}

export const POOL_TEMPLATES: Record<PoolTemplateKey, PoolTemplate> = {
  baseline: {
    key: "baseline",
    name: POOL_NAME,
    displayName: `${POOL_NAME}(모의)`,
    method: "baseline",
    vessels: VESSELS,
    voyages: VOYAGES,
    payableTotalKrw: payableTotal(EXPECTED.values()),
  },
  priceSpread: {
    key: "priceSpread",
    name: rawVessels.price_spread_pool.name,
    displayName: rawVessels.price_spread_pool.display_name_ko,
    method: "priceSpread",
    vessels: SCRUBBER_VESSELS,
    voyages: SCRUBBER_VOYAGES,
    payableTotalKrw: payableTotal(SCRUBBER_EXPECTED.values()),
  },
};

/** Vessels and voyages of every template; IMO numbers are unique across them. */
export const ALL_VESSELS: VesselFixture[] = Object.values(POOL_TEMPLATES).flatMap((template) => template.vessels);
export const ALL_VOYAGES: VoyageFixture[] = Object.values(POOL_TEMPLATES).flatMap((template) => template.voyages);

export function findVesselFixture(imo: number): VesselFixture | undefined {
  return ALL_VESSELS.find((vessel) => vessel.imo === imo);
}

export function findVoyageFixture(imo: number, voyageNo: number): VoyageFixture | undefined {
  return ALL_VOYAGES.find((voyage) => voyage.imo === imo && voyage.voyage_no === voyageNo);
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
    ...(vessel.daily_max_fuel_kg === undefined ? {} : { daily_max_fuel_kg: vessel.daily_max_fuel_kg }),
    bau_bps: vessel.bau_bps,
    uncertainty_bps: vessel.uncertainty_bps,
    charterer_share_bps: vessel.charterer_share_bps,
  };
  return createHash("sha256").update(JSON.stringify(protocol)).digest();
}
