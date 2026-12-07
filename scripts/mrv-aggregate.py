"""Aggregate the EMSA THETIS-MRV public emission report (reporting period 2025, v106)
into data/mrv-public.json.

Usage:
    uv run --with openpyxl python scripts/mrv-aggregate.py <path-to-xlsx> [--out <json>]

The input workbook is not kept in the repository. Download it from
https://mrv.emsa.europa.eu/api/public-emission-report/reporting-period-document/binary/2025/106
and pass its location as the first argument. The script refuses any file whose
SHA-256 differs from the pinned one, because EMSA regenerates the workbook and
the figures change between versions.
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


def main():
    repo_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("xlsx", type=Path, help="downloaded THETIS-MRV 2025 v106 workbook")
    parser.add_argument("--out", type=Path, default=repo_root / "data" / "mrv-public.json")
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
    }
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {args.out}")


if __name__ == "__main__":
    main()
