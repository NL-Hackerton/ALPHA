"""Apply the ALPHA speed-fuel baseline method to public in-service data of a real
Kamsarmax bulk carrier and write data/real-noon-summary.json.

Usage:
    python3 scripts/realdata-kamsarmax.py "<path>/Case data for figures 10, 11, 13.csv" [--out <json>]

Input: the one-minute sensor table published with Zhang et al. (2024),
"A deep learning method for the prediction of ship fuel consumption in real
operational conditions", Zenodo record 13846854 (CC BY 4.0). Download
https://zenodo.org/api/records/13846854/files/O_13_01_PAPER_V01.7z/content,
unpack it and pass the CSV named above. The file is not kept in the repository.
The script refuses a file whose SHA-256 differs from the pinned one.

Method (same rules as scripts/lib/fit.ts and scripts/lib/savings.ts):
  1. Rows are one minute apart and carry no timestamp. A mean-draft step above
     DRAFT_STEP_M starts a new leg. Inside a leg every 1440 consecutive rows form
     one report day; the remainder at the end of a leg is a short day.
  2. A day's hours are the minutes with the shaft turning, distance and fuel are
     summed over those minutes, speed is distance / hours.
  3. Days are excluded when Beaufort (from the daily mean wind speed) exceeds 6,
     when hours are below 23, or, in an evaluation period, when the speed lies
     outside the speed range of the baseline fit.
  4. Per loading condition, ln(FC per 24 h) = ln a + n ln V by least squares;
     R2 in original units; relative residual standard deviation with N - 2
     degrees of freedom; uncertainty = 1.645 * s / sqrt(20).
  5. The baseline fitted on an earlier period predicts the later period, where
     the ship has no new device. The gap between expected and actual fuel is the
     noise the uncertainty discount has to cover. Two splits are used: the first
     half of the valid days against the second half, and the first leg against
     the later legs of the same loading condition.

Standard library only.
"""

import argparse
import csv
import hashlib
import json
import math
import sys
from pathlib import Path

PINNED_SHA256 = "c5dc0958d493eadffd29330d9d3ce736b786137b70e4ed7f5e0f444bfbf9eb36"

MINUTES_PER_DAY = 1440
DRAFT_STEP_M = 0.5
# Mean draft at or above this is laden. The observed drafts are 6.3 and 8.0 m
# (ballast) and 13.2 to 14.4 m (laden); nothing lies between 8.0 and 13.2 m.
LADEN_MIN_DRAFT_M = 11.0
MAX_BEAUFORT = 6
MIN_HOURS = 23.0
MIN_R2 = 0.8
Z_90_ONE_SIDED = 1.645
REFERENCE_VALID_DAYS = 20
# Valid days per block when the evaluation period is cut into short pseudo-voyages.
BLOCK_DAYS = 5
# Stricter weather limit used only as a sensitivity check of the fit.
STRICT_MAX_BEAUFORT = 4
# Upper wind speed (m/s) of Beaufort 0..11 (WMO).
BEAUFORT_UPPER_MS = [0.2, 1.5, 3.3, 5.4, 7.9, 10.7, 13.8, 17.1, 20.7, 24.4, 28.4, 32.6]

COL_SOG = "Speed over ground (kn)"
COL_STW = "Speed through water (kn)"
COL_FUEL = "Main engine consumption (L/hr)"
COL_RPM = "Main engine shaft RPM"
COL_POWER = "Main engine shaft power (KW)"
COL_DRAFT = "Mean draft (m)"
COL_WIND = "Wind speed (m/s)"

# Figures of the mock data set (data/vessels.json, data/README.md section 5) shown next to the real ones.
MOCK_ASSUMPTIONS = {
    "valid_day_ratio": 0.75,
    "r2_range": [0.959, 0.986],
    "residual_rel_std_range": [0.029, 0.045],
    "uncertainty_bps_range": [109, 166],
    "bau_bps": 100,
}
TRUE_SAVING_RATES = [0.08, 0.04, 0.035]


def beaufort(wind_ms):
    for number, upper in enumerate(BEAUFORT_UPPER_MS):
        if wind_ms <= upper:
            return number
    return 12


def load_minutes(path):
    with open(path, newline="") as handle:
        reader = csv.DictReader(handle)
        return [
            {
                "sog": float(row[COL_SOG]),
                "stw": float(row[COL_STW]),
                "fuel_lph": float(row[COL_FUEL]),
                "rpm": float(row[COL_RPM]),
                "power": float(row[COL_POWER]),
                "draft": float(row[COL_DRAFT]),
                "wind": float(row[COL_WIND]),
            }
            for row in reader
        ]


