//! Pure integer arithmetic for the saving calculation and the
//! settlement split. No floating point; every product is widened to
//! u128 and every division rounds down.

use crate::state::{BaselineCurve, FuelGrade, NoonReport, CURVE_POINTS, SCRUBBER_OFF_FLAG};

const BPS: u128 = 10_000;
/// `hours_x10` per day.
const DAY_HOURS_X10: u128 = 240;
const KG_PER_TONNE: u128 = 1_000;
const EMISSION_FACTOR_SCALE: u128 = 1_000;
const KG_PER_FUEL_UNIT: u64 = 10;

/// Per-vessel day filters.
#[derive(Clone, Copy, Debug)]
pub struct DayFilter {
    pub max_beaufort: u8,
    pub min_hours_x10: u8,
}

/// Sums over the noon reports that pass every filter.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct VoyageTotals {
    pub valid_days: u8,
    pub excluded_days: u8,
    pub baseline_fuel_kg: u64,
    pub actual_fuel_kg: u64,
}

#[derive(Clone, Copy, Debug)]
pub struct SavingParams {
    pub bau_bps: u16,
    pub uncertainty_bps: u16,
    pub charterer_share_bps: u16,
    pub fuel_grade: FuelGrade,
    pub eu_coverage_bps: u16,
    pub fuel_price_krw_per_tonne: u64,
    pub eua_price_krw_per_tonne: u64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct SavingResult {
    pub adjusted_baseline_kg: u64,
    pub creditable_saving_kg: u64,
    pub avoided_co2_kg: u64,
    pub fuel_saving_krw: u64,
    pub ets_saving_krw: u64,
    pub payable_krw: u64,
    pub emission_factor_x1000: u16,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Split {
    pub fee: u64,
    pub to_reserve: u64,
    pub to_investors: u64,
    pub to_owner: u64,
}

/// Tank-to-wake CO2 emission factor (EU MRV), kg CO2 per kg fuel × 1000.
pub fn emission_factor_x1000(grade: FuelGrade) -> u16 {
    match grade {
        FuelGrade::Hfo => 3114,
        FuelGrade::Lfo => 3151,
        FuelGrade::MdoMgo => 3206,
        FuelGrade::Lng => 2750,
    }
}

/// A curve is usable when the step is positive, the last grid speed fits in
/// u16 and fuel strictly increases with speed.
pub fn curve_is_valid(curve: &BaselineCurve) -> bool {
    let max_speed =
        curve.min_speed_centikn as u32 + (CURVE_POINTS as u32 - 1) * curve.step_centikn as u32;
    curve.step_centikn > 0
        && max_speed <= u16::MAX as u32
        && curve.fuel_kg_per_day.windows(2).all(|pair| pair[0] < pair[1])
}

/// Linear interpolation of the 24-hour baseline at `speed`, multiplied by
/// `step` so that no division is needed:
/// `f[j] × step + (f[j+1] − f[j]) × (speed − s_j)`. At the last grid speed
/// this equals `f[15] × step`, the end point of segment 14. `None` when the speed is outside
/// `[min, min + 15 × step]`.
fn interpolate_times_step(curve: &BaselineCurve, speed_centikn: u16) -> Option<u128> {
    let step = curve.step_centikn as u128;
    let offset = (speed_centikn as u128).checked_sub(curve.min_speed_centikn as u128)?;
    let index = (offset / step) as usize;
    let within = offset % step;
    if index > CURVE_POINTS - 1 || (index == CURVE_POINTS - 1 && within != 0) {
        return None;
    }
    let low = curve.fuel_kg_per_day[index] as u128;
    if within == 0 {
        return low.checked_mul(step);
    }
    let high = curve.fuel_kg_per_day[index + 1] as u128;
    low.checked_mul(step)?
        .checked_add(high.checked_sub(low)?.checked_mul(within)?)
}

/// Applies the day filters and sums baseline and actual fuel over the days
/// that pass. A day is excluded from both sums when its Beaufort number
/// exceeds `max_beaufort`, its hours fall short of `min_hours_x10`, or its
/// speed lies outside the curve.
///
/// `baseline_k = interpolate(speed_k) × hours_k / 24`. Every day shares the
/// denominator `step × 240`, so numerators are summed and divided once; the
/// only rounding is the final floor. Requires `curve_is_valid`.
pub fn voyage_totals(
    curve: &BaselineCurve,
    filter: &DayFilter,
    reports: &[NoonReport],
) -> Option<VoyageTotals> {
    let denominator = (curve.step_centikn as u128).checked_mul(DAY_HOURS_X10)?;
    if denominator == 0 {
        return None;
    }
    let mut numerator: u128 = 0;
    let mut actual_fuel_kg: u64 = 0;
    let mut valid_days: u8 = 0;
    let mut excluded_days: u8 = 0;

    for report in reports {
        let day_fuel_times_step = if report.beaufort > filter.max_beaufort
            || report.hours_x10 < filter.min_hours_x10
        {
            None
        } else {
            interpolate_times_step(curve, report.speed_centikn)
        };
        match day_fuel_times_step {
            Some(value) => {
                numerator = numerator.checked_add(value.checked_mul(report.hours_x10 as u128)?)?;
                actual_fuel_kg = actual_fuel_kg
                    .checked_add((report.fuel_10kg as u64).checked_mul(KG_PER_FUEL_UNIT)?)?;
                valid_days = valid_days.checked_add(1)?;
            }
            None => excluded_days = excluded_days.checked_add(1)?,
        }
    }

    Some(VoyageTotals {
        valid_days,
        excluded_days,
        baseline_fuel_kg: u64::try_from(numerator / denominator).ok()?,
        actual_fuel_kg,
    })
}

/// Price spread method (scrubber): sums the fuel burnt in segments that
/// reach `min_hours_x10` and during which the scrubber was operating. The
/// weather and speed filters do not apply. `baseline_fuel_kg` is zero: the
/// method has no baseline.
pub fn price_spread_totals(min_hours_x10: u8, reports: &[NoonReport]) -> Option<VoyageTotals> {
    let mut eligible_fuel_kg: u64 = 0;
    let mut valid_days: u8 = 0;
    let mut excluded_days: u8 = 0;
    for report in reports {
        if report.hours_x10 < min_hours_x10 || report.beaufort & SCRUBBER_OFF_FLAG != 0 {
            excluded_days = excluded_days.checked_add(1)?;
        } else {
            eligible_fuel_kg = eligible_fuel_kg
                .checked_add((report.fuel_10kg as u64).checked_mul(KG_PER_FUEL_UNIT)?)?;
            valid_days = valid_days.checked_add(1)?;
        }
    }
    Some(VoyageTotals {
        valid_days,
        excluded_days,
        baseline_fuel_kg: 0,
        actual_fuel_kg: eligible_fuel_kg,
    })
}

/// Price spread method (scrubber). `q` is the high-sulphur fuel burnt while
/// the scrubber operated. Each line floors once:
///
/// ```text
/// gross_krw  = max(0, q × vlsfo_price × (10000 − correction_bps) − q × hsfo_price × 10000)
///              / 10_000_000
/// saving_krw = gross_krw × (10000 − uncertainty_bps) / 10000
/// payable    = saving_krw × charterer_share_bps / 10000
/// creditable = q × (10000 − uncertainty_bps) / 10000
/// ```
///
/// The cost difference is taken before the division so that it is floored
/// once; flooring each cost first could overstate the difference by 1 KRW.
///
/// `correction_bps` covers the lower mass of low-sulphur fuel needed for the
/// same work (calorific value) and the scrubber's own consumption. An
/// inverted spread yields zero. A scrubber avoids no CO2, so the CO2,
/// allowance and emission factor figures are zero, as is the adjusted
/// baseline.
pub fn compute_price_spread_saving(
    q_kg: u64,
    correction_bps: u16,
    uncertainty_bps: u16,
    charterer_share_bps: u16,
    vlsfo_price_krw_per_tonne: u64,
    hsfo_price_krw_per_tonne: u64,
) -> Option<SavingResult> {
    let q = q_kg as u128;
    let correction_keep = BPS.checked_sub(correction_bps as u128)?;
    let uncertainty_keep = BPS.checked_sub(uncertainty_bps as u128)?;

    let substitute_scaled = q
        .checked_mul(vlsfo_price_krw_per_tonne as u128)?
        .checked_mul(correction_keep)?;
    let actual_scaled = q
        .checked_mul(hsfo_price_krw_per_tonne as u128)?
        .checked_mul(BPS)?;
    let gross = substitute_scaled.saturating_sub(actual_scaled) / (BPS * KG_PER_TONNE);
    let saving = gross.checked_mul(uncertainty_keep)? / BPS;
    let fuel_saving_krw = u64::try_from(saving).ok()?;
    let payable = (fuel_saving_krw as u128).checked_mul(charterer_share_bps as u128)? / BPS;
    let creditable = q.checked_mul(uncertainty_keep)? / BPS;

    Some(SavingResult {
        adjusted_baseline_kg: 0,
        creditable_saving_kg: u64::try_from(creditable).ok()?,
        avoided_co2_kg: 0,
        fuel_saving_krw,
        ets_saving_krw: 0,
        payable_krw: u64::try_from(payable).ok()?,
        emission_factor_x1000: 0,
    })
}

/// Applies the saving formulas to the voyage sums. Each line floors once and feeds the
/// stored integer of the previous line into the next, so any stored value
/// can be recomputed from the stored values before it.
pub fn compute_saving(
    baseline_fuel_kg: u64,
    actual_fuel_kg: u64,
    p: &SavingParams,
) -> Option<SavingResult> {
    let bau_keep = BPS.checked_sub(p.bau_bps as u128)?;
    let uncertainty_keep = BPS.checked_sub(p.uncertainty_bps as u128)?;
    let adjusted = (baseline_fuel_kg as u128)
        .checked_mul(bau_keep)?
        .checked_mul(uncertainty_keep)?
        / (BPS * BPS);
    let adjusted_baseline_kg = u64::try_from(adjusted).ok()?;

    let creditable_saving_kg = adjusted_baseline_kg.saturating_sub(actual_fuel_kg);

    let emission_factor = emission_factor_x1000(p.fuel_grade);
    let avoided_co2 = (creditable_saving_kg as u128).checked_mul(emission_factor as u128)?
        / EMISSION_FACTOR_SCALE;
    let avoided_co2_kg = u64::try_from(avoided_co2).ok()?;

    let fuel_saving = (creditable_saving_kg as u128)
        .checked_mul(p.fuel_price_krw_per_tonne as u128)?
        / KG_PER_TONNE;
    let fuel_saving_krw = u64::try_from(fuel_saving).ok()?;

    let ets_saving = (avoided_co2_kg as u128)
        .checked_mul(p.eu_coverage_bps as u128)?
        .checked_mul(p.eua_price_krw_per_tonne as u128)?
        / (BPS * KG_PER_TONNE);
    let ets_saving_krw = u64::try_from(ets_saving).ok()?;

    let payable = (fuel_saving_krw as u128)
        .checked_add(ets_saving_krw as u128)?
        .checked_mul(p.charterer_share_bps as u128)?
        / BPS;
    let payable_krw = u64::try_from(payable).ok()?;

    Some(SavingResult {
        adjusted_baseline_kg,
        creditable_saving_kg,
        avoided_co2_kg,
        fuel_saving_krw,
        ets_saving_krw,
        payable_krw,
        emission_factor_x1000: emission_factor,
    })
}

/// Splits `payable` into fee, reserve, investors and owner. `reserve_room` is `reserve_target − reserve
/// balance`, floored at zero. The owner share is the remainder, so the four
/// parts always sum to `payable`.
pub fn split_payable(
    payable: u64,
    fee_bps: u16,
    reserve_bps: u16,
    investor_bps: u16,
    owner_bps: u16,
    reserve_room: u64,
) -> Option<Split> {
    let payable = payable as u128;
    let fee = payable.checked_mul(fee_bps as u128)? / BPS;
    let net = payable.checked_sub(fee)?;
    let to_reserve = (net.checked_mul(reserve_bps as u128)? / BPS).min(reserve_room as u128);
    let rest = net.checked_sub(to_reserve)?;
    let ratio_sum = (investor_bps as u128).checked_add(owner_bps as u128)?;
    if ratio_sum == 0 {
        return None;
    }
    let to_investors = rest.checked_mul(investor_bps as u128)? / ratio_sum;
    let to_owner = rest.checked_sub(to_investors)?;
    Some(Split {
        fee: u64::try_from(fee).ok()?,
        to_reserve: u64::try_from(to_reserve).ok()?,
        to_investors: u64::try_from(to_investors).ok()?,
        to_owner: u64::try_from(to_owner).ok()?,
    })
}

/// True when `|value − reference| ≤ 1% of reference`.
pub fn within_one_percent(value: u64, reference: u64) -> bool {
    (value.abs_diff(reference) as u128) * 100 <= reference as u128
}

#[cfg(test)]
mod tests {
    use super::*;

    // Grid 10.00 kn to 17.50 kn in 0.50 kn steps, sampled from
    // FC = 32000 × (V / 14)^3 and rounded to whole kg.
    const CURVE: BaselineCurve = BaselineCurve {
        min_speed_centikn: 1000,
        step_centikn: 50,
        fuel_kg_per_day: [
            11_662, 13_500, 15_522, 17_736, 20_152, 22_777, 25_621, 28_693, 32_000, 35_552,
            39_359, 43_427, 47_767, 52_387, 57_295, 62_500,
        ],
        fit_a_micro: 11_661_808,
        fit_n_milli: 3_000,
        fit_r2_bps: 9_100,
        baseline_days: 420,
    };
    const FILTER: DayFilter = DayFilter {
        max_beaufort: 6,
        min_hours_x10: 230,
    };

    fn report(speed_centikn: u16, hours_x10: u8, fuel_10kg: u16, beaufort: u8) -> NoonReport {
        NoonReport {
            speed_centikn,
            hours_x10,
            fuel_10kg,
            beaufort,
        }
    }

    fn saving_params() -> SavingParams {
        SavingParams {
            bau_bps: 100,
            uncertainty_bps: 300,
            charterer_share_bps: 7_000,
            fuel_grade: FuelGrade::Hfo,
            eu_coverage_bps: 5_000,
            fuel_price_krw_per_tonne: 850_000,
            eua_price_krw_per_tonne: 105_000,
        }
    }

    #[test]
    fn grid_point_full_day_equals_curve_value() {
        let totals = voyage_totals(&CURVE, &FILTER, &[report(1400, 240, 2900, 3)]).unwrap();
        assert_eq!(
            totals,
            VoyageTotals {
                valid_days: 1,
                excluded_days: 0,
                baseline_fuel_kg: 32_000,
                actual_fuel_kg: 29_000,
            }
        );
    }

    #[test]
    fn interpolation_matches_hand_calculation() {
        // 13.20 kn lies 20/50 of the way from 13.0 kn (25621) to 13.5 kn (28693):
        // 25621 + 3072 × 0.4 = 26849.8 -> 26849
        let a = voyage_totals(&CURVE, &FILTER, &[report(1320, 240, 0, 0)]).unwrap();
        assert_eq!(a.baseline_fuel_kg, 26_849);
        // 14.75 kn is midway between 14.5 kn (35552) and 15.0 kn (39359):
        // 35552 + 3807 × 0.5 = 37455.5; × 23.5 / 24 = 36675.177 -> 36675
        let b = voyage_totals(&CURVE, &FILTER, &[report(1475, 235, 0, 0)]).unwrap();
        assert_eq!(b.baseline_fuel_kg, 36_675);
    }

    #[test]
    fn curve_edges_are_inclusive() {
        let low = voyage_totals(&CURVE, &FILTER, &[report(1000, 240, 0, 0)]).unwrap();
        assert_eq!((low.valid_days, low.baseline_fuel_kg), (1, 11_662));
        let high = voyage_totals(&CURVE, &FILTER, &[report(1750, 240, 0, 0)]).unwrap();
        assert_eq!((high.valid_days, high.baseline_fuel_kg), (1, 62_500));
        let below = voyage_totals(&CURVE, &FILTER, &[report(999, 240, 0, 0)]).unwrap();
        assert_eq!((below.valid_days, below.excluded_days), (0, 1));
        let above = voyage_totals(&CURVE, &FILTER, &[report(1751, 240, 0, 0)]).unwrap();
        assert_eq!((above.valid_days, above.excluded_days), (0, 1));
    }

    #[test]
    fn filter_thresholds_are_exact() {
        let at_limit = voyage_totals(&CURVE, &FILTER, &[report(1400, 230, 100, 6)]).unwrap();
        assert_eq!(at_limit.valid_days, 1);
        let weather = voyage_totals(&CURVE, &FILTER, &[report(1400, 240, 100, 7)]).unwrap();
        assert_eq!(weather.excluded_days, 1);
        let hours = voyage_totals(&CURVE, &FILTER, &[report(1400, 229, 100, 0)]).unwrap();
        assert_eq!(hours.excluded_days, 1);
    }

    /// Eight days: four valid, one per filter excluded (two for the speed range).
    fn mixed_voyage() -> [NoonReport; 8] {
        [
            report(1400, 240, 2900, 3), // valid: 32000
            report(1320, 240, 2400, 4), // valid: 26849.8
            report(1475, 235, 3100, 5), // valid: 36675.1771
            report(1400, 240, 3300, 7), // excluded: Beaufort 7 > 6
            report(1350, 120, 1400, 2), // excluded: 12.0 h < 23.0 h
            report(950, 240, 900, 2),   // excluded: 9.50 kn < 10.00 kn
            report(1760, 240, 6400, 1), // excluded: 17.60 kn > 17.50 kn
            report(1750, 240, 5800, 0), // valid: 62500
        ]
    }

    #[test]
    fn mixed_voyage_totals_match_hand_calculation() {
        // baseline = 32000 + 26849.8 + 36675.1771 + 62500 = 158024.977 -> 158024
        // actual   = 29000 + 24000 + 31000 + 58000 = 142000
        let totals = voyage_totals(&CURVE, &FILTER, &mixed_voyage()).unwrap();
        assert_eq!(
            totals,
            VoyageTotals {
                valid_days: 4,
                excluded_days: 4,
                baseline_fuel_kg: 158_024,
                actual_fuel_kg: 142_000,
            }
        );
    }

    #[test]
    fn saving_matches_hand_calculation() {
        // adjusted   = 158024 × 0.99 × 0.97 = 158024 × 0.9603 = 151750.447 -> 151750
        // creditable = 151750 − 142000 = 9750 kg
        // avoided    = 9750 × 3.114 = 30361.5 -> 30361 kg CO2
        // fuel       = 9750 × 850000 / 1000 = 8,287,500 KRW
        // ets        = 30361 × 0.5 × 105000 / 1000 = 30361 × 52.5 = 1593952.5 -> 1,593,952
        // payable    = (8287500 + 1593952) × 0.7 = 9881452 × 0.7 = 6917016.4 -> 6,917,016
        let result = compute_saving(158_024, 142_000, &saving_params()).unwrap();
        assert_eq!(
            result,
            SavingResult {
                adjusted_baseline_kg: 151_750,
                creditable_saving_kg: 9_750,
                avoided_co2_kg: 30_361,
                fuel_saving_krw: 8_287_500,
                ets_saving_krw: 1_593_952,
                payable_krw: 6_917_016,
                emission_factor_x1000: 3114,
            }
        );
    }

    #[test]
    fn negative_saving_is_zero() {
        let result = compute_saving(158_024, 152_000, &saving_params()).unwrap();
        assert_eq!(result.adjusted_baseline_kg, 151_750);
        assert_eq!(result.creditable_saving_kg, 0);
        assert_eq!(result.avoided_co2_kg, 0);
        assert_eq!(result.fuel_saving_krw, 0);
        assert_eq!(result.ets_saving_krw, 0);
        assert_eq!(result.payable_krw, 0);
    }

    #[test]
    fn no_valid_day_yields_zero() {
        let totals = voyage_totals(&CURVE, &FILTER, &[report(1400, 240, 3000, 9)]).unwrap();
        assert_eq!(
            totals,
            VoyageTotals {
                valid_days: 0,
                excluded_days: 1,
                baseline_fuel_kg: 0,
                actual_fuel_kg: 0,
            }
        );
        let result = compute_saving(0, 0, &saving_params()).unwrap();
        assert_eq!(result.payable_krw, 0);
    }

    /// Five segments on a scrubber vessel: three eligible, one short, one
    /// with the scrubber off. Weather and speed do not exclude.
    fn scrubber_voyage() -> [NoonReport; 5] {
        [
            report(1300, 240, 3000, 2),                     // eligible: 30,000 kg
            report(1300, 240, 2900, 9),                     // eligible despite Beaufort 9: 29,000 kg
            report(1300, 120, 1500, 2),                     // excluded: 12.0 h < 23.0 h
            report(1300, 240, 2800, 3 | SCRUBBER_OFF_FLAG), // excluded: scrubber off
            report(0, 235, 3100, 1),                        // eligible despite speed 0: 31,000 kg
        ]
    }

    #[test]
    fn price_spread_matches_hand_calculation() {
        let totals = price_spread_totals(230, &scrubber_voyage()).unwrap();
        assert_eq!(
            totals,
            VoyageTotals {
                valid_days: 3,
                excluded_days: 2,
                baseline_fuel_kg: 0,
                actual_fuel_kg: 90_000,
            }
        );
        // VLSFO 1,062,286 KRW/t, HSFO 803,677 KRW/t, correction 5%, metering 1%.
        // substitute = 90000 × 1062286 × 0.95 / 1000 = 90,825,453 KRW (exact)
        // actual     = 90000 × 803677 / 1000 = 72,330,930 KRW (exact)
        // gross      = 90825453 − 72330930 = 18,494,523 KRW
        // saving     = 18494523 × 0.99 = 18309577.77 -> 18,309,577 KRW
        // payable    = 18309577 × 0.8 = 14647661.6 -> 14,647,661 KRW
        // creditable = 90000 × 0.99 = 89,100 kg
        let result =
            compute_price_spread_saving(90_000, 500, 100, 8_000, 1_062_286, 803_677).unwrap();
        assert_eq!(
            result,
            SavingResult {
                adjusted_baseline_kg: 0,
                creditable_saving_kg: 89_100,
                avoided_co2_kg: 0,
                fuel_saving_krw: 18_309_577,
                ets_saving_krw: 0,
                payable_krw: 14_647_661,
                emission_factor_x1000: 0,
            }
        );
    }

    #[test]
    fn price_spread_with_scrubber_off_throughout_is_zero() {
        let reports = [report(1300, 240, 3000, SCRUBBER_OFF_FLAG | 2); 4];
        let totals = price_spread_totals(230, &reports).unwrap();
        assert_eq!((totals.valid_days, totals.excluded_days), (0, 4));
        assert_eq!(totals.actual_fuel_kg, 0);
        let result = compute_price_spread_saving(0, 500, 100, 8_000, 1_062_286, 803_677).unwrap();
        assert_eq!(result.creditable_saving_kg, 0);
        assert_eq!(result.payable_krw, 0);
    }

    #[test]
    fn price_spread_inverted_or_closed_spread_is_zero() {
        // VLSFO × 0.95 = 1,009,171.7 KRW/t: an HSFO price above it leaves no saving.
        for hsfo in [1_009_172, 1_062_286, 2_000_000] {
            let result =
                compute_price_spread_saving(90_000, 500, 100, 8_000, 1_062_286, hsfo).unwrap();
            assert_eq!(result.creditable_saving_kg, 89_100);
            assert_eq!(result.fuel_saving_krw, 0);
            assert_eq!(result.payable_krw, 0);
        }
        // Just below the break-even price a saving remains:
        // (90,825,453 − 90000 × 1009171 / 1000) × 0.99 = 63 × 0.99 = 62.37 -> 62
        let result =
            compute_price_spread_saving(90_000, 500, 100, 8_000, 1_062_286, 1_009_171).unwrap();
        assert_eq!(result.fuel_saving_krw, 62);
        let zero = compute_price_spread_saving(90_000, 500, 100, 8_000, 0, 0).unwrap();
        assert_eq!(zero.payable_krw, 0);
    }

    #[test]
    fn price_spread_difference_is_floored_once() {
        // q = 7 kg, VLSFO 1,000,143 KRW/t, HSFO 999,857 KRW/t, no correction:
        //   substitute = 7 × 1000143 / 1000 = 7001.001
        //   actual     = 7 × 999857 / 1000  = 6998.999
        //   difference = 2.002 -> 2 KRW
        // Flooring each cost first would give 7001 − 6998 = 3 KRW.
        let result = compute_price_spread_saving(7, 0, 0, 10_000, 1_000_143, 999_857).unwrap();
        assert_eq!(result.fuel_saving_krw, 2);
        assert_eq!(result.payable_krw, 2);
        // An exact multiple is unaffected: 1000 kg × (1000143 − 999857) / 1000 = 286.
        let exact = compute_price_spread_saving(1_000, 0, 0, 10_000, 1_000_143, 999_857).unwrap();
        assert_eq!(exact.fuel_saving_krw, 286);
        // A difference below 1 KRW floors to zero: 1 kg × 286 / 1000 = 0.286.
        let small = compute_price_spread_saving(1, 0, 0, 10_000, 1_000_143, 999_857).unwrap();
        assert_eq!(small.fuel_saving_krw, 0);
    }

    #[test]
    fn price_spread_extreme_inputs_report_overflow() {
        let reports = [report(0, u8::MAX, u16::MAX, 0); 40];
        let totals = price_spread_totals(0, &reports).unwrap();
        assert_eq!(totals.actual_fuel_kg, 40 * 655_350);
        // 26,214,000 kg × u64::MAX KRW/t / 1000 exceeds u64.
        assert_eq!(
            compute_price_spread_saving(totals.actual_fuel_kg, 0, 0, 10_000, u64::MAX, 0),
            None
        );
        // The products themselves stay within u128.
        assert!(
            compute_price_spread_saving(totals.actual_fuel_kg, 0, 0, 10_000, u64::MAX, u64::MAX)
                .is_some()
        );
    }

    #[test]
    fn emission_factors() {
        assert_eq!(emission_factor_x1000(FuelGrade::Hfo), 3114);
        assert_eq!(emission_factor_x1000(FuelGrade::Lfo), 3151);
        assert_eq!(emission_factor_x1000(FuelGrade::MdoMgo), 3206);
        assert_eq!(emission_factor_x1000(FuelGrade::Lng), 2750);
    }

    #[test]
    fn eu_coverage_scales_ets_saving() {
        let mut p = saving_params();
        p.eu_coverage_bps = 0;
        assert_eq!(compute_saving(158_024, 142_000, &p).unwrap().ets_saving_krw, 0);
        p.eu_coverage_bps = 10_000;
        // 30361 × 105000 / 1000 = 3,187,905
        assert_eq!(
            compute_saving(158_024, 142_000, &p).unwrap().ets_saving_krw,
            3_187_905
        );
    }

    #[test]
    fn curve_validation() {
        assert!(curve_is_valid(&CURVE));
        assert!(!curve_is_valid(&BaselineCurve {
            step_centikn: 0,
            ..CURVE
        }));
        assert!(!curve_is_valid(&BaselineCurve {
            min_speed_centikn: 65_000,
            ..CURVE
        }));
        let mut flat = CURVE;
        flat.fuel_kg_per_day[5] = flat.fuel_kg_per_day[4];
        assert!(!curve_is_valid(&flat));
        let mut dip = CURVE;
        dip.fuel_kg_per_day[9] = dip.fuel_kg_per_day[8] - 1;
        assert!(!curve_is_valid(&dip));
    }

    #[test]
    fn split_matches_hand_calculation() {
        // fee       = 6917016 × 1% = 69170.16 -> 69170
        // net       = 6847846
        // reserve   = 6847846 × 10% = 684784.6 -> 684784 (room 800000)
        // rest      = 6163062
        // investors = 6163062 × 6000 / 9000 = 4108708
        // owner     = 6163062 − 4108708 = 2054354
        let split = split_payable(6_917_016, 100, 1_000, 6_000, 3_000, 800_000).unwrap();
        assert_eq!(
            split,
            Split {
                fee: 69_170,
                to_reserve: 684_784,
                to_investors: 4_108_708,
                to_owner: 2_054_354,
            }
        );
        assert_eq!(
            split.fee + split.to_reserve + split.to_investors + split.to_owner,
            6_917_016
        );
    }

    #[test]
    fn split_caps_reserve_at_remaining_room() {
        // room 115216: rest = 6847846 − 115216 = 6732630
        // investors = 6732630 × 2 / 3 = 4488420; owner = 2244210
        let split = split_payable(6_917_016, 100, 1_000, 6_000, 3_000, 115_216).unwrap();
        assert_eq!(split.to_reserve, 115_216);
        assert_eq!(split.to_investors, 4_488_420);
        assert_eq!(split.to_owner, 2_244_210);
        // room 0: rest = 6847846; investors = 4565230.67 -> 4565230; owner = 2282616
        let full = split_payable(6_917_016, 100, 1_000, 6_000, 3_000, 0).unwrap();
        assert_eq!(full.to_reserve, 0);
        assert_eq!(full.to_investors, 4_565_230);
        assert_eq!(full.to_owner, 2_282_616);
    }

    #[test]
    fn split_of_zero_is_zero() {
        let split = split_payable(0, 100, 1_000, 6_000, 3_000, 800_000).unwrap();
        assert_eq!(
            split,
            Split {
                fee: 0,
                to_reserve: 0,
                to_investors: 0,
                to_owner: 0
            }
        );
    }

    #[test]
    fn one_percent_tolerance() {
        assert!(within_one_percent(81_000, 81_000));
        assert!(within_one_percent(81_810, 81_000));
        assert!(within_one_percent(80_190, 81_000));
        assert!(!within_one_percent(81_811, 81_000));
        assert!(!within_one_percent(80_189, 81_000));
        assert!(within_one_percent(0, 0));
        assert!(!within_one_percent(1, 0));
    }

    #[test]
    fn extreme_inputs_do_not_overflow() {
        let mut fuel = [0u32; CURVE_POINTS];
        for (i, value) in fuel.iter_mut().enumerate() {
            *value = u32::MAX - (CURVE_POINTS - 1 - i) as u32;
        }
        let curve = BaselineCurve {
            min_speed_centikn: 0,
            step_centikn: 4369,
            fuel_kg_per_day: fuel,
            ..CURVE
        };
        let filter = DayFilter {
            max_beaufort: 12,
            min_hours_x10: 0,
        };
        let reports = [report(u16::MAX, u8::MAX, u16::MAX, 12); 40];
        let totals = voyage_totals(&curve, &filter, &reports).unwrap();
        assert_eq!(totals.valid_days, 40);
        // 4294967295 × 255 / 240 = 4563402750.9 per day; × 40 = 182536110037.5
        assert_eq!(totals.baseline_fuel_kg, 182_536_110_037);
        assert_eq!(totals.actual_fuel_kg, 40 * 655_350);
    }
}
