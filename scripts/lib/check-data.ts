// Self-check of the generated files under data/. Reads only what is on disk,
// redoes the regression and the saving calculation, and fails on any
// condition the program or the demo relies on.

import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { CURVE_POINTS, MIN_R2, buildCurve, curveFuelKgPerDay, fitBaseline, uncertaintyBps } from "./fit.ts";
import {
  BASELINE_COLUMNS,
  VOYAGE_COLUMNS,
  imoChecksumValid,
  parseCsv,
  parseScrubberCsv,
  toProgramUnits,
  toScrubberProgramUnits,
} from "./format.ts";
import {
  DEVICE_KIND_SCRUBBER,
  LOADING_CONDITION_INDEX,
  SCRUBBER_OFF_FLAG,
  computePriceSpreadSavings,
  computeSavings,
  withinDailyMax,
  type BaselineCurve,
  type FuelGrade,
  type LoadingCondition,
  type NoonReport,
  type PriceSpreadParams,
  type PriceSpreadResult,
  type Prices,
  type SavingsResult,
  type VesselParams,
} from "./savings.ts";

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data");
const MAX_NOON_REPORTS = 40;
const MIN_BASELINE_DAYS = 120;
const CONDITIONS: readonly LoadingCondition[] = ["laden", "ballast"];

let checks = 0;
const failures: string[] = [];

function check(condition: boolean, message: string): void {
  checks++;
  if (!condition) failures.push(message);
}

interface CurveFile extends BaselineCurve {
  fit_a_micro: number;
  fit_n_milli: number;
  fit_r2_bps: number;
  baseline_days: number;
}

interface VesselFile extends VesselParams {
  imo: number;
  name: string;
  name_ko: string;
  dwt: number;
  fuel_grade: FuelGrade;
  device_saving_bps: number;
  baseline: CurveFile[];
  voyages: string[];
}

interface VesselsFile {
  pool: { name: string };
  vessels: VesselFile[];
  price_spread_pool: { name: string; display_name_ko: string; device_capex_total_krw: number; vessels: ScrubberVesselFile[] };
}

interface PricesFile extends Prices {
  eua: { price_eur_per_tonne: number };
  eur_krw: { rate: number };
  usd_krw: { rate: number };
  fuel: Record<"LFO" | "HFO", { price_usd_per_tonne: number }>;
  fuel_price_krw_per_tonne: Record<"LFO" | "HFO", number>;
  price_spread_krw_per_tonne: number;
}

interface ExpectedFile {
  voyages: { key: string; result: SavingsResult }[];
  price_spread_voyages: { key: string; result: PriceSpreadResult }[];
}

interface ScrubberVesselFile extends PriceSpreadParams {
  imo: number;
  name: string;
  name_ko: string;
  dwt: number;
  device_kind_code: number;
  method: string;
  device_capex_krw: number;
  fuel_grade: FuelGrade;
  voyages: string[];
}

interface VoyageFile {
  imo: number;
  loading_condition: LoadingCondition;
  eu_mrv: {
    departure_utc: string;
    arrival_utc: string;
    distance_travelled_nm: number;
    time_spent_at_sea_hours: number;
    cargo_carried_tonnes: number;
    fuel_consumed: { consumed_tonnes: number }[];
  };
  mock_generation: { scenario: "normal" | "device_fault" | "full_operation" | "partial_operation" | "scrubber_fault" };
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
}

/** The files are written by gen-data.ts in this repository; the checks below verify their values, not their shape. */
function readJson<T>(relativePath: string): T {
  return JSON.parse(readFileSync(join(DATA_DIR, relativePath), "utf8")) as T;
}

function withinOnePercent(value: number, reference: number): boolean {
  return Math.abs(value - reference) * 100 <= reference;
}

const vesselsFile = readJson<VesselsFile>("vessels.json");
const prices = readJson<PricesFile>("prices.json");
const expected = readJson<ExpectedFile>("expected.json");
const expectedByKey = new Map(expected.voyages.map((entry) => [entry.key, entry]));