def build_days(minutes):
    """Cut the minute rows into legs (draft steps) and report days (1440 rows)."""
    legs = []
    start = 0
    for i in range(1, len(minutes) + 1):
        if i == len(minutes) or abs(minutes[i]["draft"] - minutes[i - 1]["draft"]) > DRAFT_STEP_M:
            legs.append((start, i))
            start = i
    days = []
    for leg_no, (leg_start, leg_end) in enumerate(legs):
        for day_start in range(leg_start, leg_end, MINUTES_PER_DAY):
            block = minutes[day_start : min(day_start + MINUTES_PER_DAY, leg_end)]
            turning = [m for m in block if m["rpm"] > 0]
            hours = len(turning) / 60
            day = {
                "leg": leg_no,
                "rows": len(block),
                "hours": hours,
                "draft": sum(m["draft"] for m in block) / len(block),
                "beaufort": beaufort(sum(m["wind"] for m in block) / len(block)),
                "fuel_l": sum(m["fuel_lph"] for m in turning) / 60,
            }
            day["power_kw"] = sum(m["power"] for m in turning) / len(turning) if turning else 0.0
            day["loading"] = "laden" if day["draft"] >= LADEN_MIN_DRAFT_M else "ballast"
            day["speed_sog"] = sum(m["sog"] for m in turning) / 60 / hours if hours else 0.0
            day["speed_stw"] = sum(m["stw"] for m in turning) / 60 / hours if hours else 0.0
            days.append(day)
    return days


def base_status(day, max_beaufort=MAX_BEAUFORT):
    """Weather and hours filters, in the order of scripts/lib/savings.ts."""
    if day["beaufort"] > max_beaufort:
        return "weather"
    if round(day["hours"] * 10) < round(MIN_HOURS * 10):
        return "short_hours"
    return "valid"


def fit(days, speed_key):
    """Log-log least squares of fuel per 24 h on speed over days that passed the filters."""
    xs = [d[speed_key] for d in days]
    ys = [d["fuel_l"] * 24 / d["hours"] for d in days]
    count = len(xs)
    if count < 3:
        raise ValueError(f"fit needs at least 3 valid days, got {count}")
    mean_lx = sum(math.log(x) for x in xs) / count
    mean_ly = sum(math.log(y) for y in ys) / count
    sxx = sum((math.log(x) - mean_lx) ** 2 for x in xs)
    sxy = sum((math.log(x) - mean_lx) * (math.log(y) - mean_ly) for x, y in zip(xs, ys))
    n = sxy / sxx
    a = math.exp(mean_ly - n * mean_lx)
    mean_y = sum(ys) / count
    predicted = [a * x**n for x in xs]
    ss_res = sum((y - p) ** 2 for y, p in zip(ys, predicted))
    ss_tot = sum((y - mean_y) ** 2 for y in ys)
    rel_std = math.sqrt(sum(((y - p) / p) ** 2 for y, p in zip(ys, predicted)) / (count - 2))
    r2 = 1 - ss_res / ss_tot
    return {
        "days": count,
        "a_l_per_day": a,
        "n": n,
        "r2": r2,
        "passes_r2_requirement": r2 > MIN_R2,
        "residual_rel_std": rel_std,
        "uncertainty_bps_by_formula": math.ceil(Z_90_ONE_SIDED * rel_std / math.sqrt(REFERENCE_VALID_DAYS) * 10000),
        "speed_min_kn": min(xs),
        "speed_max_kn": max(xs),
        "speed_cv": math.sqrt(sum((x - sum(xs) / count) ** 2 for x in xs) / (count - 1)) / (sum(xs) / count),
        "fuel_cv": math.sqrt(ss_tot / (count - 1)) / mean_y,
        "mean_fuel_l_per_day": mean_y,
    }


def predict(model, days, speed_key):
    """Expected and actual fuel over evaluation days inside the baseline speed range."""
    used = [d for d in days if model["speed_min_kn"] <= d[speed_key] <= model["speed_max_kn"]]
    expected = sum(model["a_l_per_day"] * d[speed_key] ** model["n"] * d["hours"] / 24 for d in used)
    actual = sum(d["fuel_l"] for d in used)
    return used, expected, actual


