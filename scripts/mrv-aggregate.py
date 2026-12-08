"""Aggregate the EMSA THETIS-MRV public emission report (reporting period 2025, v106)
into data/mrv-public.json.

Usage:
    uv run --with openpyxl python scripts/mrv-aggregate.py <path-to-xlsx> [--out <json>] [--figures <json>]

The input workbook is not kept in the repository. Download it from
https://mrv.emsa.europa.eu/api/public-emission-report/reporting-period-document/binary/2025/106
and pass its location as the first argument. The script refuses any file whose
SHA-256 differs from the pinned one, because EMSA regenerates the workbook and
the figures change between versions.

The pool inclusion threshold in "daily_fuel_at_sea" is solved from the cash-flow
premises that deck/calc.mjs writes to deck/data/figures.json (--figures), with the
same formulas as deck/calc.mjs. The premises used are copied into the output.
"""

import argparse
import collections
import hashlib
import json
import statistics
import sys
import warnings
from pathlib import Path

import openpyxl

REPORTING_PERIOD = 2025
VERSION = 106
DOWNLOAD_URL = (
    "https://mrv.emsa.europa.eu/api/public-emission-report/"
    f"reporting-period-document/binary/{REPORTING_PERIOD}/{VERSION}"
)
SHA256 = "fb566e2f19643b8501fb8aee7b65e820433e881c661011addd4e2d6dc199da06"
FILE_NAME_SERVED = "2025-v106-06122026-EU MRV Publication of information.xlsx"
FILE_NAME_LOCAL = "research/sources/2025-v106-06122026-EU-MRV-Publication-of-information.xlsx"
GENERATED = "2026-12-06"
RETRIEVED = "2026-12-08"

FULL_SHEET = "2025 Full ERs"
PARTIAL_SHEET = "2025 Partial ERs"
HEADER_ROWS = 3  # group row, sub-group row, column-name row

# Zero-based column indexes, with the row-3 column name they must carry.
COLUMNS = {
    "imo": (0, "IMO Number"),
    "name": (1, "Name"),
    "ship_type": (2, "Ship type"),
    "period": (3, "Reporting Period"),
    "tech_eff": (4, "Technical efficiency"),
    "port": (5, "Port of Registry"),
    "company_imo": (8, "IMO Number"),
    "company": (9, "Name"),
    "verifier": (12, "Verifier Name"),
    "fuel": (23, "Total fuel consumption [m tonnes]"),
    "co2": (28, "Total CO₂ emissions [m tonnes]"),
    "co2_berth": (32, "CO₂ emissions which occurred within ports under a MS jurisdiction at berth [m tonnes]"),
    "co2_ports": (33, "CO₂ emissions which occurred within ports under a MS jurisdiction [m tonnes]"),
    "ets_co2": (37, "CO2 emissions to be reported under Directive 2003/87/EC [m tonnes]"),
    "co2eq": (58, "Total CO₂eq emissions [m tonnes]"),
    "ets_co2eq": (67, "CO₂eq emissions to be reported under Directive 2003/87/EC [m tonnes]"),
    "time_at_sea": (70, "Time spent at sea [hours]"),
    "fuel_per_nm": (72, "Fuel consumption per distance [kg / n mile]"),
    "co2_per_nm": (85, "CO₂ emissions per distance [kg CO₂ / n mile]"),
}
C = {key: index for key, (index, _) in COLUMNS.items()}

# Price assumptions for the allowance cost estimate (EUR per tCO2, KRW per EUR)
# and the share of 2025 emissions subject to surrender (ETS Directive Art. 3gb).
EUA_EUR_PER_T = 84.01
KRW_PER_EUR = 1425.78
PHASE_IN_2025 = 0.7

VERIFIER = "Korean Register"
BULK = "Bulk carrier"
SPEED_MIN_KN = 6
SPEED_MAX_KN = 18
SAMPLE_SIZE = 5

