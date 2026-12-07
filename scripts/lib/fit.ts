// Baseline regression FC = a × V^n (Gold Standard Basic Model) and its
// sampling onto the 16-point grid the program interpolates on.

export const CURVE_POINTS = 16;
/** Methodology requirement: the speed-fuel curve must have R² above this. */
export const MIN_R2 = 0.8;
/** One-sided 90% quantile of the standard normal. */
export const Z_90_ONE_SIDED = 1.645;
/** Valid days of the reference voyage the uncertainty discount is sized for. */
export const REFERENCE_VALID_DAYS = 20;

export interface BaselineRow {
  date: string;
  distance_nm: number;
  hours: number;
  speed_kn: number;
  beaufort: number;
  me_fuel_t: number;
}

export interface DayFilter {
  max_beaufort: number;
  min_hours_x10: number;
}

export interface BaselineFit {
  /** Coefficient of FC [kg per 24 h] = a × V[kn]^n, as recorded (a × 10^6 rounded). */
  fit_a_micro: number;
  /** Exponent as recorded (n × 1000 rounded). */
  fit_n_milli: number;
  /** R² in original units (kg per day), not in log space. */
  r2: number;
  /** Relative standard deviation of the residuals, (y − ŷ) / ŷ, with N − 2 degrees of freedom. */
  residual_rel_std: number;
  speed_min_centikn: number;
  speed_max_centikn: number;
  fit_days: number;
  excluded_weather: number;
  excluded_short_hours: number;
}

export interface OnChainCurve {
  min_speed_centikn: number;
  step_centikn: number;
  fuel_kg_per_day: number[];
}

/** Daily consumption in kg per 24 h from the recorded integer coefficients. */
export function curveFuelKgPerDay(fitAMicro: number, fitNMilli: number, speedKn: number): number {
  return (fitAMicro / 1e6) * Math.pow(speedKn, fitNMilli / 1000);
}

/**
 * Log-log least squares over the days that pass the weather and hours
 * filters, on consumption normalised to 24 hours.
 *
 * The exponent is rounded to 1/1000 first and `a` is then re-estimated with
 * that exponent held fixed, so the recorded integers (`fit_a_micro`,
 * `fit_n_milli`) reproduce the curve exactly and rounding `n` adds no bias.
 * R² and the residual spread are measured against that recorded curve.
 */
export function fitBaseline(rows: readonly BaselineRow[], filter: DayFilter): BaselineFit {
  const xs: number[] = [];
  const ys: number[] = [];
  let excludedWeather = 0;
  let excludedShortHours = 0;
  for (const row of rows) {
    if (row.beaufort > filter.max_beaufort) {
      excludedWeather++;
    } else if (Math.round(row.hours * 10) < filter.min_hours_x10) {
      excludedShortHours++;
    } else {
      xs.push(row.speed_kn);
      ys.push((row.me_fuel_t * 1000 * 24) / row.hours);
    }
  }
  const count = xs.length;
  if (count < 3) throw new Error(`baseline fit needs at least 3 valid days, got ${count}`);

  let sumLx = 0;
  let sumLy = 0;
  for (let i = 0; i < count; i++) {
    sumLx += Math.log(xs[i]);
    sumLy += Math.log(ys[i]);
  }
  const meanLx = sumLx / count;
  const meanLy = sumLy / count;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < count; i++) {
    const dx = Math.log(xs[i]) - meanLx;
    sxx += dx * dx;
    sxy += dx * (Math.log(ys[i]) - meanLy);
  }
  if (sxx === 0) throw new Error("baseline fit needs more than one distinct speed");

  const fitNMilli = Math.round((sxy / sxx) * 1000);
  const n = fitNMilli / 1000;
  const fitAMicro = Math.round(Math.exp(meanLy - n * meanLx) * 1e6);

  let meanY = 0;
  for (const y of ys) meanY += y;
  meanY /= count;
  let ssRes = 0;
  let ssTot = 0;
  let ssRel = 0;
  let minSpeed = Infinity;
  let maxSpeed = -Infinity;
  for (let i = 0; i < count; i++) {
    const predicted = curveFuelKgPerDay(fitAMicro, fitNMilli, xs[i]);
    const residual = ys[i] - predicted;
    ssRes += residual * residual;
    ssTot += (ys[i] - meanY) * (ys[i] - meanY);
    ssRel += (residual / predicted) * (residual / predicted);
    minSpeed = Math.min(minSpeed, xs[i]);
    maxSpeed = Math.max(maxSpeed, xs[i]);
  }

  return {
    fit_a_micro: fitAMicro,
    fit_n_milli: fitNMilli,
    r2: 1 - ssRes / ssTot,
    residual_rel_std: Math.sqrt(ssRel / (count - 2)),
    speed_min_centikn: Math.round(minSpeed * 100),
    speed_max_centikn: Math.round(maxSpeed * 100),
    fit_days: count,
    excluded_weather: excludedWeather,
    excluded_short_hours: excludedShortHours,
  };
}

/**
 * Discount that lowers the baseline to its one-sided 90% lower bound for a
 * voyage of `REFERENCE_VALID_DAYS` valid days: the mean of N independent
 * daily ratios has relative standard error s / sqrt(N). Rounded up so the
 * discount never understates the bound.
 */
export function uncertaintyBps(residualRelStd: number): number {
  return Math.ceil(((Z_90_ONE_SIDED * residualRelStd) / Math.sqrt(REFERENCE_VALID_DAYS)) * 10000);
}

/**
 * Samples the recorded curve on 16 equally spaced speeds. The step must be a
 * whole number of centiknots, so the grid is shrunk inside the fitted speed
 * range (never extended beyond it) and centred in the slack.
 */
export function buildCurve(fit: BaselineFit): OnChainCurve {
  const intervals = CURVE_POINTS - 1;
  const span = fit.speed_max_centikn - fit.speed_min_centikn;
  const step = Math.floor(span / intervals);
  if (step <= 0) throw new Error(`fitted speed range ${span} centikn is too narrow for a 16-point grid`);
  const slack = span - step * intervals;
  const min = fit.speed_min_centikn + Math.ceil(slack / 2);
  const fuel: number[] = [];
  for (let i = 0; i < CURVE_POINTS; i++) {
    fuel.push(Math.round(curveFuelKgPerDay(fit.fit_a_micro, fit.fit_n_milli, (min + i * step) / 100)));
  }
  for (let i = 1; i < CURVE_POINTS; i++) {
    if (fuel[i] <= fuel[i - 1]) throw new Error("baseline curve is not strictly increasing");
  }
  return { min_speed_centikn: min, step_centikn: step, fuel_kg_per_day: fuel };
}
