// Reference implementation of the saving calculation (docs/PROGRAM.md section 4).
// Integer arithmetic only: every product is exact in BigInt and every
// division floors, in the same order as `programs/alpha/src/math.rs`.

export type FuelGrade = "HFO" | "LFO" | "MDO_MGO" | "LNG";

/** EU MRV tank-to-wake CO2 factors, kg CO2 per kg fuel × 1000. */
export const EMISSION_FACTOR_X1000: Record<FuelGrade, number> = {
  HFO: 3114,
  LFO: 3151,
  MDO_MGO: 3206,
  LNG: 2750,
};

export const CURVE_POINTS = 16;

export interface NoonReport {
  speed_centikn: number;
  hours_x10: number;
  fuel_10kg: number;
  beaufort: number;
}

/** One speed-fuel baseline, sampled at `min_speed_centikn + i × step_centikn`. */
export interface BaselineCurve {
  min_speed_centikn: number;
  step_centikn: number;
  fuel_kg_per_day: readonly number[];
}

export type LoadingCondition = "laden" | "ballast";

/** Index of each loading condition in `VesselParams.baseline`, equal to the program enum value. */
export const LOADING_CONDITION_INDEX: Record<LoadingCondition, number> = { laden: 0, ballast: 1 };

export interface VesselParams {
  /** Index 0 = laden, 1 = ballast. */
  baseline: readonly BaselineCurve[];
  max_beaufort: number;
  min_hours_x10: number;
  bau_bps: number;
  uncertainty_bps: number;
  charterer_share_bps: number;
}

export interface VoyageInput {
  loading_condition: LoadingCondition;
  fuel_grade: FuelGrade;
  eu_coverage_bps: number;
  noon_reports: readonly NoonReport[];
}

export interface Prices {
  price_date: number;
  eua_price_krw_per_tonne: number;
  fuel_price_krw_per_tonne: Partial<Record<FuelGrade, number>>;
}

export type DayStatus = "valid" | "weather" | "short_hours" | "speed_out_of_range";

export interface SavingsResult {
  valid_days: number;
  excluded_days: number;
  /** Each excluded day is counted once, under the first filter it fails. */
  excluded_reasons: { weather: number; short_hours: number; speed_out_of_range: number };
  day_status: DayStatus[];
  baseline_fuel_kg: number;
  adjusted_baseline_kg: number;
  actual_fuel_kg: number;
  creditable_saving_kg: number;
  avoided_co2_kg: number;
  fuel_saving_krw: number;
  ets_saving_krw: number;
  payable_krw: number;
  emission_factor_x1000: number;
  fuel_price_krw_per_tonne: number;
  eua_price_krw_per_tonne: number;
  price_date: number;
}