# Daily consumption at sea: reports with less than one day at sea are left out,
# because a few hours in the denominator make the rate meaningless.
MIN_TIME_AT_SEA_H = 24
DAILY_THRESHOLDS_T = (20, 30, 40)
# Sea days per year used to turn the minimum annual fuel into a daily rate
# (the two vessel profiles of the deck).
SEA_DAYS_PER_YEAR = (300, 250)
INCLUSION_SAVING_RATE = 0.08
PREMISE_KEYS = (
    "pool_ships", "capex_usd", "maturity_years", "required_irr", "bau", "uncertainty",
    "valid_day_ratio", "ef", "eu_voyage_share", "eu_coverage", "fuel_price_krw",
    "eua_price_krw", "charterer_share", "fee_rate", "reserve_rate", "investor_share",
    "reserve_target_ratio",
)


def num(value):
    """Return the cell value if numeric; the sheet uses 'N/A' and 'Division by zero!' otherwise."""
    return value if isinstance(value, (int, float)) else None


def derive(row):
    """Total distance is not published: back it out of fuel and fuel per distance."""
    per_nm = num(row[C["fuel_per_nm"]])
    hours = num(row[C["time_at_sea"]])
    distance = row[C["fuel"]] * 1000 / per_nm if per_nm else None
    speed = distance / hours if distance and hours else None
    return distance, speed


def quartiles(values):
    values = sorted(values)
    q1, median, q3 = statistics.quantiles(values, n=4, method="inclusive")
    return {"n": len(values), "q1": round(q1, 2), "median": round(median, 2), "q3": round(q3, 2)}


def total(rows, key):
    return sum(row[C[key]] for row in rows)


def load(path):
    warnings.simplefilter("ignore")  # the workbook ships without a default style
    workbook = openpyxl.load_workbook(path, read_only=True)
    sheets = {}
    for title in (FULL_SHEET, PARTIAL_SHEET):
        rows = [list(row) for row in workbook[title].iter_rows(values_only=True)]
        names = rows[HEADER_ROWS - 1]
        for index, expected in COLUMNS.values():
            if names[index] != expected:
                sys.exit(f"{title}: column {index + 1} is {names[index]!r}, expected {expected!r}")
        sheets[title] = rows[HEADER_ROWS:]
    return sheets[FULL_SHEET], sheets[PARTIAL_SHEET]


def korean_register(full, partial):
    rows = [row for row in full if row[C["verifier"]] == VERIFIER]
    ets = total(rows, "ets_co2")
    summary = {
        "sheet": FULL_SHEET,
        "filter": f"Verifier Name == '{VERIFIER}'",
        "ships": len(rows),
        "ships_zero_fuel": sum(1 for row in rows if not row[C["fuel"]]),
        "by_ship_type": dict(collections.Counter(row[C["ship_type"]] for row in rows).most_common()),
        "total_fuel_t": round(total(rows, "fuel"), 2),
        "total_co2_t": round(total(rows, "co2"), 2),
        "total_co2eq_t": round(total(rows, "co2eq"), 2),
        "ets_co2_t": round(ets, 2),
        "ets_co2eq_t": round(total(rows, "ets_co2eq"), 2),
        "ets_cost_estimate": {
            "tag": "계산",
            "eua_eur_per_t": EUA_EUR_PER_T,
            "krw_per_eur": KRW_PER_EUR,
            "formula": "ets_co2_t * eua_eur_per_t * krw_per_eur",
            "eur_100pct": round(ets * EUA_EUR_PER_T),
            "krw_100pct": round(ets * EUA_EUR_PER_T * KRW_PER_EUR),
            "phase_in_2025": PHASE_IN_2025,
            "eur_phase_in": round(ets * EUA_EUR_PER_T * PHASE_IN_2025),
            "krw_phase_in": round(ets * EUA_EUR_PER_T * KRW_PER_EUR * PHASE_IN_2025),
        },
        "partial_sheet_ships": sum(1 for row in partial if row[C["verifier"]] == VERIFIER),
        "share_of_all_full_reports": round(len(rows) / len(full), 4),
        "all_verifiers_full": {
            "ships": len(full),
            "total_fuel_t": round(total(full, "fuel"), 2),
            "total_co2_t": round(total(full, "co2"), 2),
            "ets_co2_t": round(total(full, "ets_co2"), 2),
        },
    }
    return rows, summary