def evaluate(baseline_days, evaluation_days, speed_key):
    """Fit on the baseline period and measure how well it predicts the evaluation period.

    `excess` is (actual - expected) / expected. A negative excess on a ship
    without a new device is a spurious saving of that size.
    """
    model = fit(baseline_days, speed_key)
    used, expected, actual = predict(model, evaluation_days, speed_key)
    blocks = []
    for start in range(0, len(used) - BLOCK_DAYS + 1, BLOCK_DAYS):
        _, block_expected, block_actual = predict(model, used[start : start + BLOCK_DAYS], speed_key)
        blocks.append((block_actual - block_expected) / block_expected)
    return {
        "baseline": model,
        "evaluation_days_after_weather_and_hours_filters": len(evaluation_days),
        "evaluation_days_speed_out_of_range": len(evaluation_days) - len(used),
        "evaluation_valid_days": len(used),
        "excess_overall": (actual - expected) / expected,
        "block_excess": blocks,
    }


def rms(values):
    return math.sqrt(sum(v * v for v in values) / len(values))


def r2_linear(xs, ys):
    """Squared Pearson correlation."""
    mean_x = sum(xs) / len(xs)
    mean_y = sum(ys) / len(ys)
    sxy = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys))
    return sxy * sxy / (sum((x - mean_x) ** 2 for x in xs) * sum((y - mean_y) ** 2 for y in ys))


def credited_rate(true_saving, uncertainty, bau):
    """Creditable saving as a share of the baseline: adjusted baseline minus actual, floored at zero."""
    return max(0.0, (1 - bau) * (1 - uncertainty) - (1 - true_saving))


def analyse(days, speed_key):
    """Whole-period fits and both baseline/evaluation splits for one speed definition."""
    out = {"fit_all_valid_days": {}, "fit_strict_weather": {}, "split_by_half": {}, "split_by_leg": {}}
    for loading in ("laden", "ballast"):
        valid = [d for d in days if d["loading"] == loading and base_status(d) == "valid"]
        out["fit_all_valid_days"][loading] = fit(valid, speed_key)
        out["fit_strict_weather"][loading] = fit(
            [d for d in valid if base_status(d, STRICT_MAX_BEAUFORT) == "valid"], speed_key
        )
        half = len(valid) // 2
        out["split_by_half"][loading] = evaluate(valid[:half], valid[half:], speed_key)
        first_leg = valid[0]["leg"]
        out["split_by_leg"][loading] = evaluate(
            [d for d in valid if d["leg"] == first_leg], [d for d in valid if d["leg"] != first_leg], speed_key
        )
    return out


def noise_summary(analysis):
    """Collect the expected-versus-actual gaps of both splits."""
    periods = []
    blocks = {"laden": [], "ballast": []}
    predicted_block_std = {}
    for loading in ("laden", "ballast"):
        for split in ("split_by_half", "split_by_leg"):
            result = analysis[split][loading]
            periods.append(result["excess_overall"])
            blocks[loading].extend(result["block_excess"])
        # What independent daily errors of the half-split baseline would give for one block.
        predicted_block_std[loading] = analysis["split_by_half"][loading]["baseline"]["residual_rel_std"] / math.sqrt(BLOCK_DAYS)
    all_blocks = blocks["laden"] + blocks["ballast"]
    return {
        "period_excess": periods,
        "period_excess_rms": rms(periods),
        "period_excess_min": min(periods),
        "period_excess_max": max(periods),
        "block_days": BLOCK_DAYS,
        "block_excess": blocks,
        "block_excess_rms_laden": rms(blocks["laden"]),
        "block_excess_rms_all": rms(all_blocks),
        "block_std_if_daily_errors_independent": predicted_block_std,
        "largest_spurious_saving": max(0.0, -min(periods + all_blocks)),
    }