function big(value: number, name: string): bigint {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${name} must be a non-negative integer, got ${value}`);
  }
  return BigInt(value);
}

function toNumber(value: bigint, name: string): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error(`${name} exceeds the safe integer range`);
  return Number(value);
}

export function computeSavings(vessel: VesselParams, voyage: VoyageInput, prices: Prices): SavingsResult {
  const selected = vessel.baseline[LOADING_CONDITION_INDEX[voyage.loading_condition]];
  if (selected === undefined) throw new Error(`no baseline curve for ${voyage.loading_condition}`);
  if (selected.fuel_kg_per_day.length !== CURVE_POINTS) {
    throw new Error(`curve must have ${CURVE_POINTS} points`);
  }
  const fuelPrice = prices.fuel_price_krw_per_tonne[voyage.fuel_grade];
  if (fuelPrice === undefined) throw new Error(`no fuel price for grade ${voyage.fuel_grade}`);

  const curve = selected.fuel_kg_per_day.map((kg, i) => big(kg, `fuel_kg_per_day[${i}]`));
  const minSpeed = big(selected.min_speed_centikn, "min_speed_centikn");
  const step = big(selected.step_centikn, "step_centikn");
  if (step === 0n) throw new Error("step_centikn must be positive");
  const maxSpeed = minSpeed + step * BigInt(CURVE_POINTS - 1);
  const maxBeaufort = big(vessel.max_beaufort, "max_beaufort");
  const minHours = big(vessel.min_hours_x10, "min_hours_x10");

  // Every day shares the denominator step × 240, so the numerators are summed
  // and divided once; the final floor is the only rounding in the baseline.
  let numerator = 0n;
  let actualFuelKg = 0n;
  const dayStatus: DayStatus[] = [];
  const reasons = { weather: 0, short_hours: 0, speed_out_of_range: 0 };

  voyage.noon_reports.forEach((report, k) => {
    const speed = big(report.speed_centikn, `noon_reports[${k}].speed_centikn`);
    const hours = big(report.hours_x10, `noon_reports[${k}].hours_x10`);
    const fuel = big(report.fuel_10kg, `noon_reports[${k}].fuel_10kg`);
    const beaufort = big(report.beaufort, `noon_reports[${k}].beaufort`);

    let status: DayStatus = "valid";
    if (beaufort > maxBeaufort) status = "weather";
    else if (hours < minHours) status = "short_hours";
    else if (speed < minSpeed || speed > maxSpeed) status = "speed_out_of_range";
    dayStatus.push(status);
    if (status !== "valid") {
      reasons[status]++;
      return;
    }

    // The last grid point has no upper neighbour; a speed equal to it has
    // offset 0 within segment 15 and uses f[15] alone.
    const offset = speed - minSpeed;
    const j = Number(offset / step);
    const within = offset % step;
    const low = curve[j];
    const fuelTimesStep = within === 0n ? low * step : low * step + (curve[j + 1] - low) * within;
    numerator += fuelTimesStep * hours;
    actualFuelKg += fuel * 10n;
  });

  const baselineFuelKg = numerator / (step * 240n);
  const adjustedBaselineKg =
    (baselineFuelKg * (10000n - big(vessel.bau_bps, "bau_bps")) * (10000n - big(vessel.uncertainty_bps, "uncertainty_bps"))) /
    100000000n;
  const creditableSavingKg = adjustedBaselineKg > actualFuelKg ? adjustedBaselineKg - actualFuelKg : 0n;

  const emissionFactor = EMISSION_FACTOR_X1000[voyage.fuel_grade];
  const eua = big(prices.eua_price_krw_per_tonne, "eua_price_krw_per_tonne");
  const avoidedCo2Kg = (creditableSavingKg * BigInt(emissionFactor)) / 1000n;
  const fuelSavingKrw = (creditableSavingKg * big(fuelPrice, "fuel_price_krw_per_tonne")) / 1000n;
  const etsSavingKrw = (avoidedCo2Kg * big(voyage.eu_coverage_bps, "eu_coverage_bps") * eua) / 10000000n;
  const payableKrw = ((fuelSavingKrw + etsSavingKrw) * big(vessel.charterer_share_bps, "charterer_share_bps")) / 10000n;

  const validDays = dayStatus.length - reasons.weather - reasons.short_hours - reasons.speed_out_of_range;
  return {
    valid_days: validDays,
    excluded_days: dayStatus.length - validDays,
    excluded_reasons: reasons,
    day_status: dayStatus,
    baseline_fuel_kg: toNumber(baselineFuelKg, "baseline_fuel_kg"),
    adjusted_baseline_kg: toNumber(adjustedBaselineKg, "adjusted_baseline_kg"),
    actual_fuel_kg: toNumber(actualFuelKg, "actual_fuel_kg"),
    creditable_saving_kg: toNumber(creditableSavingKg, "creditable_saving_kg"),
    avoided_co2_kg: toNumber(avoidedCo2Kg, "avoided_co2_kg"),
    fuel_saving_krw: toNumber(fuelSavingKrw, "fuel_saving_krw"),
    ets_saving_krw: toNumber(etsSavingKrw, "ets_saving_krw"),
    payable_krw: toNumber(payableKrw, "payable_krw"),
    emission_factor_x1000: emissionFactor,
    fuel_price_krw_per_tonne: fuelPrice,
    eua_price_krw_per_tonne: prices.eua_price_krw_per_tonne,
    price_date: prices.price_date,
  };
}

// ---------------------------------------------------------------------------
// Price spread method (docs/PROGRAM.md section 4.2). Applies to vessels whose
// `device_kind` is DEVICE_KIND_SCRUBBER. A scrubber saves no fuel: the saving
// is what the same work would have cost on low-sulphur fuel minus what the
// high-sulphur fuel burnt while the scrubber operated did cost. Same order as
// `price_spread_totals` and `compute_price_spread_saving` in
// `programs/alpha/src/math.rs`.

/** `Vessel.device_kind` that selects the price spread method. */
export const DEVICE_KIND_SCRUBBER = 3;

/** Bit of `NoonReport.beaufort` marking a segment with the scrubber not operating. */
export const SCRUBBER_OFF_FLAG = 0x80;

export interface PriceSpreadParams {
  /**
   * Physical upper bound on consumption, kg per 24 hours. Registered in
   * `baseline[0].fuel_kg_per_day[15]`; `submit_voyage` rejects a segment
   * that fails `withinDailyMax`. Not part of the saving calculation.
   */
  daily_max_fuel_kg?: number;
  min_hours_x10: number;
  /**
   * Equivalence correction in bps: the lower mass of low-sulphur fuel needed
   * for the same work (calorific value) plus the scrubber's own consumption.
   */
  bau_bps: number;
  /** Metering uncertainty, in bps. */
  uncertainty_bps: number;
  charterer_share_bps: number;
}

/** Arguments of `verify_voyage` for a scrubber voyage. */
export interface PriceSpreadPrices {
  /** Low-sulphur (VLSFO) price, passed as `fuel_price_krw_per_tonne`. */
  vlsfo_price_krw_per_tonne: number;
  /** High-sulphur (HSFO) price, passed as `eua_price_krw_per_tonne`. */
  hsfo_price_krw_per_tonne: number;
}

/** Index of the daily maximum within `baseline[0].fuel_kg_per_day`. */
export const DAILY_MAX_POINT = CURVE_POINTS - 1;

/**
 * The per-segment bound `submit_voyage` enforces on scrubber vessels:
 * fuel ≤ daily_max × hours / 24, cross-multiplied. A bound of 0 (vessels
 * registered before the bound existed) disables the check.
 */
export function withinDailyMax(report: NoonReport, dailyMaxFuelKg: number): boolean {
  if (dailyMaxFuelKg === 0) return true;
  const fuelKg = big(report.fuel_10kg, "fuel_10kg") * 10n;
  return fuelKg * 240n <= big(dailyMaxFuelKg, "dailyMaxFuelKg") * big(report.hours_x10, "hours_x10");
}

export type PriceSpreadDayStatus = "valid" | "short_hours" | "scrubber_off";

/**
 * Fields up to `eua_price_krw_per_tonne` equal the Voyage account fields the
 * program writes. The two costs are not stored on-chain; they follow from
 * `actual_fuel_kg`, the two prices and `bau_bps`.
 */
export interface PriceSpreadResult {
  valid_days: number;
  excluded_days: number;
  /** Each excluded segment is counted once, under the first rule it fails. */
  excluded_reasons: { short_hours: number; scrubber_off: number };
  day_status: PriceSpreadDayStatus[];
  /** Always 0: the method has no baseline. */
  baseline_fuel_kg: number;
  /** Always 0. */
  adjusted_baseline_kg: number;
  /** Q: high-sulphur fuel burnt in the eligible segments. */
  actual_fuel_kg: number;
  /** Q less the metering uncertainty. */
  creditable_saving_kg: number;
  /** Always 0: a scrubber avoids no CO2. */
  avoided_co2_kg: number;
  fuel_saving_krw: number;
  /** Always 0. */
  ets_saving_krw: number;
  payable_krw: number;
  /** Always 0. */
  emission_factor_x1000: number;
  /** VLSFO price. */
  fuel_price_krw_per_tonne: number;
  /** HSFO price. */
  eua_price_krw_per_tonne: number;
  /** Display value, not stored: floor(Q × VLSFO × (10000 − bau_bps) / 10_000_000). */
  substitute_cost_krw: number;
  /**
   * Display value, not stored: floor(Q × HSFO / 1000). The saving is computed
   * from the unrounded difference, so `substitute_cost_krw − actual_cost_krw`
   * can exceed the gross saving by 1.
   */
  actual_cost_krw: number;
}

export function computePriceSpreadSavings(
  vessel: PriceSpreadParams,
  noonReports: readonly NoonReport[],
  prices: PriceSpreadPrices,
): PriceSpreadResult {
  const minHours = big(vessel.min_hours_x10, "min_hours_x10");
  const vlsfo = big(prices.vlsfo_price_krw_per_tonne, "vlsfo_price_krw_per_tonne");
  const hsfo = big(prices.hsfo_price_krw_per_tonne, "hsfo_price_krw_per_tonne");
  const correctionKeep = 10000n - big(vessel.bau_bps, "bau_bps");
  const uncertaintyKeep = 10000n - big(vessel.uncertainty_bps, "uncertainty_bps");

  let q = 0n;
  const dayStatus: PriceSpreadDayStatus[] = [];
  const reasons = { short_hours: 0, scrubber_off: 0 };

  noonReports.forEach((report, k) => {
    const hours = big(report.hours_x10, `noon_reports[${k}].hours_x10`);
    const fuel = big(report.fuel_10kg, `noon_reports[${k}].fuel_10kg`);
    const beaufort = big(report.beaufort, `noon_reports[${k}].beaufort`);

    let status: PriceSpreadDayStatus = "valid";
    if (hours < minHours) status = "short_hours";
    else if ((beaufort & BigInt(SCRUBBER_OFF_FLAG)) !== 0n) status = "scrubber_off";
    dayStatus.push(status);
    if (status !== "valid") {
      reasons[status]++;
      return;
    }
    q += fuel * 10n;
  });

  // The cost difference is taken before the division and floored once; a
  // closed or inverted spread yields zero. The two costs are display values.
  const substituteScaled = q * vlsfo * correctionKeep;
  const actualScaled = q * hsfo * 10000n;
  const grossKrw = substituteScaled > actualScaled ? (substituteScaled - actualScaled) / 10000000n : 0n;
  const substituteCostKrw = substituteScaled / 10000000n;
  const actualCostKrw = actualScaled / 10000000n;
  const savingKrw = (grossKrw * uncertaintyKeep) / 10000n;
  const payableKrw = (savingKrw * big(vessel.charterer_share_bps, "charterer_share_bps")) / 10000n;
  const creditableKg = (q * uncertaintyKeep) / 10000n;

  const validDays = dayStatus.length - reasons.short_hours - reasons.scrubber_off;
  return {
    valid_days: validDays,
    excluded_days: dayStatus.length - validDays,
    excluded_reasons: reasons,
    day_status: dayStatus,
    baseline_fuel_kg: 0,
    adjusted_baseline_kg: 0,
    actual_fuel_kg: toNumber(q, "actual_fuel_kg"),
    creditable_saving_kg: toNumber(creditableKg, "creditable_saving_kg"),
    avoided_co2_kg: 0,
    fuel_saving_krw: toNumber(savingKrw, "fuel_saving_krw"),
    ets_saving_krw: 0,
    payable_krw: toNumber(payableKrw, "payable_krw"),
    emission_factor_x1000: 0,
    fuel_price_krw_per_tonne: prices.vlsfo_price_krw_per_tonne,
    eua_price_krw_per_tonne: prices.hsfo_price_krw_per_tonne,
    substitute_cost_krw: toNumber(substituteCostKrw, "substitute_cost_krw"),
    actual_cost_krw: toNumber(actualCostKrw, "actual_cost_krw"),
  };
}