def bulk_carriers(full, partial, kr_rows):
    bulk = [row for row in full if row[C["ship_type"]] == BULK]
    # Reports with zero fuel (no EU-related voyage in the year) are left out of the distributions.
    active = [row for row in bulk if row[C["fuel"]] > 0]
    derived = [(row,) + derive(row) for row in active]
    with_speed = [item for item in derived if item[2]]
    kr_bulk = [row for row in kr_rows if row[C["ship_type"]] == BULK]
    kr_active = [row for row in kr_bulk if row[C["fuel"]] > 0]
    summary = {
        "sheet": FULL_SHEET,
        "filter": f"Ship type == '{BULK}'",
        "ships": len(bulk),
        "ships_fuel_gt0": len(active),
        "ships_with_distance_and_speed": len(with_speed),
        "fuel_t": quartiles([row[C["fuel"]] for row in active]),
        "co2_t": quartiles([row[C["co2"]] for row in active]),
        "ets_co2_t": quartiles([row[C["ets_co2"]] for row in active]),
        "distance_nm_derived": quartiles([item[1] for item in with_speed]),
        "time_at_sea_h": quartiles([row[C["time_at_sea"]] for row in active if num(row[C["time_at_sea"]])]),
        "fuel_per_distance_kg_per_nm": quartiles(
            [row[C["fuel_per_nm"]] for row in active if num(row[C["fuel_per_nm"]])]
        ),
        "avg_speed_kn_derived": quartiles([item[2] for item in with_speed]),
        "speed_outliers": {
            "lt6": sum(1 for item in with_speed if item[2] < SPEED_MIN_KN),
            "gt18": sum(1 for item in with_speed if item[2] > SPEED_MAX_KN),
        },
        "avg_speed_kn_derived_6_to_18": quartiles(
            [item[2] for item in with_speed if SPEED_MIN_KN <= item[2] <= SPEED_MAX_KN]
        ),
        "partial_sheet_ships": sum(1 for row in partial if row[C["ship_type"]] == BULK),
        "korean_register_bulk": {
            "ships": len(kr_bulk),
            "total_fuel_t": round(total(kr_bulk, "fuel"), 2),
            "total_co2_t": round(total(kr_bulk, "co2"), 2),
            "ets_co2_t": round(total(kr_bulk, "ets_co2"), 2),
            "fuel_t": quartiles([row[C["fuel"]] for row in kr_active]),
            "co2_t": quartiles([row[C["co2"]] for row in kr_active]),
        },
        "median_including_zero_reports": {
            "n": len(bulk),
            "fuel_t": round(statistics.median(row[C["fuel"]] for row in bulk), 2),
            "co2_t": round(statistics.median(row[C["co2"]] for row in bulk), 2),
        },
    }
    return kr_bulk, summary


def ship_record(row):
    distance, speed = derive(row)
    return {
        "name": row[C["name"]],
        "imo": row[C["imo"]],
        "ship_type": row[C["ship_type"]],
        "reporting_period": int(row[C["period"]]),
        "verifier": row[C["verifier"]],
        "company": row[C["company"]],
        "company_imo": row[C["company_imo"]],
        "port_of_registry": row[C["port"]],
        "technical_efficiency": row[C["tech_eff"]],
        "fuel_t": round(row[C["fuel"]], 2),
        "co2_t": round(row[C["co2"]], 2),
        "ets_co2_t": round(row[C["ets_co2"]], 2),
        "co2_at_berth_t": round(row[C["co2_berth"]], 2),
        "time_at_sea_h": row[C["time_at_sea"]],
        "fuel_per_distance_kg_per_nm": num(row[C["fuel_per_nm"]]),
        "co2_per_distance_kg_per_nm": num(row[C["co2_per_nm"]]),
        "distance_nm_derived": round(distance) if distance else None,
        "avg_speed_kn_derived": round(speed, 2) if speed else None,
        "ets_cost_krw_100pct": round(row[C["ets_co2"]] * EUA_EUR_PER_T * KRW_PER_EUR),
    }


