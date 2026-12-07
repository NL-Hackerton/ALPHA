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