check(Buffer.byteLength(vesselsFile.pool.name, "utf8") <= 32, "pool name exceeds 32 bytes");
check(vesselsFile.vessels.length === 3, "expected 3 vessels");
check(prices.eua_price_krw_per_tonne === Math.round(prices.eua.price_eur_per_tonne * prices.eur_krw.rate), "EUA KRW price mismatch");
for (const grade of ["LFO", "HFO"] as const) {
  check(
    prices.fuel_price_krw_per_tonne[grade] === Math.round(prices.fuel[grade].price_usd_per_tonne * prices.usd_krw.rate),
    `${grade} KRW price mismatch`,
  );
}

let voyageCount = 0;
let faultVoyages = 0;
for (const vessel of vesselsFile.vessels) {
  const tag = `vessel ${vessel.imo}`;
  check(String(vessel.imo).length === 7 && !imoChecksumValid(vessel.imo), `${tag}: IMO number must be 7 digits with a wrong check digit`);
  check(vessel.name.includes("(MOCK)") && vessel.name_ko.includes("(모의)"), `${tag}: name must be marked as mock`);
  check(Buffer.byteLength(vessel.name, "utf8") <= 32 && Buffer.byteLength(vessel.name_ko, "utf8") <= 32, `${tag}: name exceeds 32 bytes`);
  check(vessel.max_beaufort === 6 && vessel.min_hours_x10 === 230 && vessel.bau_bps === 100, `${tag}: filter or BAU constants differ`);
  check(vessel.charterer_share_bps === 9000, `${tag}: charterer share differs`);
  check(vessel.baseline.length === 2, `${tag}: needs a laden and a ballast curve`);

  const filter = { max_beaufort: vessel.max_beaufort, min_hours_x10: vessel.min_hours_x10 };
  let maxUncertainty = 0;
  CONDITIONS.forEach((condition, index) => {
    const curve = vessel.baseline[index];
    const curveTag = `${tag} ${condition}`;
    const rows = parseCsv(readFileSync(join(DATA_DIR, "baseline", `${vessel.imo}-${condition}.csv`), "utf8"), BASELINE_COLUMNS);
    check(rows.length >= MIN_BASELINE_DAYS, `${curveTag}: ${rows.length} baseline days, fewer than ${MIN_BASELINE_DAYS}`);
    check(rows.every((r) => r.beaufort >= 0 && r.beaufort <= 12 && r.hours > 0 && r.hours <= 24), `${curveTag}: baseline row out of range`);
    check(rows.some((r) => r.hours < 23) && rows.some((r) => r.beaufort > 6), `${curveTag}: baseline lacks filtered days`);

    // Redo the regression from the CSV; the stored integers must follow from it.
    const fit = fitBaseline(rows, filter);
    const rebuilt = buildCurve(fit);
    check(fit.r2 > MIN_R2 && curve.fit_r2_bps > 8000, `${curveTag}: R² ${fit.r2} not above ${MIN_R2}`);
    check(curve.fit_r2_bps === Math.floor(fit.r2 * 10000), `${curveTag}: fit_r2_bps differs from the regression`);
    check(curve.fit_a_micro === fit.fit_a_micro && curve.fit_n_milli === fit.fit_n_milli, `${curveTag}: fit coefficients differ`);
    check(curve.fit_n_milli >= 2700 && curve.fit_n_milli <= 3200, `${curveTag}: exponent ${curve.fit_n_milli} outside 2.7-3.2`);
    check(curve.baseline_days === fit.fit_days, `${curveTag}: baseline_days differs`);
    check(
      curve.min_speed_centikn === rebuilt.min_speed_centikn &&
        curve.step_centikn === rebuilt.step_centikn &&
        JSON.stringify(curve.fuel_kg_per_day) === JSON.stringify(rebuilt.fuel_kg_per_day),
      `${curveTag}: curve differs from the regression`,
    );
    check(curve.fuel_kg_per_day.length === CURVE_POINTS, `${curveTag}: curve needs ${CURVE_POINTS} points`);
    check(
      curve.fuel_kg_per_day.every((kg: number, i: number) => Number.isInteger(kg) && (i === 0 || kg > curve.fuel_kg_per_day[i - 1])),
      `${curveTag}: curve is not strictly increasing`,
    );
    const curveMax = curve.min_speed_centikn + (CURVE_POINTS - 1) * curve.step_centikn;
    check(curve.step_centikn > 0 && curveMax <= 65535, `${curveTag}: grid does not fit u16`);
    check(
      curve.min_speed_centikn >= fit.speed_min_centikn && curveMax <= fit.speed_max_centikn,
      `${curveTag}: grid extends beyond the fitted speed range`,
    );
    maxUncertainty = Math.max(maxUncertainty, uncertaintyBps(fit.residual_rel_std));
  });
  check(vessel.uncertainty_bps === maxUncertainty, `${tag}: uncertainty_bps is not the larger of the two conditions`);

  // At equal speed the ballast curve must sit 12-18% below the laden curve.
  for (const speedKn of [11.5, 12.5, 13.5]) {
    const laden = curveFuelKgPerDay(vessel.baseline[0].fit_a_micro, vessel.baseline[0].fit_n_milli, speedKn);
    const ballast = curveFuelKgPerDay(vessel.baseline[1].fit_a_micro, vessel.baseline[1].fit_n_milli, speedKn);
    const reduction = 1 - ballast / laden;
    check(reduction >= 0.12 && reduction <= 0.18, `${tag}: ballast is ${(reduction * 100).toFixed(1)}% below laden at ${speedKn} kn`);
  }

  const conditionsSeen = new Set<string>();
  vessel.voyages.forEach((key: string, position: number) => {
    voyageCount++;
    const voyageTag = `voyage ${key}`;
    const voyage = readJson<VoyageFile>(`voyages/${key}.json`);
    const input = voyage.program_input;
    const csv = readFileSync(join(DATA_DIR, "voyages", `${key}.csv`), "utf8");
    const rows = parseCsv(csv, VOYAGE_COLUMNS);
    const reports: NoonReport[] = input.noon_reports;
    conditionsSeen.add(voyage.loading_condition);
    const curve = vessel.baseline[LOADING_CONDITION_INDEX[voyage.loading_condition as LoadingCondition]];
    const curveMax = curve.min_speed_centikn + (CURVE_POINTS - 1) * curve.step_centikn;

    check(voyage.imo === vessel.imo && input.voyage_no === position + 1, `${voyageTag}: voyage numbers must run 1, 2, ...`);
    check(input.loading_condition === LOADING_CONDITION_INDEX[voyage.loading_condition as LoadingCondition], `${voyageTag}: loading condition code differs`);
    check(voyage.loading_condition !== "ballast" || input.cargo_tonnes === 0, `${voyageTag}: ballast voyage carries cargo`);
    check(voyage.loading_condition !== "laden" || (input.cargo_tonnes > 0 && input.cargo_tonnes < vessel.dwt), `${voyageTag}: laden cargo out of range`);
    check(input.report_hash === createHash("sha256").update(csv).digest("hex"), `${voyageTag}: report_hash differs from the CSV`);
    check(JSON.stringify(rows.map(toProgramUnits)) === JSON.stringify(reports), `${voyageTag}: noon_reports differ from the CSV`);
    check(reports.length >= 1 && reports.length <= MAX_NOON_REPORTS, `${voyageTag}: ${reports.length} noon reports`);
    check(
      reports.every(
        (r) => r.beaufort >= 0 && r.beaufort <= 12 && r.hours_x10 > 0 && r.hours_x10 <= 255 && r.speed_centikn <= 65535 && r.fuel_10kg <= 65535,
      ),
      `${voyageTag}: noon report field out of range`,
    );
    check(input.departure_port.length === 5 && input.arrival_port.length === 5, `${voyageTag}: UN/LOCODE must be 5 characters`);
    check([0, 5000, 10000].includes(input.eu_coverage_bps), `${voyageTag}: invalid EU coverage`);
    check(input.fuel_grade === vessel.fuel_grade, `${voyageTag}: fuel grade differs from the vessel`);

    // The program's submit_voyage conditions.
    const fuelSumKg = reports.reduce((sum, r) => sum + r.fuel_10kg * 10, 0);
    const hoursSumX10 = reports.reduce((sum, r) => sum + r.hours_x10, 0);
    check(withinOnePercent(fuelSumKg, input.fuel_consumed_kg), `${voyageTag}: fuel sum not within 1% of the voyage total`);
    check(withinOnePercent(hoursSumX10, input.hours_at_sea_x10), `${voyageTag}: hours sum not within 1% of time at sea`);
    check(input.arrival_ts > input.departure_ts, `${voyageTag}: arrival is not after departure`);
    check((input.arrival_ts - input.departure_ts) * 10 === input.hours_at_sea_x10 * 3600, `${voyageTag}: time at sea differs from arrival − departure`);
    check(
      input.departure_ts === Date.parse(voyage.eu_mrv.departure_utc.replace("Z", ":00Z")) / 1000 &&
        input.arrival_ts === Date.parse(voyage.eu_mrv.arrival_utc.replace("Z", ":00Z")) / 1000,
      `${voyageTag}: timestamps differ from the EU MRV summary`,
    );
    check(
      Math.round(voyage.eu_mrv.distance_travelled_nm * 10) === input.distance_nm_x10 &&
        Math.round(voyage.eu_mrv.time_spent_at_sea_hours * 10) === input.hours_at_sea_x10 &&
        Math.round(voyage.eu_mrv.fuel_consumed[0].consumed_tonnes * 1000) === input.fuel_consumed_kg &&
        voyage.eu_mrv.cargo_carried_tonnes === input.cargo_tonnes,
      `${voyageTag}: EU MRV summary differs from the program input`,
    );

    // Every voyage must exercise all three filters.
    check(reports.some((r) => r.beaufort >= 7), `${voyageTag}: no Beaufort 7+ day`);
    check(reports[0].hours_x10 < 230 && reports[reports.length - 1].hours_x10 < 230, `${voyageTag}: departure or arrival day is not short`);
    check(
      reports.some((r) => r.beaufort <= 6 && r.hours_x10 >= 230 && (r.speed_centikn < curve.min_speed_centikn || r.speed_centikn > curveMax)),
      `${voyageTag}: no day outside the valid speed range`,
    );

    const result = computeSavings(vessel, { ...input, loading_condition: voyage.loading_condition }, prices);
    const entry = expectedByKey.get(key);
    check(entry !== undefined && JSON.stringify(entry.result) === JSON.stringify(result), `${voyageTag}: expected.json differs from the reference implementation`);
    check(result.valid_days + result.excluded_days === reports.length, `${voyageTag}: day counts do not add up`);
    check(
      result.excluded_reasons.weather >= 1 && result.excluded_reasons.short_hours >= 2 && result.excluded_reasons.speed_out_of_range >= 1,
      `${voyageTag}: an exclusion reason is missing`,
    );

    // Cross-check of the integer interpolation against the power law itself.
    let floatBaselineKg = 0;
    reports.forEach((r, k) => {
      if (result.day_status[k] === "valid") {
        floatBaselineKg += (curveFuelKgPerDay(curve.fit_a_micro, curve.fit_n_milli, r.speed_centikn / 100) * r.hours_x10) / 240;
      }
    });
    check(Math.abs(result.baseline_fuel_kg - floatBaselineKg) <= floatBaselineKg * 0.001, `${voyageTag}: interpolated baseline deviates from the power law by more than 0.1%`);

    const creditableRate = result.creditable_saving_kg / result.baseline_fuel_kg;
    if (voyage.mock_generation.scenario === "device_fault") {
      faultVoyages++;
      check(result.creditable_saving_kg === 0 && result.payable_krw === 0, `${voyageTag}: faulty-device voyage must credit nothing`);
    } else {
      check(
        creditableRate > 0 && creditableRate < vessel.device_saving_bps / 10000,
        `${voyageTag}: creditable rate ${(creditableRate * 100).toFixed(2)}% not within (0, device rate)`,
      );
      check(result.payable_krw > 0, `${voyageTag}: nothing payable`);
    }
    check(result.ets_saving_krw < result.fuel_saving_krw || result.creditable_saving_kg === 0, `${voyageTag}: ETS saving should be smaller than fuel saving`);
  });
  check(conditionsSeen.has("laden") && conditionsSeen.has("ballast"), `${tag}: needs a laden and a ballast voyage`);
}