def sample_ships(kr_bulk):
    eligible, excluded = [], []
    for row in sorted(kr_bulk, key=lambda row: -row[C["fuel"]]):
        _, speed = derive(row)
        ident = {"name": row[C["name"]], "imo": row[C["imo"]]}
        if not row[C["fuel"]] or not speed:
            excluded.append({**ident, "reason": "연료·거리·시간 값이 0이거나 비어 있음"})
        elif speed < SPEED_MIN_KN or speed > SPEED_MAX_KN:
            excluded.append({
                **ident,
                "reason": f"평균 속력 {speed:.2f}노트(6~18노트 밖)",
                "fuel_t": row[C["fuel"]],
                "time_at_sea_h": row[C["time_at_sea"]],
            })
        elif row[C["ets_co2"]] <= 0:
            excluded.append({**ident, "reason": "EU ETS 대상 CO2 열이 0"})
        else:
            eligible.append(row)
    return {
        "rule": "Korean Register 검증 Bulk carrier 중 연료>0, 유도 평균 속력 6~18노트, ETS 대상 CO2>0 인 선박을 연료 소모량 내림차순으로 5척",
        "ships": [ship_record(row) for row in eligible[:SAMPLE_SIZE]],
        "eligible": len(eligible),
        "excluded": excluded,
    }


def irr(flows):
    """Same bisection as irr() in deck/calc.mjs."""
    def npv(rate):
        return sum(cash / (1 + rate) ** year for year, cash in enumerate(flows))

    low, high = -0.99, 1.0
    if npv(low) < 0:
        return None
    for _ in range(200):
        mid = (low + high) / 2
        if npv(mid) > 0:
            low = mid
        else:
            high = mid
    return (low + high) / 2


def pool_irr(annual_fuel_t, p):
    """Investor IRR of a pool of identical ships under ratio distribution,
    following creditableRate(), perShip() and investorFlows(..., "ratio") in deck/calc.mjs."""
    rate = (1 - p["bau"]) * (1 - p["uncertainty"]) - (1 - INCLUSION_SAVING_RATE)
    credited_fuel = annual_fuel_t * p["valid_day_ratio"] * rate
    fuel_saving = credited_fuel * p["fuel_price_krw"]
    ets_saving = credited_fuel * p["ef"] * p["eu_voyage_share"] * p["eu_coverage"] * p["eua_price_krw"]
    pool_payable = (fuel_saving + ets_saving) * p["charterer_share"] * p["pool_ships"]
    issue = p["pool_ships"] * p["capex_usd"] * p["usd_krw"]
    reserve_target = issue * p["reserve_target_ratio"]
    reserve = 0
    flows = [-issue]
    for _ in range(p["maturity_years"]):
        net = pool_payable * (1 - p["fee_rate"])
        to_reserve = min(net * p["reserve_rate"], reserve_target - reserve)
        reserve += to_reserve
        flows.append((net - to_reserve) * p["investor_share"])
    flows[-1] += reserve
    return irr(flows)


def min_annual_fuel(p):
    """Smallest annual fuel (t) at which the pool IRR reaches the required IRR."""
    low, high = 0.0, 100000.0
    for _ in range(100):
        mid = (low + high) / 2
        value = pool_irr(mid, p)
        if value is not None and value >= p["required_irr"]:
            high = mid
        else:
            low = mid
    return high


