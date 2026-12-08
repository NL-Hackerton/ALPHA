// Generates the mock operating data under data/. All numbers are synthetic;
// see data/README.md for the rules and the sources of the constants.
// The same command always writes byte-identical files: every random draw
// comes from a PRNG stream seeded by a fixed label.

import { createHash } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { MIN_R2, buildCurve, fitBaseline, uncertaintyBps, type BaselineFit, type OnChainCurve } from "./lib/fit.ts";
import {
  BASELINE_COLUMNS,
  VOYAGE_COLUMNS,
  imoChecksumValid,
  round,
  toCsv,
  toProgramUnits,
  toScrubberCsv,
  toScrubberProgramUnits,
  type ReportRow,
  type ScrubberReportRow,
} from "./lib/format.ts";
import { Prng } from "./lib/prng.ts";
import {
  EMISSION_FACTOR_X1000,
  DEVICE_KIND_SCRUBBER,
  LOADING_CONDITION_INDEX,
  computePriceSpreadSavings,
  computeSavings,
  withinDailyMax,
  type FuelGrade,
  type LoadingCondition,
  type PriceSpreadPrices,
  type Prices,
} from "./lib/savings.ts";

const SEED = "ALPHA-MOCK-2026-12";
const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

const MAX_BEAUFORT = 6;
const MIN_HOURS_X10 = 230;
const BAU_BPS = 100;
// Metzger (2021) pay-as-you-save terms: 90% of the early savings go to the financier.
const CHARTERER_SHARE_BPS = 9000;
const MAX_NOON_REPORTS = 40;
/** Sea days generated per loading condition before the baseline stops growing. */
const MIN_BASELINE_DAYS = 130;
const CONDITIONS: readonly LoadingCondition[] = ["laden", "ballast"];

// ---------------------------------------------------------------------------
// Definitions
// ---------------------------------------------------------------------------

/** True speed-fuel law used to synthesise reports: FC [t/24 h] = fuelAt13 × (V / 13)^n. */
interface TrueCurve {
  fuel_t_at_13kn: number;
  n: number;
  speed_min_kn: number;
  speed_max_kn: number;
}

interface PortRef {
  locode: string;
  name: string;
}

interface VoyageSpec {
  voyage_no: number;
  loading_condition: LoadingCondition;
  from: PortRef;
  to: PortRef;
  departure_utc: string;
  distance_nm: number;
  service_speed_kn: number;
  cargo_tonnes: number;
  cargo_description: string;
  eu_coverage_bps: number;
  /** Saving actually realised on this voyage; differs from the device rate only when the device is faulty. */
  true_saving_bps: number;
  scenario: "normal" | "device_fault";
  note_ko: string;
  /** Day indices (0 = departure day) forced to Beaufort 7 or 8. */
  heavy_weather: { day: number; beaufort: number }[];
  /** Day indices forced below or above the valid speed range of the baseline. */
  off_range: { day: number; side: "slow" | "fast" }[];
}

interface VesselSpec {
  imo: number;
  name: string;
  name_ko: string;
  size_class: string;
  dwt: number;
  built_year: number;
  device_kind: string;
  device_kind_code: number;
  device_ko: string;
  device_saving_bps: number;
  /** Day-to-day spread of the saving around its mean, as a fraction of the mean. */
  saving_variation: number;
  saving_basis_ko: string;
  device_capex_krw: number;
  device_capex_note_ko: string;
  retrofit_completed: string;
  fuel_grade: FuelGrade;
  fuel_grade_note_ko: string;
  noise_rel_std: number;
  baseline_start: string;
  truth: Record<LoadingCondition, TrueCurve>;
  voyages: VoyageSpec[];
}

const PORTS = {
  ZARCB: { locode: "ZARCB", name: "Richards Bay" },
  NLRTM: { locode: "NLRTM", name: "Rotterdam" },
  NLAMS: { locode: "NLAMS", name: "Amsterdam" },
  BRSSZ: { locode: "BRSSZ", name: "Santos" },
  ROCND: { locode: "ROCND", name: "Constanta" },
  USMSY: { locode: "USMSY", name: "New Orleans" },
  ARROS: { locode: "ARROS", name: "Rosario" },
  USHOU: { locode: "USHOU", name: "Houston" },
} satisfies Record<string, PortRef>;

const POOL = { pool_id: 1, name: "부산 그린 레트로핏 1호" };

const ROLES = {
  owner: "선주 역할(모의)",
  charterer: "정기용선자 역할(모의)",
  data_provider: "운항 데이터 제공자 역할(모의)",
  verifier: "선급 검증기관 역할(모의)",
};

