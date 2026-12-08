// Recomputes every figure the deck shows from ../data/*.json and data/*.json,
// and writes data/figures.json. Slides read figures.json only.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));

const prices = readJson(join(repo, "data/prices.json"));
const mrv = readJson(join(repo, "data/mrv-public.json"));
const vessels = readJson(join(repo, "data/vessels.json"));
const expected = readJson(join(repo, "data/expected.json"));
const A = readJson(join(here, "data/assumptions.json"));
const pool = readJson(join(here, "data/pool.json"));
const lit = readJson(join(here, "data/literature.json"));

const EOK = 1e8;
const EF = { HFO: 3.114, LFO: 3.151 };
const usdKrw = prices.usd_krw.rate;
const eurKrw = prices.eur_krw.rate;
const vlsfoUsd = prices.fuel.LFO.price_usd_per_tonne;
const euaEur = prices.eua.price_eur_per_tonne;
const fuelKrw = prices.fuel_price_krw_per_tonne.LFO;
const euaKrw = prices.eua_price_krw_per_tonne;

function irr(flows) {
  const npv = (r) => flows.reduce((s, c, t) => s + c / (1 + r) ** t, 0);
  let lo = -0.99;
  let hi = 1;
  if (npv(lo) < 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (npv(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ---- 1. Scale of the problem ----
const kr = mrv.korean_register_verified;
const scale = {
  all_ships: kr.all_verifiers_full.ships,
  ships: kr.ships,
  by_ship_type: kr.by_ship_type,
  fuel_t: kr.total_fuel_t,
  co2_t: kr.total_co2_t,
  ets_co2_t: kr.ets_co2_t,
  fuel_cost_krw: kr.total_fuel_t * vlsfoUsd * usdKrw,
  ets_cost_krw_100: kr.ets_co2_t * euaEur * eurKrw,
  ets_cost_krw_70: kr.ets_co2_t * euaEur * eurKrw * (lit.ets_phase_in_2025_pct.value / 100),
  kr_bulk: {
    ships: kr.by_ship_type["Bulk carrier"],
    fuel_median_t: 954.72, // mrv-public.md 3절, 연료 > 0인 54척
  },
  bulk_fuel_gt0_ships: mrv.bulk_carriers.ships_fuel_gt0,
  source: {
    version: mrv.source.version,
    generated: mrv.source.generated,
    retrieved: mrv.source.retrieved,
    reporting_period: mrv.source.reporting_period,
  },
};

// ---- 2. Valid-day ratio from the mock voyages ----
let validDays = 0;
let allDays = 0;
let validFuel = 0;
let allFuel = 0;
const voyages = expected.voyages.map((v) => {
  const r = v.result;
  const input = readJson(join(repo, `data/voyages/${v.key}.json`));
  const reports = input.program_input.noon_reports;
  reports.forEach((n, i) => {
    allFuel += n.fuel_10kg * 10;
    if (r.day_status[i] === "valid") validFuel += n.fuel_10kg * 10;
  });
  validDays += r.valid_days;
  allDays += r.valid_days + r.excluded_days;
  const vessel = vessels.vessels.find((s) => s.imo === v.imo);
  return {
    key: v.key,
    imo: v.imo,
    vessel_ko: vessel.name_ko,
    device_ko: vessel.device_ko,
    loading_condition: v.loading_condition,
    scenario: v.scenario,
    route: `${input.eu_mrv.port_of_departure.name} → ${input.eu_mrv.port_of_arrival.name}`,
    eu_coverage_bps: input.eu_coverage_bps,
    fuel_grade: input.program_input.fuel_grade,
    device_saving_bps: v.device_saving_bps,
    valid_days: r.valid_days,
    excluded_days: r.excluded_days,
    excluded_reasons: r.excluded_reasons,
    baseline_fuel_kg: r.baseline_fuel_kg,
    adjusted_baseline_kg: r.adjusted_baseline_kg,
    actual_fuel_kg: r.actual_fuel_kg,
    creditable_saving_kg: r.creditable_saving_kg,
    creditable_rate: r.creditable_saving_kg / r.baseline_fuel_kg,
    avoided_co2_kg: r.avoided_co2_kg,
    fuel_saving_krw: r.fuel_saving_krw,
    ets_saving_krw: r.ets_saving_krw,
    payable_krw: r.payable_krw,
    bau_bps: vessel.bau_bps,
    uncertainty_bps: vessel.uncertainty_bps,
    charterer_share_bps: vessel.charterer_share_bps,
  };
});
const mock = {
  voyages,
  valid_days: validDays,
  all_days: allDays,
  valid_day_ratio: validDays / allDays,
  valid_fuel_ratio: validFuel / allFuel,
  price_date: expected.price_date,
  fuel_price_krw_per_tonne: prices.fuel_price_krw_per_tonne,
  eua_price_krw_per_tonne: euaKrw,
};

// ---- 3. Baseline chart data for the example vessel (air lubrication: a normal and a fault voyage) ----
const exampleImo = 9900026;
const exVessel = vessels.vessels.find((s) => s.imo === exampleImo);
const curve = (c) =>
  c.fuel_kg_per_day.map((f, i) => ({ speed_kn: (c.min_speed_centikn + i * c.step_centikn) / 100, fuel_t_per_day: f / 1000 }));
const voyagePoints = (key) => {
  const input = readJson(join(repo, `data/voyages/${key}.json`));
  const status = expected.voyages.find((v) => v.key === key).result.day_status;
  return input.program_input.noon_reports.map((n, i) => ({
    speed_kn: n.speed_centikn / 100,
    fuel_t_per_day: (n.fuel_10kg * 10 * 240) / n.hours_x10 / 1000,
    status: status[i],
  }));
};
const baselineChart = {
  vessel_ko: exVessel.name_ko,
  device_ko: exVessel.device_ko,
  size_class: exVessel.size_class,
  max_beaufort: exVessel.max_beaufort,
  min_hours: exVessel.min_hours_x10 / 10,
  bau_bps: exVessel.bau_bps,
  uncertainty_bps: exVessel.uncertainty_bps,
  normal_key: `${exampleImo}-1`,
  fault_key: `${exampleImo}-3`,
  laden: { curve: curve(exVessel.baseline[0]), r2: exVessel.baseline[0].fit_r2_bps / 10000, fit_days: exVessel.baseline[0].baseline_days },
  ballast: { curve: curve(exVessel.baseline[1]), r2: exVessel.baseline[1].fit_r2_bps / 10000, fit_days: exVessel.baseline[1].baseline_days },
  normal_points: voyagePoints(`${exampleImo}-1`),
  fault_points: voyagePoints(`${exampleImo}-3`),
};

// ---- 4. Live demo pool ----
const liveIssue = vessels.vessels.reduce((s, v) => s + v.device_capex_krw, 0);
const livePool = {
  ...pool,
  name: vessels.pool.name,
  ships: vessels.vessels.length,
  issue_krw: liveIssue,
  target_units: liveIssue / pool.unit_price_krw,
  investor_cap_krw: Math.min(pool.investor_cap_arg_krw, (liveIssue * pool.investor_cap_pct_of_issue) / 100),
  investor_share_of_rest: pool.investor_bps / (pool.investor_bps + pool.owner_bps),
  reserve_target_ratio: pool.reserve_target_krw / liveIssue,
};
const feeRate = pool.fee_bps / 10000;
const reserveRate = pool.reserve_bps / 10000;
const investorShare = livePool.investor_share_of_rest;
const chartererShare = pool.charterer_share_bps / 10000;

// ---- 5. Issuance economics ----
const I = A.issuance;
const issueRow = (ships, capexUsd) => {
  const issue = ships * capexUsd * usdKrw;
  const fee = issue * I.fee_rate;
  const fixed = I.fixed_cost_pool_krw + I.fixed_cost_per_extra_ship_krw * (ships - 1);
  return { ships, capex_usd: capexUsd, issue_krw: issue, fee_krw: fee, fixed_krw: fixed, net_krw: fee - fixed };
};
const issuanceRows = I.pool_sizes.map((n) => issueRow(n, I.capex_usd_base));
const perShipFee = I.capex_usd_base * usdKrw * I.fee_rate;
const breakevenExact = (I.fixed_cost_pool_krw - I.fixed_cost_per_extra_ship_krw) / (perShipFee - I.fixed_cost_per_extra_ship_krw);
const breakevenShips = Math.ceil(breakevenExact);
const C = A.cashflow;
const rowOf = (n) => issuanceRows.find((r) => r.ships === n);
const issuance = {
  rows: issuanceRows,
  per_ship_fee_krw: perShipFee,
  breakeven_exact: breakevenExact,
  breakeven_ships: breakevenShips,
  breakeven_row: issueRow(breakevenShips, I.capex_usd_base),
  single: rowOf(1),
  pool: rowOf(C.pool_ships),
  largest: issuanceRows[issuanceRows.length - 1],
  pool_gain_krw: rowOf(C.pool_ships).net_krw - rowOf(1).net_krw,
  reference_issue_krw: I.reference_issue_krw,
  reference_fee_krw: I.reference_issue_krw * I.fee_rate,
};

// ---- 6. Investor cash flow ----
const uncVessel = vessels.vessels.find((v) => v.imo === C.uncertainty_vessel_imo);
const UNC = uncVessel.uncertainty_bps / 10000;
const BAU = C.bau;
const creditableRate = (s, unc = UNC) => (1 - BAU) * (1 - unc) - (1 - s);
const perShip = (s, validRatio, rate, ef, fuelT) => {
  const creditedFuel = fuelT * validRatio * rate;
  const fuelSaving = creditedFuel * fuelKrw;
  const etsSaving = creditedFuel * ef * C.eu_voyage_share * C.eu_coverage * euaKrw;
  return { fuel_saving_krw: fuelSaving, ets_saving_krw: etsSaving, payable_krw: (fuelSaving + etsSaving) * chartererShare };
};
const annuity = (principal, r, n) => (principal * r) / (1 - (1 + r) ** -n);

// Yearly investor flows over the maturity. mode: "ratio" (what the program does),
// "sequential" (investors take the whole net amount until principal is back),
// "hybrid" (a floor that returns principal plus interest, and the verified amount above it).
function investorFlows(issue, poolPayable, mode) {
  const years = C.maturity_years;
  const reserveTarget = issue * livePool.reserve_target_ratio;
  const floor = mode === "hybrid" ? annuity(issue, C.options.floor_rate, years) : 0;
  const base = mode === "hybrid" ? Math.max(0, poolPayable - floor) : poolPayable;
  const flows = [-issue];
  let reserve = 0;
  let recovered = 0;
  for (let y = 1; y <= years; y++) {
    const net = base * (1 - feeRate);
    const toReserve = Math.min(net * reserveRate, reserveTarget - reserve);
    reserve += toReserve;
    const rest = net - toReserve;
    let inv;
    if (mode === "sequential") {
      const first = Math.min(rest, Math.max(0, issue - recovered));
      inv = first + (rest - first) * investorShare;
    } else inv = rest * investorShare;
    inv += floor;
    recovered += inv;
    flows.push(inv);
  }
  flows[years] += reserve;
  return { irr: irr(flows), first_year_krw: flows[1], floor_annual_krw: floor };
}

function scenario(s, capexUsd, profile, unc = UNC) {
  const ships = C.pool_ships;
  const issue = ships * capexUsd * usdKrw;
  const rate = creditableRate(s, unc);
  const fuelT = profile.fuel_t_per_day * profile.sea_days_per_year;
  const ship = perShip(s, mock.valid_day_ratio, rate, EF[C.fuel_grade], fuelT);
  const poolPayable = ship.payable_krw * ships;
  const steady = poolPayable * (1 - feeRate) * investorShare;
  const ratio = investorFlows(issue, poolPayable, "ratio");
  const seq = investorFlows(issue, poolPayable, "sequential");
  const hyb = investorFlows(issue, poolPayable, "hybrid");
  const meets = (x) => x !== null && x >= C.required_irr;
  return {
    profile: profile.key,
    annual_fuel_t: fuelT,
    actual_rate: s,
    capex_usd: capexUsd,
    issue_krw: issue,
    creditable_rate: rate,
    per_ship_payable_krw: ship.payable_krw,
    pool_payable_krw: poolPayable,
    linked: { investor_annual_krw: steady, payback_years: issue / steady, irr: ratio.irr, meets_required_irr: meets(ratio.irr) },
    sequential: { irr: seq.irr, meets_required_irr: meets(seq.irr) },
    hybrid: {
      floor_annual_krw: hyb.floor_annual_krw,
      addon_annual_krw: Math.max(0, poolPayable - hyb.floor_annual_krw),
      irr: hyb.irr,
      meets_required_irr: meets(hyb.irr),
    },
  };
}
const O = C.options;
const profHigh = C.profiles.find((p) => p.key === "high");
const profLow = C.profiles.find((p) => p.key === "low");
const optionSet = (profile) => {
  const base = scenario(O.base_rate, C.capex_usd, profile);
  const onoff = scenario(O.base_rate, C.capex_usd, profile, O.onoff_uncertainty);
  return {
    ratio: base.linked,
    sequential: base.sequential,
    onoff: { creditable_rate: onoff.creditable_rate, ...onoff.linked },
    hybrid: base.hybrid,
  };
};
const recog = creditableRate(O.base_rate) / O.base_rate;
const d1 = 100 * recog;
const d2 = d1 * mock.valid_day_ratio;
const d3 = d2 * chartererShare;
const d4 = d3 * (1 - feeRate);
const d5 = d4 * investorShare;
const lowFuel = profLow.fuel_t_per_day * profLow.sea_days_per_year;
const cashflow = {
  premises: {
    ...C,
    bau: BAU,
    uncertainty: UNC,
    uncertainty_vessel_ko: uncVessel.name_ko,
    low_eu_fuel_t: lowFuel * C.eu_voyage_share,
    low_eu_fuel_vs_kr_bulk_median: (lowFuel * C.eu_voyage_share) / scale.kr_bulk.fuel_median_t,
    ef: EF[C.fuel_grade],
    fuel_price_krw: fuelKrw,
    eua_price_krw: euaKrw,
    valid_day_ratio: mock.valid_day_ratio,
    charterer_share: chartererShare,
    fee_rate: feeRate,
    reserve_rate: reserveRate,
    investor_share: investorShare,
    owner_share: 1 - investorShare,
    reserve_target_ratio: livePool.reserve_target_ratio,
  },
  rows: C.profiles.flatMap((p) => C.actual_saving_rates.map((s) => scenario(s, C.capex_usd, p))),
  capex_sensitivity: C.actual_saving_rates.map((s) => scenario(s, C.sensitivity_capex_usd, profHigh)),
  decomposition: {
    actual_rate: O.base_rate,
    recognition_factor: recog,
    valid_day_ratio: mock.valid_day_ratio,
    charterer_share: chartererShare,
    after_fee: 1 - feeRate,
    investor_share: investorShare,
    steps: { gross: 100, recognised: d1, valid_days: d2, payable: d3, after_fee: d4, investor: d5 },
    owner: d4 - d5,
    fee: d3 - d4,
    charterer_keeps: 100 - d3,
    not_recognised: 100 - d2,
    outside_share: d2 - d3,
  },
  options: { base_rate: O.base_rate, onoff_uncertainty: O.onoff_uncertainty, floor_rate: O.floor_rate, high: optionSet(profHigh), low: optionSet(profLow) },
};

// ---- 7. Business, consistent with the cash flow above ----
const B = A.business;
const baseRow = cashflow.rows.find((r) => r.profile === B.base_profile && r.actual_rate === B.base_saving_rate);
const lowRow = cashflow.rows.find((r) => r.profile === "low" && r.actual_rate === B.base_saving_rate);
const population = { kr_verified_ships: scale.ships, bulk_fuel_gt0_ships: scale.bulk_fuel_gt0_ships };
const business = {
  registration_fee_krw: B.registration_fee_krw,
  registration_fee_share_of_gain: B.registration_fee_krw / issuance.pool_gain_krw,
  base_saving_rate: B.base_saving_rate,
  base_profile_label: C.profiles.find((p) => p.key === B.base_profile).label,
  per_ship_payable_krw: baseRow.per_ship_payable_krw,
  per_ship_fee_krw: baseRow.per_ship_payable_krw * feeRate,
  per_ship_payable_low_krw: cashflow.rows.find((r) => r.profile === "low" && r.actual_rate === B.base_saving_rate).per_ship_payable_krw,
  low_profile_label: C.profiles.find((p) => p.key === "low").label,
  stages: B.stages.map((st) => {
    const ships = st.ships ?? Math.round(population[st.population_key] * st.penetration);
    const settled = ships * baseRow.per_ship_payable_krw;
    const settledLow = ships * lowRow.per_ship_payable_krw;
    return { key: st.key, ships, penetration: st.penetration ?? null, population: st.population_key ? population[st.population_key] : null, settled_krw: settled, fee_krw: settled * feeRate, settled_low_krw: settledLow, fee_low_krw: settledLow * feeRate };
  }),
};

// ---- 7b. How the same flow attaches to a scrubber lease: price-spread method ----
const SC = A.scrubber_example;
const hsfoUsd = prices.fuel.HFO.price_usd_per_tonne;
const scrubberFuel = SC.fuel_t_per_day * SC.sea_days_per_year;
const scrubber = {
  vlsfo_usd: vlsfoUsd,
  hsfo_usd: hsfoUsd,
  spread_usd: vlsfoUsd - hsfoUsd,
  spread_krw: prices.fuel_price_krw_per_tonne.LFO - prices.fuel_price_krw_per_tonne.HFO,
  price_basis: prices.fuel.HFO.basis_ko,
  fuel_t_per_day: SC.fuel_t_per_day,
  sea_days_per_year: SC.sea_days_per_year,
  annual_fuel_t: scrubberFuel,
  annual_spread_saving_krw: scrubberFuel * (prices.fuel_price_krw_per_tonne.LFO - prices.fuel_price_krw_per_tonne.HFO),
};

// ---- 8. Reproduction of the planning-document tables as written (for the diff report) ----
const SP = A.spec;
const specFuel = SP.fuel_t_per_day * SP.sea_days_per_year;
const specShip = (s) => perShip(s, 1, s - BAU - SP.uncertainty, EF.HFO, specFuel);
const specPool = SP.per_ship_issue_eok * EOK * C.pool_ships;
const R = A.example_route;
const exDays = R.distance_nm / (R.speed_kn * 24);
const exSaved = Math.round(R.fuel_t_per_day * exDays * R.saving_rate * 10) / 10;
const specReproduction = {
  note_ko: "기획 문서의 식과 전제를 그대로 넣은 값. 장표에는 쓰지 않는다.",
  table1: { fuel_cost_eok: scale.fuel_cost_krw / EOK, ets_cost_eok: scale.ets_cost_krw_100 / EOK },
  table5: [...SP.pool_sizes.map((n) => issueRow(n, I.capex_usd_base)), issueRow(C.pool_ships, I.capex_usd_high)].map((r) => ({
    ships: r.ships,
    capex_usd: r.capex_usd,
    issue_eok: r.issue_krw / EOK,
    fee_eok: r.fee_krw / EOK,
    fixed_eok: r.fixed_krw / EOK,
    net_eok: r.net_krw / EOK,
  })),
  table5_breakeven: breakevenExact,
  table6: C.actual_saving_rates.map((s) => {
    const p = specShip(s).payable_krw;
    const inv = p * C.pool_ships * (1 - feeRate) * investorShare;
    return { actual_rate: s, creditable_rate: s - BAU - SP.uncertainty, per_ship_payable_eok: p / EOK, pool_investor_eok: inv / EOK, payback_years: specPool / inv };
  }),
  table8: [3, 37, 375].map((n) => {
    const p = specShip(B.base_saving_rate).payable_krw;
    return { ships: n, settled_eok: (n * p) / EOK, fee_eok: (n * p * feeRate) / EOK };
  }),
  example_route: { days: exDays, saved_fuel_t: exSaved, ets_saving_krw: exSaved * R.ef * R.eu_coverage * euaEur * eurKrw, fuel_saving_krw: exSaved * vlsfoUsd * usdKrw },
};

// ---- 9. Evidence counts and local measurements, read from the repository documents ----
const readText = (p) => (existsSync(p) ? readFileSync(p, "utf8") : "");
const section = (text, heading) => {
  const m = text.match(heading);
  if (!m) return "";
  const rest = text.slice(m.index + m[0].length);
  const j = rest.search(/\n## /);
  return j < 0 ? rest : rest.slice(0, j);
};
const countEntries = (t) => (t.match(/^(\| *\d+ *\||\d+\. )/gm) ?? []).length;
const esd = readText(join(repo, "research/domain-esd.md"));
const mrvDoc = readText(join(repo, "research/mrv-public.md"));
const txDoc = readText(join(repo, "docs/TX-LINKS.md"));
const progDoc = readText(join(repo, "docs/PROGRAM.md"));
const num = (m) => (m ? Number(m[1].replace(/,/g, "")) : null);
const txVerify = txDoc.match(/`verify_voyage`\(절감량 산정\) \| ([\d,]+) \| ([\d,]+)/);
const txSettle = txDoc.match(/`settle_voyage`\(분배\) \| ([\d,]+) \| ([\d,]+)/);
const txTarget = txDoc.match(/대상은 IMO (\d+)의 (\d+)항차/);
const txKey = txTarget ? `${txTarget[1]}-${txTarget[2]}` : null;
const localRun =
  txVerify && txSettle && txKey
    ? {
        source: "docs/TX-LINKS.md",
        cluster: /\| 클러스터 \| Solana devnet/.test(txDoc) ? "devnet" : /로컬 검증자/.test(txDoc) ? "localnet" : "unknown",
        run_date: (txDoc.match(/실행 시각\(UTC\) \| (\d{4}-\d{2}-\d{2})/) ?? [])[1] ?? null,
        session_create_seconds: Number((txDoc.match(/세션 생성 시간 \| ([\d.]+)초/) ?? [])[1] ?? NaN),
        session_create_tx: num(txDoc.match(/세션 생성 시간 \| [\d.]+초\(트랜잭션 (\d+)건\)/)),
        session_cost_sol: Number((txDoc.match(/세션 하나의 비용 \| ([\d.]+) SOL/) ?? [])[1] ?? NaN),
        full_session_cost_sol: Number((txDoc.match(/세션 완주 비용 \| ([\d.]+) SOL/) ?? [])[1] ?? NaN),
        voyage_key: txKey,
        noon_reports: readJson(join(repo, `data/voyages/${txKey}.json`)).program_input.noon_reports.length,
        verify_cu: Number(txVerify[2].replace(/,/g, "")),
        settle_cu: Number(txSettle[2].replace(/,/g, "")),
        verify_settle_fee_lamports: Number(txVerify[1].replace(/,/g, "")) + Number(txSettle[1].replace(/,/g, "")),
        tx_total: num(txDoc.match(/트랜잭션 \| (\d+)건\(성공/)),
      }
    : null;
const evidence = {
  sources_domain_esd: countEntries(section(esd, /^## \d+\. 출처.*$/m)),
  sources_mrv_public: countEntries(section(mrvDoc, /^## \d+\. 출처.*$/m)),
  verify_cu_max_reports: num(progDoc.match(/noon report 40개 항차의 `verify_voyage`는 ([\d,]+) CU/)),
  local_run: localRun,
};

const figures = {
  generated_by: "deck/calc.mjs",
  prices: {
    usd_krw: usdKrw,
    usd_krw_as_of: prices.usd_krw.as_of,
    eur_krw: eurKrw,
    eur_krw_as_of: prices.eur_krw.as_of,
    vlsfo_usd: vlsfoUsd,
    vlsfo_basis: prices.fuel.LFO.basis_ko,
    eua_eur: euaEur,
    eua_as_of: prices.eua.as_of,
    fuel_krw_per_t: fuelKrw,
    eua_krw_per_t: euaKrw,
  },
  lit: Object.fromEntries(Object.entries(lit).filter(([k]) => k !== "note_ko").map(([k, v]) => [k, v.value])),
  scale,
  mock,
  baseline_chart: baselineChart,
  live_pool: livePool,
  issuance,
  cashflow,
  business,
  scrubber,
  evidence,
  spec_reproduction: specReproduction,
};

writeFileSync(join(here, "data/figures.json"), JSON.stringify(figures, null, 2) + "\n");

if (process.argv.includes("--print")) {
  const e = (x) => (x / EOK).toFixed(2);
  const y = (x) => (x === null ? "-" : (x * 100).toFixed(1) + "%");
  console.log("표 1 #3  연료비", e(scale.fuel_cost_krw), "억 / 배출권", e(scale.ets_cost_krw_100), "억");
  console.log("표 5(기획)", specReproduction.table5.map((r) => `${r.ships}척 ${r.issue_eok.toFixed(1)} / ${r.fee_eok.toFixed(2)} / ${r.fixed_eok.toFixed(1)} / ${r.net_eok.toFixed(2)}`).join(" | "));
  console.log("표 6(기획)", specReproduction.table6.map((r) => `${r.actual_rate * 100}%: ${r.per_ship_payable_eok.toFixed(2)} / ${r.pool_investor_eok.toFixed(1)} / ${r.payback_years.toFixed(1)}년`).join(" | "));
  console.log("표 8(기획)", specReproduction.table8.map((r) => `${r.ships}척 ${r.settled_eok.toFixed(1)} / ${r.fee_eok.toFixed(2)}`).join(" | "));
  console.log("발행", issuanceRows.map((r) => `${r.ships}척 ${e(r.issue_krw)} ${e(r.net_krw)}`).join(" | "), "손익분기", breakevenExact.toFixed(2), breakevenShips);
  console.log("유효일", validDays, "/", allDays, (mock.valid_day_ratio * 100).toFixed(2) + "%", "보수 계수", UNC);
  for (const r of [...cashflow.rows, ...cashflow.capex_sensitivity])
    console.log(`${r.profile} ${r.capex_usd / 1e4}만$ ${r.actual_rate * 100}%: 인정 ${(r.creditable_rate * 100).toFixed(3)}% 척당 ${e(r.per_ship_payable_krw)} 풀 ${e(r.issue_krw)} | 분배 ${e(r.linked.investor_annual_krw)} ${r.linked.payback_years.toFixed(1)}년 IRR ${y(r.linked.irr)} ${r.linked.meets_required_irr ? "충족" : "미달"} | 순차 ${y(r.sequential.irr)} 결합 ${y(r.hybrid.irr)} (최저 ${e(r.hybrid.floor_annual_krw)})`);
  console.log("분해", JSON.stringify(cashflow.decomposition.steps), cashflow.decomposition.charterer_keeps.toFixed(1));
  for (const k of ["high", "low"]) {
    const o = cashflow.options[k];
    console.log(`선택지 ${k}: 비율 ${y(o.ratio.irr)} | 순차 ${y(o.sequential.irr)} | on/off ${(o.onoff.creditable_rate * 100).toFixed(3)}% ${y(o.onoff.irr)} | 결합 ${y(o.hybrid.irr)}`);
  }
  console.log("사업", business.stages.map((s) => `${s.ships}척 ${e(s.settled_krw)} / ${e(s.fee_krw)}`).join(" | "), "척당", e(business.per_ship_payable_krw), e(business.per_ship_payable_low_krw));
  console.log("근거", JSON.stringify(evidence));
}