def implications(noise):
    """What the measured noise means for the uncertainty discount and the credited saving."""
    bau = MOCK_ASSUMPTIONS["bau_bps"] / 10000
    mock_u = max(MOCK_ASSUMPTIONS["uncertainty_bps_range"]) / 10000
    spurious = noise["largest_spurious_saving"]
    cases = {
        "mock": mock_u,
        # Smallest discount under which the largest spurious saving seen here earns nothing.
        "cover_largest_spurious_saving": max(0.0, 1 - (1 - spurious) / (1 - bau)),
        # One-sided 90% bound if block gaps were normal with the measured spread.
        "z90_laden_blocks": Z_90_ONE_SIDED * noise["block_excess_rms_laden"],
        "z90_all_blocks": Z_90_ONE_SIDED * noise["block_excess_rms_all"],
    }
    return {
        "largest_spurious_saving": spurious,
        "credited_without_device_at_mock_uncertainty": credited_rate(spurious, mock_u, bau),
        "uncertainty_cases": {
            name: {
                "uncertainty": u,
                "min_saving_rate_to_earn_credit": 1 - (1 - bau) * (1 - u),
                "credited_rate_by_true_saving": {str(rate): credited_rate(rate, u, bau) for rate in TRUE_SAVING_RATES},
            }
            for name, u in cases.items()
        },
    }


def round_floats(value, digits=4):
    if isinstance(value, float):
        return round(value, digits)
    if isinstance(value, dict):
        return {k: round_floats(v, digits) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [round_floats(v, digits) for v in value]
    return value


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("csv", type=Path)
    parser.add_argument("--out", type=Path, default=Path(__file__).resolve().parent.parent / "data" / "real-noon-summary.json")
    args = parser.parse_args()

    digest = hashlib.sha256(args.csv.read_bytes()).hexdigest()
    if digest != PINNED_SHA256:
        sys.exit(f"SHA-256 mismatch: expected {PINNED_SHA256}, got {digest}")

    minutes = load_minutes(args.csv)
    days = build_days(minutes)

    reasons = {"valid": 0, "weather": 0, "short_hours": 0}
    for day in days:
        reasons[base_status(day)] += 1
    legs = []
    for leg_no in sorted({d["leg"] for d in days}):
        leg_days = [d for d in days if d["leg"] == leg_no]
        legs.append(
            {
                "leg": leg_no,
                "loading": leg_days[0]["loading"],
                "mean_draft_m": sum(d["draft"] * d["rows"] for d in leg_days) / sum(d["rows"] for d in leg_days),
                "minutes": sum(d["rows"] for d in leg_days),
                "report_days": len(leg_days),
                "valid_days": sum(1 for d in leg_days if base_status(d) == "valid"),
            }
        )

    valid = [d for d in days if base_status(d) == "valid"]
    by_sog = analyse(days, "speed_sog")
    by_stw = analyse(days, "speed_stw")
    # ALPHA uses distance / hours, which is speed over ground.
    noise = noise_summary(by_sog)

    summary = {
        "source": {
            "title": "Dataset related to the Journal Article 'A deep learning method for the prediction of ship fuel consumption in real operational conditions'",
            "record": "https://zenodo.org/records/13846854",
            "doi": "10.5281/zenodo.13846854",
            "license": "CC BY 4.0",
            "paper_doi": "10.1016/j.engappai.2023.107425",
            "file": args.csv.name,
            "sha256": digest,
            "vessel": "Kamsarmax bulk carrier, 81,600 DWT, built 2020 (paper Table 3)",
            "data_kind": "one-minute sensor rows without timestamps, at-sea rows only, aggregated here to 1440-row report days",
        },
        "rules": {
            "max_beaufort": MAX_BEAUFORT,
            "strict_max_beaufort": STRICT_MAX_BEAUFORT,
            "min_hours": MIN_HOURS,
            "laden_min_draft_m": LADEN_MIN_DRAFT_M,
            "draft_step_m": DRAFT_STEP_M,
            "min_r2": MIN_R2,
            "uncertainty_formula": "ceil(1.645 * s / sqrt(20) * 10000)",
            "fuel_unit": "litre (volume flow; density not published)",
        },
        "minute_rows": len(minutes),
        "report_days": len(days),
        "day_status": reasons,
        "valid_day_ratio": reasons["valid"] / len(days),
        "legs": legs,
        "fuel_vs_shaft_power_r2_valid_days": r2_linear(
            [d["power_kw"] for d in valid], [d["fuel_l"] * 24 / d["hours"] for d in valid]
        ),
        "speed_over_ground": by_sog,
        "speed_through_water": by_stw,
        "noise_speed_over_ground": noise,
        "implications": implications(noise),
        "mock_assumptions": MOCK_ASSUMPTIONS,
    }
    text = json.dumps(round_floats(summary), indent=2, ensure_ascii=False) + "\n"
    args.out.write_text(text)
    print(text, end="")


if __name__ == "__main__":
    main()