def daily_rates(row):
    """Return (reported EU fuel, t/day on total fuel, t/day on the at-sea estimate) or a reason to skip.

    Fuel is published as one total, so the at-sea part is estimated with the CO2 split:
    fuel * (total CO2 - CO2 within ports) / total CO2.
    """
    fuel = row[C["fuel"]]
    hours = num(row[C["time_at_sea"]])
    co2 = row[C["co2"]]
    if not fuel or not hours or not co2:
        return "zero_or_missing"
    if hours < MIN_TIME_AT_SEA_H:
        return "time_at_sea_lt_24h"
    days = hours / 24
    return fuel, fuel / days, fuel * (co2 - row[C["co2_ports"]]) / co2 / days


def at_or_above(items, index, threshold):
    hits = [item for item in items if item[index] >= threshold]
    return {"t_per_day": round(threshold, 2), "ships": len(hits), "eu_fuel_t": round(sum(item[0] for item in hits), 2)}


def daily_distribution(rows, min_annual, candidate_thresholds):
    rated = [(row, daily_rates(row)) for row in rows]
    items = [(row[C["ship_type"]],) + rates for row, rates in rated if not isinstance(rates, str)]
    # items: (ship type, reported EU fuel, t/day total, t/day at sea); shift indexes by one below.
    values = [item[1:] for item in items]
    by_type = {}
    for ship_type, count in collections.Counter(item[0] for item in items).most_common():
        subset = [item[1:] for item in items if item[0] == ship_type]
        by_type[ship_type] = {
            "ships": count,
            "median_t_per_day": round(statistics.median(item[2] for item in subset), 2),
            **{f"ge_{t}": sum(1 for item in subset if item[2] >= t) for t in DAILY_THRESHOLDS_T},
            **{
                f"candidates_at_{days}_sea_days": sum(1 for item in subset if item[2] >= threshold)
                for days, threshold in candidate_thresholds.items()
            },
        }
    return {
        "ships": len(rows),
        "excluded": dict(collections.Counter(rates for _, rates in rated if isinstance(rates, str))),
        "included": len(values),
        "included_eu_fuel_t": round(sum(item[0] for item in values), 2),
        "port_share_of_co2_median": round(statistics.median(1 - item[2] / item[1] for item in values), 4),
        "at_sea_estimate": {
            "t_per_day": quartiles([item[2] for item in values]),
            "at_or_above": [at_or_above(values, 2, t) for t in DAILY_THRESHOLDS_T],
            "candidates": {
                f"at_{days}_sea_days": at_or_above(values, 2, threshold)
                for days, threshold in candidate_thresholds.items()
            },
        },
        "total_fuel_basis": {
            "t_per_day": quartiles([item[1] for item in values]),
            "at_or_above": [at_or_above(values, 1, t) for t in DAILY_THRESHOLDS_T],
            "candidates": {
                f"at_{days}_sea_days": at_or_above(values, 1, threshold)
                for days, threshold in candidate_thresholds.items()
            },
        },
        "ships_reported_eu_fuel_ge_min_annual": sum(1 for row in rows if row[C["fuel"]] >= min_annual),
        "by_ship_type_at_sea_estimate": by_type,
    }