check(voyageCount >= 6 && expected.voyages.length === voyageCount, "expected.json must cover every voyage, at least 6");
check(faultVoyages === 1, "exactly one faulty-device voyage expected");

// Scrubber pool: one vessel settled by the price-spread method.
const scrubberPool = vesselsFile.price_spread_pool;
const spread = prices.price_spread_krw_per_tonne;
check(Buffer.byteLength(scrubberPool.name, "utf8") <= 32, "scrubber pool name exceeds 32 bytes");
check(scrubberPool.display_name_ko.includes("(모의)"), "scrubber pool display name must be marked as mock");
check(scrubberPool.vessels.length === 1, "expected 1 scrubber vessel");
check(
  spread === prices.fuel_price_krw_per_tonne.LFO - prices.fuel_price_krw_per_tonne.HFO &&
    spread === Math.round((prices.fuel.LFO.price_usd_per_tonne - prices.fuel.HFO.price_usd_per_tonne) * prices.usd_krw.rate),
  "price spread differs from the VLSFO and HSFO prices",
);
check(
  scrubberPool.device_capex_total_krw === scrubberPool.vessels.reduce((sum, vessel) => sum + vessel.device_capex_krw, 0),
  "scrubber pool capex differs from its vessels",
);
const expectedSpreadByKey = new Map(expected.price_spread_voyages.map((entry) => [entry.key, entry]));
const scenariosSeen = new Set<string>();
let scrubberVoyageCount = 0;
for (const vessel of scrubberPool.vessels) {
  const tag = `scrubber vessel ${vessel.imo}`;
  check(String(vessel.imo).length === 7 && !imoChecksumValid(vessel.imo), `${tag}: IMO number must be 7 digits with a wrong check digit`);
  check(vesselsFile.vessels.every((other) => other.imo !== vessel.imo), `${tag}: IMO number is already used`);
  check(vessel.name.includes("(MOCK)") && vessel.name_ko.includes("(모의)"), `${tag}: name must be marked as mock`);
  check(Buffer.byteLength(vessel.name, "utf8") <= 32, `${tag}: name exceeds 32 bytes`);
  check(vessel.device_kind_code === DEVICE_KIND_SCRUBBER && vessel.method === "price_spread", `${tag}: must be a scrubber vessel`);
  check(vessel.fuel_grade === "HFO", `${tag}: a scrubber vessel burns high-sulphur fuel`);
  const dailyMax = vessel.daily_max_fuel_kg ?? 0;
  check(dailyMax > 0 && dailyMax <= 0xffffffff, `${tag}: daily maximum consumption must be registered`);
  check(vessel.min_hours_x10 === 230 && vessel.charterer_share_bps === 5000, `${tag}: filter or share constants differ`);
  check(vessel.bau_bps >= 270 && vessel.bau_bps <= 500 && vessel.uncertainty_bps > 0 && vessel.uncertainty_bps <= 300, `${tag}: coefficient out of range`);

  vessel.voyages.forEach((key, position) => {
    scrubberVoyageCount++;
    const voyageTag = `voyage ${key}`;
    const voyage = readJson<VoyageFile>(`voyages/${key}.json`);
    const input = voyage.program_input;
    const csv = readFileSync(join(DATA_DIR, "voyages", `${key}.csv`), "utf8");
    const rows = parseScrubberCsv(csv);
    const reports = input.noon_reports;
    scenariosSeen.add(voyage.mock_generation.scenario);

    check(voyage.imo === vessel.imo && input.voyage_no === position + 1, `${voyageTag}: voyage numbers must run 1, 2, ...`);
    check(input.report_hash === createHash("sha256").update(csv).digest("hex"), `${voyageTag}: report_hash differs from the CSV`);
    check(JSON.stringify(rows.map(toScrubberProgramUnits)) === JSON.stringify(reports), `${voyageTag}: noon_reports differ from the CSV`);
    check(reports.length >= 1 && reports.length <= MAX_NOON_REPORTS, `${voyageTag}: ${reports.length} noon reports`);
    check(
      reports.every((r) => (r.beaufort & ~SCRUBBER_OFF_FLAG) <= 12 && r.hours_x10 > 0 && r.hours_x10 <= 255 && r.fuel_10kg <= 65535),
      `${voyageTag}: noon report field out of range`,
    );
    check(input.fuel_grade === vessel.fuel_grade, `${voyageTag}: fuel grade differs from the vessel`);
    check(voyage.loading_condition !== "ballast" || input.cargo_tonnes === 0, `${voyageTag}: ballast voyage carries cargo`);
    check(voyage.loading_condition !== "laden" || (input.cargo_tonnes > 0 && input.cargo_tonnes < vessel.dwt), `${voyageTag}: laden cargo out of range`);
    check(reports.every((r) => withinDailyMax(r, dailyMax)), `${voyageTag}: a segment burns more than the daily maximum`);

    // The program's submit_voyage conditions.
    const fuelSumKg = reports.reduce((sum, r) => sum + r.fuel_10kg * 10, 0);
    const hoursSumX10 = reports.reduce((sum, r) => sum + r.hours_x10, 0);
    check(withinOnePercent(fuelSumKg, input.fuel_consumed_kg), `${voyageTag}: fuel sum not within 1% of the voyage total`);
    check(withinOnePercent(hoursSumX10, input.hours_at_sea_x10), `${voyageTag}: hours sum not within 1% of time at sea`);
    check((input.arrival_ts - input.departure_ts) * 10 === input.hours_at_sea_x10 * 3600, `${voyageTag}: time at sea differs from arrival − departure`);
    check([0, 5000, 10000].includes(input.eu_coverage_bps), `${voyageTag}: invalid EU coverage`);
    // The EU MRV summary lists high-sulphur and compliant fuel separately; together they are the voyage total.
    const summaryKg = voyage.eu_mrv.fuel_consumed.reduce((sum, fuel) => sum + Math.round(fuel.consumed_tonnes * 1000), 0);
    check(summaryKg === input.fuel_consumed_kg, `${voyageTag}: EU MRV fuel summary differs from the program input`);

    const result = computePriceSpreadSavings(vessel, reports, {
      vlsfo_price_krw_per_tonne: prices.fuel_price_krw_per_tonne.LFO,
      hsfo_price_krw_per_tonne: prices.fuel_price_krw_per_tonne.HFO,
    });
    const entry = expectedSpreadByKey.get(key);
    check(entry !== undefined && JSON.stringify(entry.result) === JSON.stringify(result), `${voyageTag}: expected.json differs from the reference implementation`);
    check(result.valid_days + result.excluded_days === reports.length, `${voyageTag}: segment counts do not add up`);
    check(result.avoided_co2_kg === 0 && result.ets_saving_krw === 0, `${voyageTag}: a scrubber avoids no CO2`);
    check(
      result.fuel_price_krw_per_tonne === prices.fuel_price_krw_per_tonne.LFO &&
        result.eua_price_krw_per_tonne === prices.fuel_price_krw_per_tonne.HFO,
      `${voyageTag}: prices differ from prices.json`,
    );
    const idle = rows.filter((row) => !row.scrubber_on).length;
    if (voyage.mock_generation.scenario === "full_operation") {
      check(idle === 0 && result.payable_krw > 0, `${voyageTag}: full operation must have no idle segment and a payable`);
      // The equivalence correction must cost part of the plain spread, not all of it.
      const plainSpreadKrw = Math.floor((result.actual_fuel_kg * spread) / 1000);
      check(result.fuel_saving_krw > 0 && result.fuel_saving_krw < plainSpreadKrw, `${voyageTag}: saving must be below quantity × spread`);
    } else if (voyage.mock_generation.scenario === "partial_operation") {
      check(idle > 0 && idle < rows.length && result.excluded_reasons.scrubber_off > 0 && result.payable_krw > 0, `${voyageTag}: partial operation must mix idle and running segments`);
    } else {
      check(idle === rows.length && result.creditable_saving_kg === 0 && result.payable_krw === 0, `${voyageTag}: a scrubber fault must credit nothing`);
    }
  });
}
check(
  scenariosSeen.has("full_operation") && scenariosSeen.has("partial_operation") && scenariosSeen.has("scrubber_fault"),
  "scrubber voyages must cover full operation, partial operation and a fault",
);
check(expected.price_spread_voyages.length === scrubberVoyageCount, "expected.json must cover every scrubber voyage");

const csvFiles = readdirSync(join(DATA_DIR, "voyages")).filter((name) => name.endsWith(".csv")).length;
check(csvFiles === voyageCount + scrubberVoyageCount, "stray voyage files on disk");

if (failures.length > 0) {
  console.error(`check:data FAILED (${failures.length} of ${checks} checks)`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(
  `check:data passed: ${checks} checks, ${vesselsFile.vessels.length} vessels, ${voyageCount} voyages, ` +
    `${scrubberPool.vessels.length} scrubber vessel, ${scrubberVoyageCount} voyages`,
);