const VESSELS: VesselSpec[] = [
  {
    imo: 9900014,
    name: "ALPHA GARAM (MOCK)",
    name_ko: "알파 가람(모의)",
    size_class: "Kamsarmax",
    dwt: 82_000,
    built_year: 2015,
    device_kind: "rotor_sail",
    device_kind_code: 0,
    device_ko: "로터세일 2기",
    device_saving_bps: 800,
    saving_variation: 0.5,
    saving_basis_ko:
      "LR2 탱커 Maersk Pelican의 로터세일 2기 1년 실증에서 선급이 검증한 연료 절감 8.2%에 근거해 8%로 둔 값이다(research/domain-esd.md 표 8, 출처 13).",
    device_capex_krw: 2_850_000_000,
    device_capex_note_ko:
      "[가정] 제조사 대표 발언의 2~3기 설치 총액 100만~200만 유로 가운데 상단 200만 유로를 1유로 1,425.78원으로 환산해 천만 원 단위로 내린 값이다(research/domain-esd.md 표 8, 출처 17).",
    retrofit_completed: "2026-05-22",
    fuel_grade: "LFO",
    fuel_grade_note_ko: "[가정] 벙커 인도서의 등급이 ISO 8217 RMA~RMD인 VLSFO를 쓴다고 보고 EU MRV의 LFO로 분류한다.",
    noise_rel_std: 0.04,
    baseline_start: "2024-11-06",
    truth: {
      laden: { fuel_t_at_13kn: 29.0, n: 3.05, speed_min_kn: 10.5, speed_max_kn: 14.5 },
      ballast: { fuel_t_at_13kn: 24.65, n: 2.95, speed_min_kn: 11.0, speed_max_kn: 15.0 },
    },
    voyages: [
      {
        voyage_no: 1,
        loading_condition: "laden",
        from: PORTS.ZARCB,
        to: PORTS.NLRTM,
        departure_utc: "2026-07-03T06:30Z",
        distance_nm: 7_030,
        service_speed_kn: 12.6,
        cargo_tonnes: 76_500,
        cargo_description: "Steam coal in bulk",
        eu_coverage_bps: 5000,
        true_saving_bps: 800,
        scenario: "normal",
        note_ko: "역외 항에서 EU 항으로 가는 만선 항차다.",
        heavy_weather: [
          { day: 4, beaufort: 7 },
          { day: 5, beaufort: 8 },
        ],
        off_range: [{ day: 15, side: "slow" }],
      },
      {
        voyage_no: 2,
        loading_condition: "ballast",
        from: PORTS.NLRTM,
        to: PORTS.BRSSZ,
        departure_utc: "2026-08-04T15:00Z",
        distance_nm: 5_470,
        service_speed_kn: 13.2,
        cargo_tonnes: 0,
        cargo_description: "None (ballast passage)",
        eu_coverage_bps: 5000,
        true_saving_bps: 800,
        scenario: "normal",
        note_ko: "EU 항에서 역외 선적항으로 가는 공선 항차다.",
        heavy_weather: [{ day: 2, beaufort: 7 }],
        off_range: [
          { day: 9, side: "fast" },
          { day: 13, side: "slow" },
        ],
      },
    ],
  },
  {
    imo: 9900026,
    name: "ALPHA NARAE (MOCK)",
    name_ko: "알파 나래(모의)",
    size_class: "Supramax",
    dwt: 58_000,
    built_year: 2014,
    device_kind: "air_lubrication",
    device_kind_code: 1,
    device_ko: "공기윤활 장치",
    device_saving_bps: 400,
    saving_variation: 0.1,
    saving_basis_ko:
      "40,000 DWT 화학제품운반선 해상 시운전에서 선급과 수조 기관이 독립 검증한 순 절감 4.3%(공선)·3.8%(만선)에 근거해 4%로 둔 값이다(research/domain-esd.md 표 8, 출처 21).",
    device_capex_krw: 1_710_000_000,
    device_capex_note_ko:
      "[가정] 제조사 대표 발언의 소형선 약 80만 유로와 대형선 최대 200만 유로 사이에서 120만 유로로 잡고 1유로 1,425.78원으로 환산해 천만 원 단위로 내린 값이다(research/domain-esd.md 표 8, 출처 21).",
    retrofit_completed: "2026-06-12",
    fuel_grade: "LFO",
    fuel_grade_note_ko: "[가정] 벙커 인도서의 등급이 ISO 8217 RMA~RMD인 VLSFO를 쓴다고 보고 EU MRV의 LFO로 분류한다.",
    noise_rel_std: 0.035,
    baseline_start: "2024-12-02",
    truth: {
      laden: { fuel_t_at_13kn: 25.0, n: 2.85, speed_min_kn: 10.5, speed_max_kn: 14.0 },
      ballast: { fuel_t_at_13kn: 21.5, n: 2.78, speed_min_kn: 11.0, speed_max_kn: 14.5 },
    },
    voyages: [
      {
        voyage_no: 1,
        loading_condition: "laden",
        from: PORTS.ROCND,
        to: PORTS.NLRTM,
        departure_utc: "2026-07-20T10:00Z",
        distance_nm: 3_360,
        service_speed_kn: 12.1,
        cargo_tonnes: 52_300,
        cargo_description: "Wheat in bulk",
        eu_coverage_bps: 10000,
        true_saving_bps: 400,
        scenario: "normal",
        note_ko: "EU 항 사이의 역내 만선 항차다.",
        heavy_weather: [{ day: 9, beaufort: 7 }],
        off_range: [{ day: 3, side: "slow" }],
      },
      {
        voyage_no: 2,
        loading_condition: "ballast",
        from: PORTS.NLRTM,
        to: PORTS.USMSY,
        departure_utc: "2026-08-09T04:30Z",
        distance_nm: 4_870,
        service_speed_kn: 12.8,
        cargo_tonnes: 0,
        cargo_description: "None (ballast passage)",
        eu_coverage_bps: 5000,
        true_saving_bps: 400,
        scenario: "normal",
        note_ko: "EU 항에서 역외 선적항으로 가는 공선 항차다.",
        heavy_weather: [
          { day: 6, beaufort: 7 },
          { day: 7, beaufort: 7 },
        ],
        off_range: [{ day: 12, side: "fast" }],
      },
      {
        voyage_no: 3,
        loading_condition: "laden",
        from: PORTS.USMSY,
        to: PORTS.NLRTM,
        departure_utc: "2026-09-08T13:30Z",
        distance_nm: 4_870,
        service_speed_kn: 12.0,
        cargo_tonnes: 50_100,
        cargo_description: "Maize in bulk",
        eu_coverage_bps: 5000,
        true_saving_bps: 20,
        scenario: "device_fault",
        note_ko:
          "공기윤활 압축기 고장으로 항차 대부분 구간에서 설비가 멈춘 사례다. 실제 절감이 기준선 보수 차감분에 못 미쳐 인정 절감량이 0이 된다.",
        heavy_weather: [{ day: 10, beaufort: 8 }],
        off_range: [{ day: 5, side: "slow" }],
      },
    ],
  },
  {
    imo: 9900038,
    name: "ALPHA DASOM (MOCK)",
    name_ko: "알파 다솜(모의)",
    size_class: "Handymax",
    dwt: 48_000,
    built_year: 2012,
    device_kind: "pbcf",
    device_kind_code: 2,
    device_ko: "PBCF(프로펠러 보스 캡 핀)",
    device_saving_bps: 350,
    saving_variation: 0.1,
    saving_basis_ko:
      "아프라막스 탱커 장착 전후 실선 시험의 축마력 감소 약 3.7%(14.5노트 3.8%, 15.5노트 3.5%)와 모형시험 약 3.5%에 근거해 3.5%로 둔 값이다(research/domain-esd.md 표 8, 출처 25).",
    device_capex_krw: 150_000_000,
    device_capex_note_ko: "[가정] 공개된 투자비 근거를 확인하지 못해 시연용으로 둔 값이다(research/domain-esd.md 표 8의 PBCF 행은 투자비 확인 못함).",
    retrofit_completed: "2026-06-30",
    fuel_grade: "HFO",
    fuel_grade_note_ko: "[가정] 스크러버를 갖추고 ISO 8217 RMG 380 등급의 고유황유(HSFO)를 쓴다고 보고 EU MRV의 HFO로 분류한다.",
    noise_rel_std: 0.03,
    baseline_start: "2024-12-18",
    truth: {
      laden: { fuel_t_at_13kn: 21.0, n: 2.78, speed_min_kn: 10.0, speed_max_kn: 13.5 },
      ballast: { fuel_t_at_13kn: 18.27, n: 2.72, speed_min_kn: 10.5, speed_max_kn: 14.0 },
    },
    voyages: [
      {
        voyage_no: 1,
        loading_condition: "laden",
        from: PORTS.ARROS,
        to: PORTS.NLAMS,
        departure_utc: "2026-07-27T18:00Z",
        distance_nm: 6_480,
        service_speed_kn: 11.8,
        cargo_tonnes: 39_800,
        cargo_description: "Soya bean meal in bulk",
        eu_coverage_bps: 5000,
        true_saving_bps: 350,
        scenario: "normal",
        note_ko: "역외 항에서 EU 항으로 가는 만선 항차다.",
        heavy_weather: [{ day: 17, beaufort: 7 }],
        off_range: [
          { day: 1, side: "slow" },
          { day: 11, side: "fast" },
        ],
      },
      {
        voyage_no: 2,
        loading_condition: "ballast",
        from: PORTS.NLAMS,
        to: PORTS.USHOU,
        departure_utc: "2026-09-01T08:30Z",
        distance_nm: 5_050,
        service_speed_kn: 12.4,
        cargo_tonnes: 0,
        cargo_description: "None (ballast passage)",
        eu_coverage_bps: 5000,
        true_saving_bps: 350,
        scenario: "normal",
        note_ko: "EU 항에서 역외 선적항으로 가는 공선 항차다.",
        heavy_weather: [
          { day: 3, beaufort: 8 },
          { day: 4, beaufort: 7 },
        ],
        off_range: [{ day: 14, side: "slow" }],
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// Scrubber vessel (price-spread method)
// ---------------------------------------------------------------------------

// Equivalence correction between the high-sulphur fuel burnt and the
// low-sulphur fuel it replaced: 1 − (40.5 / 41.0) × (1 − 0.03) = 4.2%, the
// lower heating value ratio of HFO to LFO (EU defaults) and the upper end of
// the extra consumption of driving the scrubber. [assumption, data/README.md 8]
const SCRUBBER_EQUIVALENCE_BPS = 420;
/** Metering error of the fuel mass flow meter. [assumption, data/README.md 8] */
const SCRUBBER_METERING_ERROR_BPS = 100;
// Physical upper bound on daily consumption, registered on chain: a report
// row above it is rejected. Main engine of about 16,800 kW at full load,
// 175 g/kWh, 24 h = 70.6 t, rounded up. [assumption, data/README.md 8]
const SCRUBBER_DAILY_MAX_FUEL_KG = 75_000;
// Share of the price-spread benefit the charterer pays over. There is no
// standard practice; 50:50 is one of the terms seen. [assumption, data/README.md 8]
const SCRUBBER_CHARTERER_SHARE_BPS = 5000;

interface ScrubberVoyageSpec {
  voyage_no: number;
  loading_condition: LoadingCondition;
  from: PortRef;
  to: PortRef;
  departure_utc: string;
  distance_nm: number;
  service_speed_kn: number;
  cargo_tonnes: number;
  cargo_description: string;
  eu_coverage_bps: number;
  scenario: "full_operation" | "partial_operation" | "scrubber_fault";
  note_ko: string;
  /** Day indices (0 = departure day) on which the scrubber did not run, with the reason. */
  scrubber_off: { from_day: number; to_day: number; reason_ko: string }[];
  /** Every segment idle (scrubber fault). */
  all_off: boolean;
}

const SCRUBBER_PORTS = {
  BRPDM: { locode: "BRPDM", name: "Ponta da Madeira" },
  ZASDB: { locode: "ZASDB", name: "Saldanha Bay" },
} satisfies Record<string, PortRef>;

// The on-chain pool name is limited to 32 bytes, which the "(모의)" mark
// would exceed; the mark is carried by the display name.
const SCRUBBER_POOL = { name: "부산 스크러버 리스 1호", display_name_ko: "부산 스크러버 리스 1호(모의)" };

const SCRUBBER_VESSEL = {
  imo: 9900041,
  name: "ALPHA RAON (MOCK)",
  name_ko: "알파 라온(모의)",
  size_class: "Capesize",
  dwt: 180_000,
  built_year: 2016,
  device_kind: "scrubber",
  device_ko: "배기가스 세정장치(스크러버)",
  device_capex_krw: 3_970_000_000,
  device_capex_note_ko:
    "[가정] 케이프사이즈 벌크선의 스크러버 개조 설치비를 300만 달러로 잡고 1달러 1,326.20원으로 환산해 천만 원 단위로 내린 값이다. 공개 문헌의 개조 비용이 MR 탱커 약 250만 달러, VLCC 400만~450만 달러이므로 그 사이 크기의 선박에 맞춰 고른 시연용 값이며 실제 리스 계약의 금액이 아니다(research/domain-scrubber.md 표 1).",
  retrofit_completed: "2026-04-17",
  fuel_grade: "HFO" as FuelGrade,
  fuel_grade_note_ko:
    "[가정] 스크러버 가동 구간에서는 ISO 8217 RMG 380 등급의 고유황유(HSFO)를 쓰고, 미가동 구간에서는 규제 적합유(VLSFO)로 바꾼다. 항차의 연료 등급은 주 연료인 HFO로 적는다.",
  noise_rel_std: 0.03,
  truth: {
    laden: { fuel_t_at_13kn: 46.0, n: 3.0, speed_min_kn: 10.5, speed_max_kn: 14.0 },
    ballast: { fuel_t_at_13kn: 39.5, n: 2.9, speed_min_kn: 11.0, speed_max_kn: 14.5 },
  } satisfies Record<LoadingCondition, TrueCurve>,
  voyages: [
    {
      voyage_no: 1,
      loading_condition: "laden",
      from: SCRUBBER_PORTS.BRPDM,
      to: PORTS.NLRTM,
      departure_utc: "2026-08-02T09:00Z",
      distance_nm: 4_140,
      service_speed_kn: 12.4,
      cargo_tonnes: 171_000,
      cargo_description: "Iron ore in bulk",
      eu_coverage_bps: 5000,
      scenario: "full_operation",
      note_ko: "전 구간에서 스크러버를 가동해 고유황유를 쓴 만선 항차다.",
      scrubber_off: [],
      all_off: false,
    },
    {
      voyage_no: 2,
      loading_condition: "ballast",
      from: PORTS.NLRTM,
      to: SCRUBBER_PORTS.ZASDB,
      departure_utc: "2026-08-20T14:00Z",
      distance_nm: 6_180,
      service_speed_kn: 13.0,
      cargo_tonnes: 0,
      cargo_description: "None (ballast passage)",
      eu_coverage_bps: 5000,
      scenario: "partial_operation",
      note_ko:
        "출항 직후 개방형 세정수 배출이 금지된 항만·연안 구간과 항해 중 세정수 펌프 정비 기간에 스크러버를 세우고 규제 적합유를 쓴 공선 항차다.",
      scrubber_off: [
        { from_day: 0, to_day: 2, reason_ko: "개방형 세정수 배출이 금지된 항만·연안 해역 통과 [가정]" },
        { from_day: 10, to_day: 12, reason_ko: "세정수 펌프 정비 [가정]" },
      ],
      all_off: false,
    },
    {
      voyage_no: 3,
      loading_condition: "laden",
      from: SCRUBBER_PORTS.ZASDB,
      to: PORTS.NLRTM,
      departure_utc: "2026-09-14T07:30Z",
      distance_nm: 6_180,
      service_speed_kn: 12.2,
      cargo_tonnes: 168_500,
      cargo_description: "Iron ore in bulk",
      eu_coverage_bps: 5000,
      scenario: "scrubber_fault",
      note_ko: "스크러버 고장으로 전 구간에서 규제 적합유를 쓴 항차다. 가격차 이익이 없어 지급액이 0이다.",
      scrubber_off: [],
      all_off: true,
    },
  ] satisfies ScrubberVoyageSpec[],
};

// ---------------------------------------------------------------------------
// Synthesis
// ---------------------------------------------------------------------------

const BEAUFORT_LEVELS = [2, 3, 4, 5, 6, 7, 8];
const BEAUFORT_WEIGHTS = [14, 27, 27, 17, 9, 4, 2];

/** Added resistance in waves and wind: consumption multiplier at a given Beaufort number. */
function weatherFactor(beaufort: number): number {
  if (beaufort <= 3) return 1;
  if (beaufort === 4) return 1.01;
  if (beaufort === 5) return 1.025;
  if (beaufort === 6) return 1.045;
  if (beaufort === 7) return 1.09;
  return 1.16;
}

/** Weather persists from day to day: mostly unchanged or one step, sometimes a fresh draw. */
function nextBeaufort(rng: Prng, previous: number | undefined, cap: number): number {
  let value: number;
  const roll = rng.next();
  if (previous === undefined || roll < 0.2) {
    value = BEAUFORT_LEVELS[rng.weighted(BEAUFORT_WEIGHTS)];
  } else if (roll < 0.6) {
    value = previous;
  } else {
    value = previous + (rng.next() < 0.5 ? -1 : 1);
  }
  return Math.min(cap, Math.max(2, value));
}

function trueFuelTonnesPerDay(curve: TrueCurve, speedKn: number): number {
  return curve.fuel_t_at_13kn * Math.pow(speedKn / 13, curve.n);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * One reported day. Distance and hours are rounded first and the reported
 * speed is their quotient, so the three columns are mutually consistent.
 */
function makeRow(date: string, speedKn: number, hours: number, beaufort: number, fuelTonnes: number, distanceNm?: number): ReportRow {
  const distance = round(distanceNm ?? speedKn * hours, 1);
  return {
    date,
    distance_nm: distance,
    hours,
    speed_kn: round(distance / hours, 2),
    beaufort,
    me_fuel_t: round(fuelTonnes, 2),
  };
}

function isoMinute(ms: number): string {
  return new Date(ms).toISOString().slice(0, 16) + "Z";
}

function parseUtc(text: string): number {
  const ms = Date.parse(text.length === 10 ? `${text}T00:00:00Z` : text.replace("Z", ":00Z"));
  if (Number.isNaN(ms)) throw new Error(`bad UTC time: ${text}`);
  return ms;
}

/**
 * Pre-retrofit noon reports: alternating laden and ballast passages on one
 * timeline, each with a short departure day, full days and a short arrival
 * day, separated by port stays.
 */
function generateBaseline(spec: VesselSpec): Record<LoadingCondition, ReportRow[]> {
  const rng = new Prng(`${SEED}/baseline/${spec.imo}`);
  const rows: Record<LoadingCondition, ReportRow[]> = { laden: [], ballast: [] };
  let day = parseUtc(spec.baseline_start);
  let leg = 0;
  while (rows.laden.length < MIN_BASELINE_DAYS || rows.ballast.length < MIN_BASELINE_DAYS) {
    const condition = CONDITIONS[leg % 2];
    const curve = spec.truth[condition];
    const fullDays = rng.int(7, 21);
    let beaufort: number | undefined;
    // The ordered speed changes every few days, which spreads the baseline
    // over the whole operating range instead of one speed per passage.
    let orderedSpeed = 0;
    let orderDaysLeft = 0;
    for (let i = 0; i < fullDays + 2; i++) {
      if (orderDaysLeft === 0) {
        orderedSpeed = rng.uniform(curve.speed_min_kn, curve.speed_max_kn);
        orderDaysLeft = rng.int(3, 6);
      }
      orderDaysLeft--;
      beaufort = nextBeaufort(rng, beaufort, 8);
      const edge = i === 0 || i === fullDays + 1;
      // Besides departure and arrival, a few days lose hours to drifting for engine work.
      const hours = edge ? round(rng.uniform(5, 22), 1) : rng.next() < 0.03 ? round(rng.uniform(15, 22.5), 1) : 24;
      const weatherLoss = beaufort >= 8 ? 1.2 : beaufort === 7 ? 0.6 : 0;
      const speed = clamp(orderedSpeed + 0.25 * rng.normal() - weatherLoss, curve.speed_min_kn - 0.8, curve.speed_max_kn + 0.3);
      const fuel =
        trueFuelTonnesPerDay(curve, speed) * (hours / 24) * weatherFactor(beaufort) * (1 + spec.noise_rel_std * rng.normal());
      rows[condition].push(makeRow(new Date(day).toISOString().slice(0, 10), speed, hours, beaufort, fuel));
      day += DAY_MS;
    }
    day += rng.int(3, 8) * DAY_MS;
    leg++;
  }
  return rows;
}

interface GeneratedVoyage {
  rows: ReportRow[];
  departure_ms: number;
  arrival_ms: number;
}

/**
 * Post-retrofit voyage: noon reports at 12:00 UTC from departure until the
 * route distance is covered, so the arrival time follows from the speeds.
 * Daily fuel is the true pre-retrofit law for the loading condition, reduced
 * by the realised saving, with the same weather effect and noise as the
 * baseline period.
 */
function generateVoyage(spec: VesselSpec, voyage: VoyageSpec, curve: OnChainCurve): GeneratedVoyage {
  const rng = new Prng(`${SEED}/voyage/${spec.imo}/${voyage.voyage_no}`);
  const truth = spec.truth[voyage.loading_condition];
  const validMin = curve.min_speed_centikn / 100;
  const validMax = (curve.min_speed_centikn + 15 * curve.step_centikn) / 100;
  if (voyage.service_speed_kn < validMin + 0.5 || voyage.service_speed_kn > validMax - 0.5) {
    throw new Error(`voyage ${spec.imo}-${voyage.voyage_no}: service speed outside the valid range ${validMin}-${validMax}`);
  }
  const heavy = new Map(voyage.heavy_weather.map((e) => [e.day, e.beaufort]));
  const offRange = new Map(voyage.off_range.map((e) => [e.day, e.side]));

  const departure = parseUtc(voyage.departure_utc);
  const rows: ReportRow[] = [];
  let periodStart = departure;
  let noon = Math.floor(departure / DAY_MS) * DAY_MS + 12 * HOUR_MS;
  if (noon <= departure) noon += DAY_MS;
  let remaining = voyage.distance_nm;
  let beaufort: number | undefined;
  let arrival = 0;

  for (let day = 0; arrival === 0; day++) {
    const forced = heavy.get(day);
    beaufort = forced ?? nextBeaufort(rng, beaufort, MAX_BEAUFORT);
    const side = offRange.get(day);
    let speed: number;
    if (side === "slow") speed = validMin - rng.uniform(0.4, 0.9);
    else if (side === "fast") speed = validMax + rng.uniform(0.3, 0.6);
    else speed = clamp(voyage.service_speed_kn + 0.25 * rng.normal() - (forced ? 0.6 : 0), validMin + 0.1, validMax - 0.1);

    let hours = round((noon - periodStart) / HOUR_MS, 1);
    let distance = speed * hours;
    let reportAt = noon;
    if (distance >= remaining) {
      hours = round(remaining / speed, 1);
      distance = remaining;
      arrival = periodStart + Math.round(hours * 10) * (HOUR_MS / 10);
      reportAt = arrival;
      if (hours < 2 || hours >= MIN_HOURS_X10 / 10) {
        throw new Error(`voyage ${spec.imo}-${voyage.voyage_no}: arrival day of ${hours} h; adjust the route distance`);
      }
    }
    const savingShare =
      (voyage.true_saving_bps / 10000) * (1 + spec.saving_variation * rng.uniform(-1, 1));
    const fuel =
      trueFuelTonnesPerDay(truth, speed) *
      (hours / 24) *
      weatherFactor(beaufort) *
      (1 - savingShare) *
      (1 + spec.noise_rel_std * rng.normal());
    const row = makeRow(isoMinute(reportAt), speed, hours, beaufort, fuel, distance);
    rows.push(row);
    remaining -= row.distance_nm;
    periodStart = noon;
    noon += DAY_MS;
    if (day < 1 && arrival !== 0) throw new Error(`voyage ${spec.imo}-${voyage.voyage_no} is too short`);
  }

  for (const day of [...heavy.keys(), ...offRange.keys()]) {
    if (day <= 0 || day >= rows.length - 1) {
      throw new Error(`voyage ${spec.imo}-${voyage.voyage_no}: event day ${day} is not a full sea day`);
    }
  }
  if (rows.length > MAX_NOON_REPORTS) {
    throw new Error(`voyage ${spec.imo}-${voyage.voyage_no}: ${rows.length} noon reports exceed ${MAX_NOON_REPORTS}`);
  }
  return { rows, departure_ms: departure, arrival_ms: arrival };
}

interface GeneratedScrubberVoyage {
  rows: ScrubberReportRow[];
  departure_ms: number;
  arrival_ms: number;
}

/**
 * Voyage of the scrubber vessel: noon reports at 12:00 UTC until the route
 * distance is covered. A scrubber does not change consumption, so daily fuel
 * follows the speed-fuel law with weather and noise only; what varies is
 * whether the scrubber ran in the segment.
 */
function generateScrubberVoyage(voyage: ScrubberVoyageSpec): GeneratedScrubberVoyage {
  const spec = SCRUBBER_VESSEL;
  const rng = new Prng(`${SEED}/scrubber/${spec.imo}/${voyage.voyage_no}`);
  const truth = spec.truth[voyage.loading_condition];
  const departure = parseUtc(voyage.departure_utc);
  const rows: ScrubberReportRow[] = [];
  let periodStart = departure;
  let noon = Math.floor(departure / DAY_MS) * DAY_MS + 12 * HOUR_MS;
  if (noon <= departure) noon += DAY_MS;
  let remaining = voyage.distance_nm;
  let beaufort: number | undefined;
  let arrival = 0;

  for (let day = 0; arrival === 0; day++) {
    beaufort = nextBeaufort(rng, beaufort, 8);
    const weatherLoss = beaufort >= 8 ? 1.2 : beaufort === 7 ? 0.6 : 0;
    const speed = clamp(voyage.service_speed_kn + 0.25 * rng.normal() - weatherLoss, truth.speed_min_kn, truth.speed_max_kn);
    let hours = round((noon - periodStart) / HOUR_MS, 1);
    let distance = speed * hours;
    let reportAt = noon;
    if (distance >= remaining) {
      hours = round(remaining / speed, 1);
      distance = remaining;
      arrival = periodStart + Math.round(hours * 10) * (HOUR_MS / 10);
      reportAt = arrival;
      if (hours < 2 || hours >= MIN_HOURS_X10 / 10) {
        throw new Error(`voyage ${spec.imo}-${voyage.voyage_no}: arrival day of ${hours} h; adjust the route distance`);
      }
    }
    const fuel =
      trueFuelTonnesPerDay(truth, speed) * (hours / 24) * weatherFactor(beaufort) * (1 + spec.noise_rel_std * rng.normal());
    const idle = voyage.all_off || voyage.scrubber_off.some((span) => day >= span.from_day && day <= span.to_day);
    const row = { ...makeRow(isoMinute(reportAt), speed, hours, beaufort, fuel, distance), scrubber_on: !idle };
    rows.push(row);
    remaining -= row.distance_nm;
    periodStart = noon;
    noon += DAY_MS;
  }

  for (const span of voyage.scrubber_off) {
    if (span.from_day < 0 || span.to_day >= rows.length) {
      throw new Error(`voyage ${spec.imo}-${voyage.voyage_no}: idle span ${span.from_day}-${span.to_day} is outside the voyage`);
    }
  }
  if (rows.length > MAX_NOON_REPORTS) {
    throw new Error(`voyage ${spec.imo}-${voyage.voyage_no}: ${rows.length} noon reports exceed ${MAX_NOON_REPORTS}`);
  }
  return { rows, departure_ms: departure, arrival_ms: arrival };
}

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------

/** price × rate with both given in hundredths, rounded half up to whole won. */
function toKrw(priceCents: bigint, rateCents: bigint): number {
  return Number((priceCents * rateCents + 5000n) / 10000n);
}

function buildPrices() {
  const eurKrwCents = 142578n;
  const usdKrwCents = 132620n;
  return {
    mock: false,
    note_ko:
      "가격과 환율은 research/domain-esd.md 표 6의 조사값이다. 원화 환산값은 가격 × 환율을 원 단위로 반올림한 정수이며 프로그램의 verify_voyage 입력으로 쓴다.",
    price_date: 20261204,
    eua: {
      price_eur_per_tonne: 84.01,
      as_of: "2026-12-04",
      basis_ko: "EUA 2026-12-04 정산가",
      source_no: 11,
      source: "Purely Energy, EU ETS Carbon Allowance Prices",
      url: "https://www.purelyenergy.co.uk/tools/carbon/eu-ets",
    },
    eur_krw: {
      rate: 1425.78,
      as_of: "2026-12-07",
      basis_ko: "서울외국환중개 매매기준율",
      source_no: 24,
      source: "서울외국환중개 오늘의 환율",
      url: "http://www.smbs.biz/ExRate/TodayExRate.jsp",
    },
    usd_krw: {
      rate: 1326.2,
      as_of: "2026-12-02",
      basis_ko: "원/달러 환율",
      source_no: 24,
      source: "철강금속신문(2026-12-02)",
      url: "https://www.snmnews.com/news/articleView.html?idxno=578235",
    },
    fuel: {
      LFO: {
        product: "VLSFO",
        port: "Singapore",
        price_usd_per_tonne: 801,
        as_of: "2026-12-04",
        basis_ko: "싱가포르 VLSFO 2026-12 월중 평균(12-04까지)",
        source_no: 14,
        source: "ENGINE, East of Suez Market Update 4 Dec",
        url: "https://www.engine.online/news/east-of-suez-market-update-4-dec-850b",
      },
      HFO: {
        product: "HSFO",
        port: "Singapore",
        price_usd_per_tonne: 606,
        as_of: "2026-12-04",
        basis_ko: "싱가포르 HSFO 2026-12 월중 평균(12-04까지)",
        source_no: 14,
        source: "ENGINE, East of Suez Market Update 4 Dec",
        url: "https://www.engine.online/news/east-of-suez-market-update-4-dec-850b",
      },
    },
    eua_price_krw_per_tonne: toKrw(8401n, eurKrwCents),
    fuel_price_krw_per_tonne: {
      LFO: toKrw(80100n, usdKrwCents),
      HFO: toKrw(60600n, usdKrwCents),
    },
    // Low-sulphur minus high-sulphur price, for display. verify_voyage of a
    // scrubber vessel takes the two prices themselves (LFO as the fuel price,
    // HFO in the allowance price argument). (801 − 606) USD/t × 1,326.20 KRW/USD.
    price_spread: {
      low_sulphur: "LFO",
      high_sulphur: "HFO",
      usd_per_tonne: 195,
      basis_ko: "싱가포르 VLSFO와 HSFO의 2026-12 월중 평균 가격 차이",
      range_note_ko:
        "가격차는 고정값이 아니다. 2020년 이후 톤당 67.5달러(2020-11)에서 420.5달러(2022-05) 사이를 움직였다(research/domain-scrubber.md 3절).",
    },
    price_spread_krw_per_tonne: toKrw(19500n, usdKrwCents),
  };
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

function writeText(relativePath: string, text: string): void {
  const path = join(DATA_DIR, relativePath);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

function writeJson(relativePath: string, value: unknown): void {
  writeText(relativePath, JSON.stringify(value, null, 2) + "\n");
}

function utf8Length(text: string): number {
  return Buffer.byteLength(text, "utf8");
}

/** Writes the scrubber vessel's voyage files and returns its vessels.json and expected.json entries. */
function buildScrubber(spreadPrices: PriceSpreadPrices, priceDate: number): { vessel: unknown; expected: unknown[] } {
  const spec = SCRUBBER_VESSEL;
  if (imoChecksumValid(spec.imo)) throw new Error(`IMO ${spec.imo} has a valid check digit; mock numbers must not`);
  if (utf8Length(spec.name) > 32 || utf8Length(spec.name_ko) > 32) throw new Error(`name of ${spec.imo} exceeds 32 bytes`);
  if (utf8Length(SCRUBBER_POOL.name) > 32) throw new Error("scrubber pool name exceeds 32 bytes");

  const params = {
    min_hours_x10: MIN_HOURS_X10,
    bau_bps: SCRUBBER_EQUIVALENCE_BPS,
    uncertainty_bps: SCRUBBER_METERING_ERROR_BPS,
    charterer_share_bps: SCRUBBER_CHARTERER_SHARE_BPS,
  };
  const voyageKeys: string[] = [];
  const expected: unknown[] = [];

  for (const voyage of spec.voyages) {
    const key = `${spec.imo}-${voyage.voyage_no}`;
    voyageKeys.push(key);
    const generated = generateScrubberVoyage(voyage);
    const csv = toScrubberCsv(generated.rows);
    writeText(`voyages/${key}.csv`, csv);

    const noonReports = generated.rows.map(toScrubberProgramUnits);
    if (!noonReports.every((report) => withinDailyMax(report, SCRUBBER_DAILY_MAX_FUEL_KG))) {
      throw new Error(`voyage ${key}: a segment burns more than the daily maximum`);
    }
    const fuelConsumedKg = noonReports.reduce((sum, r) => sum + r.fuel_10kg * 10, 0);
    const hoursAtSeaX10 = noonReports.reduce((sum, r) => sum + r.hours_x10, 0);
    const distanceNmX10 = generated.rows.reduce((sum, r) => sum + Math.round(r.distance_nm * 10), 0);
    if (generated.arrival_ms - generated.departure_ms !== hoursAtSeaX10 * (HOUR_MS / 10)) {
      throw new Error(`voyage ${key}: hours at sea differ from arrival − departure`);
    }
    // High-sulphur fuel is burnt only while the scrubber runs; the rest is compliant fuel.
    const highSulphurKg = noonReports.reduce((sum, r, i) => sum + (generated.rows[i].scrubber_on ? r.fuel_10kg * 10 : 0), 0);
    const byGrade: [FuelGrade, number][] = [
      ["HFO", highSulphurKg],
      ["LFO", fuelConsumedKg - highSulphurKg],
    ];
    const co2Kg = byGrade.reduce((sum, [grade, kg]) => sum + Math.floor((kg * EMISSION_FACTOR_X1000[grade]) / 1000), 0);

    writeJson(`voyages/${key}.json`, {
      mock: true,
      mock_notice_ko: "모의 데이터다. 실제 선박의 운항 기록이 아니다.",
      key,
      imo: spec.imo,
      vessel_name: spec.name,
      voyage_no: voyage.voyage_no,
      loading_condition: voyage.loading_condition,
      eu_coverage_bps: voyage.eu_coverage_bps,
      eu_mrv: {
        port_of_departure: voyage.from,
        port_of_arrival: voyage.to,
        departure_utc: isoMinute(generated.departure_ms),
        arrival_utc: isoMinute(generated.arrival_ms),
        distance_travelled_nm: distanceNmX10 / 10,
        time_spent_at_sea_hours: hoursAtSeaX10 / 10,
        cargo_carried_tonnes: voyage.cargo_tonnes,
        cargo_description: voyage.cargo_description,
        transport_work_tonne_nm: Math.round((distanceNmX10 * voyage.cargo_tonnes) / 10),
        fuel_consumed: byGrade
          .filter(([, kg]) => kg > 0)
          .map(([grade, kg]) => ({
            fuel_type: grade,
            consumed_tonnes: kg / 1000,
            emission_factor_tco2_per_tonne: EMISSION_FACTOR_X1000[grade] / 1000,
            scope_ko:
              grade === "HFO"
                ? "스크러버 가동 구간의 주기관 추진용 고유황유 소모량이다."
                : "스크러버 미가동 구간의 주기관 추진용 규제 적합유 소모량이다.",
          })),
        co2_emitted_tonnes: co2Kg / 1000,
      },
      mock_generation: {
        scenario: voyage.scenario,
        service_speed_kn: voyage.service_speed_kn,
        scrubber_off: voyage.all_off
          ? [{ from_day: 0, to_day: generated.rows.length - 1, reason_ko: "스크러버 고장 [가정]" }]
          : voyage.scrubber_off,
        note_ko: voyage.note_ko,
      },
      report_file: `${key}.csv`,
      program_input: {
        voyage_no: voyage.voyage_no,
        loading_condition: LOADING_CONDITION_INDEX[voyage.loading_condition],
        departure_port: voyage.from.locode,
        arrival_port: voyage.to.locode,
        departure_ts: generated.departure_ms / 1000,
        arrival_ts: generated.arrival_ms / 1000,
        distance_nm_x10: distanceNmX10,
        hours_at_sea_x10: hoursAtSeaX10,
        cargo_tonnes: voyage.cargo_tonnes,
        fuel_grade: spec.fuel_grade,
        fuel_consumed_kg: fuelConsumedKg,
        eu_coverage_bps: voyage.eu_coverage_bps,
        report_hash: createHash("sha256").update(csv).digest("hex"),
        noon_reports: noonReports,
      },
    });

    expected.push({
      key,
      imo: spec.imo,
      voyage_no: voyage.voyage_no,
      loading_condition: voyage.loading_condition,
      scenario: voyage.scenario,
      price_date: priceDate,
      result: computePriceSpreadSavings(params, noonReports, spreadPrices),
    });
  }

  return {
    vessel: {
      mock: true,
      imo: spec.imo,
      name: spec.name,
      name_ko: spec.name_ko,
      ship_type: "Bulk carrier",
      size_class: spec.size_class,
      dwt: spec.dwt,
      built_year: spec.built_year,
      device_kind: spec.device_kind,
      device_kind_code: DEVICE_KIND_SCRUBBER,
      device_ko: spec.device_ko,
      method: "price_spread",
      device_capex_krw: spec.device_capex_krw,
      device_capex_note_ko: spec.device_capex_note_ko,
      retrofit_completed: spec.retrofit_completed,
      fuel_grade: spec.fuel_grade,
      fuel_grade_note_ko: spec.fuel_grade_note_ko,
      roles: ROLES,
      min_hours_x10: MIN_HOURS_X10,
      daily_max_fuel_kg: SCRUBBER_DAILY_MAX_FUEL_KG,
      daily_max_fuel_note_ko:
        "[가정] 일 최대 소모량 75,000 kg. 주기관 약 16,800 kW가 전부하로 24시간 돌 때의 소모량(175 g/kWh 기준 약 70.6 t)을 올림한 값이다. 이보다 많은 구간 소모량은 운항보고 제출에서 거절된다.",
      // bau_bps and uncertainty_bps carry the two coefficients of the price-spread method.
      bau_bps: SCRUBBER_EQUIVALENCE_BPS,
      bau_note_ko:
        "[가정] 등가 보정 계수 4.2%. 고유황유와 저유황유의 저위발열량 비(40.5 ÷ 41.0)와 스크러버 구동에 드는 추가 소모(상단 3%)를 합친 값이다.",
      uncertainty_bps: SCRUBBER_METERING_ERROR_BPS,
      uncertainty_note_ko: "[가정] 연료 유량계의 계량 오차 계수 1%.",
      charterer_share_bps: SCRUBBER_CHARTERER_SHARE_BPS,
      charterer_share_note_ko:
        "[가정] 가격차 이익 가운데 용선자가 지급하는 비율 50%. 표준 관행은 없고 50:50은 공개 발언으로 확인되는 조건 가운데 하나다.",
      voyages: voyageKeys,
    },
    expected,
  };
}

function main(): void {
  // Generated folders are rebuilt from scratch so a renamed voyage leaves no stale file.
  rmSync(join(DATA_DIR, "baseline"), { recursive: true, force: true });
  rmSync(join(DATA_DIR, "voyages"), { recursive: true, force: true });

  const prices = buildPrices();
  const priceInput: Prices = {
    price_date: prices.price_date,
    eua_price_krw_per_tonne: prices.eua_price_krw_per_tonne,
    fuel_price_krw_per_tonne: prices.fuel_price_krw_per_tonne,
  };
  const filter = { max_beaufort: MAX_BEAUFORT, min_hours_x10: MIN_HOURS_X10 };

  if (utf8Length(POOL.name) > 32) throw new Error("pool name exceeds 32 bytes");
  const vesselsOut: unknown[] = [];
  const expectedOut: unknown[] = [];

  for (const spec of VESSELS) {
    if (imoChecksumValid(spec.imo)) throw new Error(`IMO ${spec.imo} has a valid check digit; mock numbers must not`);
    if (utf8Length(spec.name) > 32 || utf8Length(spec.name_ko) > 32) throw new Error(`name of ${spec.imo} exceeds 32 bytes`);

    const baselineRows = generateBaseline(spec);
    const fits: BaselineFit[] = [];
    const curves: OnChainCurve[] = [];
    for (const condition of CONDITIONS) {
      const rows = baselineRows[condition];
      writeText(`baseline/${spec.imo}-${condition}.csv`, toCsv(BASELINE_COLUMNS, rows));
      const fit = fitBaseline(rows, filter);
      if (!(fit.r2 > MIN_R2)) {
        throw new Error(`baseline of ${spec.imo} (${condition}) has R² ${fit.r2.toFixed(4)}, not above ${MIN_R2}`);
      }
      fits.push(fit);
      curves.push(buildCurve(fit));
    }
    // One discount per vessel: the larger of the two loading conditions.
    const uncertainty = Math.max(...fits.map((fit) => uncertaintyBps(fit.residual_rel_std)));

    const vesselParams = {
      baseline: curves,
      max_beaufort: MAX_BEAUFORT,
      min_hours_x10: MIN_HOURS_X10,
      bau_bps: BAU_BPS,
      uncertainty_bps: uncertainty,
      charterer_share_bps: CHARTERER_SHARE_BPS,
    };

    const voyageKeys: string[] = [];
    for (const voyage of spec.voyages) {
      const key = `${spec.imo}-${voyage.voyage_no}`;
      voyageKeys.push(key);
      const index = LOADING_CONDITION_INDEX[voyage.loading_condition];
      const generated = generateVoyage(spec, voyage, curves[index]);
      const csv = toCsv(VOYAGE_COLUMNS, generated.rows);
      writeText(`voyages/${key}.csv`, csv);

      const noonReports = generated.rows.map(toProgramUnits);
      // Voyage totals are the sums of the integerised noon reports, so the
      // program's 1% consistency check on fuel and hours holds exactly.
      const fuelConsumedKg = noonReports.reduce((sum, r) => sum + r.fuel_10kg * 10, 0);
      const hoursAtSeaX10 = noonReports.reduce((sum, r) => sum + r.hours_x10, 0);
      const distanceNmX10 = generated.rows.reduce((sum, r) => sum + Math.round(r.distance_nm * 10), 0);
      if (generated.arrival_ms - generated.departure_ms !== hoursAtSeaX10 * (HOUR_MS / 10)) {
        throw new Error(`voyage ${key}: hours at sea differ from arrival − departure`);
      }
      const emissionFactor = EMISSION_FACTOR_X1000[spec.fuel_grade];
      const co2Kg = Math.floor((fuelConsumedKg * emissionFactor) / 1000);

      writeJson(`voyages/${key}.json`, {
        mock: true,
        mock_notice_ko: "모의 데이터다. 실제 선박의 운항 기록이 아니다.",
        key,
        imo: spec.imo,
        vessel_name: spec.name,
        voyage_no: voyage.voyage_no,
        loading_condition: voyage.loading_condition,
        eu_coverage_bps: voyage.eu_coverage_bps,
        eu_mrv: {
          port_of_departure: voyage.from,
          port_of_arrival: voyage.to,
          departure_utc: isoMinute(generated.departure_ms),
          arrival_utc: isoMinute(generated.arrival_ms),
          distance_travelled_nm: distanceNmX10 / 10,
          time_spent_at_sea_hours: hoursAtSeaX10 / 10,
          cargo_carried_tonnes: voyage.cargo_tonnes,
          cargo_description: voyage.cargo_description,
          transport_work_tonne_nm: Math.round((distanceNmX10 * voyage.cargo_tonnes) / 10),
          fuel_consumed: [
            {
              fuel_type: spec.fuel_grade,
              consumed_tonnes: fuelConsumedKg / 1000,
              emission_factor_tco2_per_tonne: emissionFactor / 1000,
              scope_ko: "주기관 추진용 소모량만 포함한다.",
            },
          ],
          co2_emitted_tonnes: co2Kg / 1000,
        },
        mock_generation: {
          scenario: voyage.scenario,
          true_saving_bps: voyage.true_saving_bps,
          service_speed_kn: voyage.service_speed_kn,
          note_ko: voyage.note_ko,
        },
        report_file: `${key}.csv`,
        program_input: {
          voyage_no: voyage.voyage_no,
          loading_condition: index,
          departure_port: voyage.from.locode,
          arrival_port: voyage.to.locode,
          departure_ts: generated.departure_ms / 1000,
          arrival_ts: generated.arrival_ms / 1000,
          distance_nm_x10: distanceNmX10,
          hours_at_sea_x10: hoursAtSeaX10,
          cargo_tonnes: voyage.cargo_tonnes,
          fuel_grade: spec.fuel_grade,
          fuel_consumed_kg: fuelConsumedKg,
          eu_coverage_bps: voyage.eu_coverage_bps,
          report_hash: createHash("sha256").update(csv).digest("hex"),
          noon_reports: noonReports,
        },
      });

      const result = computeSavings(
        vesselParams,
        {
          loading_condition: voyage.loading_condition,
          fuel_grade: spec.fuel_grade,
          eu_coverage_bps: voyage.eu_coverage_bps,
          noon_reports: noonReports,
        },
        priceInput,
      );
      expectedOut.push({
        key,
        imo: spec.imo,
        voyage_no: voyage.voyage_no,
        loading_condition: voyage.loading_condition,
        scenario: voyage.scenario,
        device_saving_bps: spec.device_saving_bps,
        // Display aid only: creditable_saving_kg / baseline_fuel_kg, floored to bps.
        creditable_rate_bps: Math.floor((result.creditable_saving_kg * 10000) / result.baseline_fuel_kg),
        result,
      });
    }

    vesselsOut.push({
      mock: true,
      imo: spec.imo,
      name: spec.name,
      name_ko: spec.name_ko,
      ship_type: "Bulk carrier",
      size_class: spec.size_class,
      dwt: spec.dwt,
      built_year: spec.built_year,
      device_kind: spec.device_kind,
      device_kind_code: spec.device_kind_code,
      device_ko: spec.device_ko,
      device_saving_bps: spec.device_saving_bps,
      device_saving_basis_ko: spec.saving_basis_ko,
      device_capex_krw: spec.device_capex_krw,
      device_capex_note_ko: spec.device_capex_note_ko,
      retrofit_completed: spec.retrofit_completed,
      fuel_grade: spec.fuel_grade,
      fuel_grade_note_ko: spec.fuel_grade_note_ko,
      roles: ROLES,
      baseline: CONDITIONS.map((_, i) => ({
        ...curves[i],
        fit_a_micro: fits[i].fit_a_micro,
        fit_n_milli: fits[i].fit_n_milli,
        // Floored so the recorded fit quality never overstates the regression.
        fit_r2_bps: Math.floor(fits[i].r2 * 10000),
        baseline_days: fits[i].fit_days,
      })),
      max_beaufort: MAX_BEAUFORT,
      min_hours_x10: MIN_HOURS_X10,
      bau_bps: BAU_BPS,
      uncertainty_bps: uncertainty,
      charterer_share_bps: CHARTERER_SHARE_BPS,
      baseline_stats: CONDITIONS.map((condition, i) => {
        const rows = baselineRows[condition];
        return {
          loading_condition: condition,
          file: `baseline/${spec.imo}-${condition}.csv`,
          period_from: rows[0].date,
          period_to: rows[rows.length - 1].date,
          report_days: rows.length,
          fit_days: fits[i].fit_days,
          excluded_weather_days: fits[i].excluded_weather,
          excluded_short_hours_days: fits[i].excluded_short_hours,
          fit_a_kg_per_day: fits[i].fit_a_micro / 1e6,
          fit_n: fits[i].fit_n_milli / 1000,
          r2: round(fits[i].r2, 4),
          residual_rel_std: round(fits[i].residual_rel_std, 5),
          speed_min_kn: fits[i].speed_min_centikn / 100,
          speed_max_kn: fits[i].speed_max_centikn / 100,
          uncertainty_bps: uncertaintyBps(fits[i].residual_rel_std),
          fuel_t_per_day_at_13kn: round((fits[i].fit_a_micro / 1e6) * Math.pow(13, fits[i].fit_n_milli / 1000) / 1000, 2),
        };
      }),
      voyages: voyageKeys,
    });
  }

  const scrubber = buildScrubber(
    {
      vlsfo_price_krw_per_tonne: prices.fuel_price_krw_per_tonne.LFO,
      hsfo_price_krw_per_tonne: prices.fuel_price_krw_per_tonne.HFO,
    },
    prices.price_date,
  );

  writeJson("vessels.json", {
    mock: true,
    mock_notice_ko: "모의 데이터다. 선명과 IMO 번호는 실제 선박과 겹치지 않게 만든 값이며 IMO 번호는 체크 디지트가 맞지 않는다.",
    pool: {
      ...POOL,
      device_capex_total_krw: VESSELS.reduce((sum, v) => sum + v.device_capex_krw, 0),
    },
    loading_conditions: CONDITIONS,
    vessels: vesselsOut,
    // The scrubber pool is kept apart from `pool` and `vessels`: it is a
    // second pool with its own vessel, settled by the price-spread method.
    price_spread_pool: {
      ...SCRUBBER_POOL,
      device_capex_total_krw: SCRUBBER_VESSEL.device_capex_krw,
      vessels: [scrubber.vessel],
    },
  });
  writeJson("prices.json", prices);
  writeJson("expected.json", {
    mock: true,
    note_ko: "scripts/lib/savings.ts의 computeSavings가 각 항차에 대해 낸 결과다. 프로그램의 verify_voyage 결과와 같아야 한다.",
    price_date: prices.price_date,
    voyages: expectedOut,
    price_spread_note_ko:
      "scripts/lib/savings.ts의 computePriceSpreadSavings가 스크러버 선박의 각 항차에 대해 낸 결과다. 가격 인자는 prices.json의 fuel_price_krw_per_tonne.LFO(저유황유)와 HFO(고유황유)다.",
    price_spread_voyages: scrubber.expected,
  });

  console.log(
    `wrote ${vesselsOut.length} vessels and ${expectedOut.length} voyages, ` +
      `1 scrubber vessel and ${scrubber.expected.length} voyages to ${DATA_DIR}`,
  );
}

main();