def daily_fuel_at_sea(full, kr_rows, figures_path):
    figures = json.loads(figures_path.read_text(encoding="utf-8"))
    premises = {key: figures["cashflow"]["premises"][key] for key in PREMISE_KEYS}
    premises["usd_krw"] = figures["prices"]["usd_krw"]
    min_annual = min_annual_fuel(premises)
    candidate_thresholds = {days: min_annual / days for days in SEA_DAYS_PER_YEAR}
    return {
        "sheet": FULL_SHEET,
        "columns": {key: COLUMNS[key][1] for key in ("fuel", "time_at_sea", "co2", "co2_ports")},
        "formulas": {
            "total_fuel_basis_t_per_day": "fuel / (time_at_sea / 24)",
            "at_sea_estimate_t_per_day": "fuel * (co2 - co2_ports) / co2 / (time_at_sea / 24)",
        },
        "min_time_at_sea_h": MIN_TIME_AT_SEA_H,
        "notes": [
            "연료는 총량 한 열뿐이라 항해분은 CO2의 항만 내 비중으로 나눈 추정값이다.",
            "EU 관련 항차만 보고된 자료라 선박의 연간 전체 소모량과 연 해상일은 알 수 없다. candidates는 해상 일평균 소모량 기준 후보 수다.",
            "eu_fuel_t는 해당 선박들의 Total fuel consumption [m tonnes] 합이다.",
        ],
        "inclusion_criterion": {
            "basis": "deck/calc.mjs의 비율 분배 식(creditableRate, perShip, investorFlows)으로 풀 IRR이 required_irr 이상이 되는 최소 연간 연료 소모량을 이분법으로 구함",
            "actual_saving_rate": INCLUSION_SAVING_RATE,
            "premises": premises,
            "min_annual_fuel_t": round(min_annual, 2),
            "min_t_per_day_by_sea_days": {str(days): round(value, 2) for days, value in candidate_thresholds.items()},
        },
        "korean_register": daily_distribution(kr_rows, min_annual, candidate_thresholds),
        "all_verifiers": daily_distribution(full, min_annual, candidate_thresholds),
    }


def main():
    repo_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("xlsx", type=Path, help="downloaded THETIS-MRV 2025 v106 workbook")
    parser.add_argument("--out", type=Path, default=repo_root / "data" / "mrv-public.json")
    parser.add_argument("--figures", type=Path, default=repo_root / "deck" / "data" / "figures.json")
    args = parser.parse_args()

    content = args.xlsx.read_bytes()
    digest = hashlib.sha256(content).hexdigest()
    if digest != SHA256:
        sys.exit(f"SHA-256 mismatch: got {digest}, expected {SHA256} (v{VERSION}). Download {DOWNLOAD_URL}")

    full, partial = load(args.xlsx)
    kr_rows, kr_summary = korean_register(full, partial)
    kr_bulk, bulk_summary = bulk_carriers(full, partial, kr_rows)
    result = {
        "source": {
            "publisher": "EMSA THETIS-MRV (EU MRV Regulation 2015/757 Art. 21)",
            "page": "https://mrv.emsa.europa.eu/#public/emission-report",
            "download_url": DOWNLOAD_URL,
            "file_name_served": FILE_NAME_SERVED,
            "file_name_local": FILE_NAME_LOCAL,
            "version": VERSION,
            "generated": GENERATED,
            "reporting_period": REPORTING_PERIOD,
            "retrieved": RETRIEVED,
            "bytes": len(content),
            "sha256": digest,
            "sheets": {FULL_SHEET: len(full), PARTIAL_SHEET: len(partial)},
        },
        "notes": [
            "값은 EU MRV 대상 항차와 EU 항만 정박분의 연간 합이며 선박의 전 세계 연간 운항 값이 아니다.",
            "총 항해 거리 열은 공개 파일에 없다. distance_nm_derived = fuel_t * 1000 / fuel_per_distance_kg_per_nm, avg_speed_kn_derived = distance_nm_derived / time_at_sea_h 로 계산한 값이다.",
            "사분위수는 Python statistics.quantiles(n=4, method='inclusive')로 구했다.",
            "ets_co2_t 는 'CO2 emissions to be reported under Directive 2003/87/EC [m tonnes]' 열이다.",
        ],
        "korean_register_verified": kr_summary,
        "bulk_carriers": bulk_summary,
        "sample_ships": sample_ships(kr_bulk),
        "daily_fuel_at_sea": daily_fuel_at_sea(full, kr_rows, args.figures),
    }
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {args.out}")


if __name__ == "__main__":
    main()
