//! Price spread method: vessels with `device_kind = DEVICE_KIND_SCRUBBER`.

mod common;

use {
    alpha::{math, state::*},
    common::*,
    serde_json::Value,
    solana_signer::Signer,
};

fn uint(value: &Value, key: &str) -> u64 {
    value[key]
        .as_u64()
        .unwrap_or_else(|| panic!("`{key}` is not an unsigned integer"))
}

/// Pool with one scrubber vessel, investor A (50 units) and B (30 units),
/// activated.
fn active_scrubber_pool() -> (Env, solana_keypair::Keypair, solana_keypair::Keypair) {
    let mut env = Env::new(legacy_token_program());
    env.create_pool(pool_args()).unwrap();
    env.register_vessel(env.scrubber_vessel_args()).unwrap();
    let a = env.new_investor(1_000_000);
    let b = env.new_investor(1_000_000);
    env.subscribe(&a, 50).unwrap();
    env.subscribe(&b, 30).unwrap();
    env.activate_pool().unwrap();
    (env, a, b)
}

/// The reference implementation `computePriceSpreadSavings` produced
/// `expected` in the fixture; the program must store the same values.
#[test]
fn on_chain_results_equal_reference_vectors() {
    let fixture: Value =
        serde_json::from_str(include_str!("fixtures/price_spread_vectors.json")).unwrap();
    let cases = fixture["cases"].as_array().unwrap();
    assert_eq!(cases.len(), 7);

    let mut env = Env::new(legacy_token_program());
    env.create_pool(pool_args()).unwrap();

    for (index, case) in cases.iter().enumerate() {
        let name = case["name"].as_str().unwrap();
        let vessel = &case["vessel"];
        env.imo = IMO + 1 + index as u32;
        let mut args = env.scrubber_vessel_args();
        args.baseline[DAILY_MAX_CURVE].fuel_kg_per_day[DAILY_MAX_POINT] =
            uint(vessel, "daily_max_fuel_kg") as u32;
        args.min_hours_x10 = uint(vessel, "min_hours_x10") as u8;
        args.bau_bps = uint(vessel, "bau_bps") as u16;
        args.uncertainty_bps = uint(vessel, "uncertainty_bps") as u16;
        args.charterer_share_bps = uint(vessel, "charterer_share_bps") as u16;
        env.register_vessel(args).unwrap();

        let reports = case["noon_reports"]
            .as_array()
            .unwrap()
            .iter()
            .map(|r| NoonReport {
                speed_centikn: uint(r, "speed_centikn") as u16,
                hours_x10: uint(r, "hours_x10") as u8,
                fuel_10kg: uint(r, "fuel_10kg") as u16,
                beaufort: uint(r, "beaufort") as u8,
            })
            .collect();
        env.submit_voyage(voyage_args(1, reports))
            .unwrap_or_else(|e| panic!("{name} submit: {}", e.meta.logs.join("\n")));
        env.verify_with_fuel_prices(
            1,
            uint(case, "vlsfo_price_krw_per_tonne"),
            uint(case, "hsfo_price_krw_per_tonne"),
        )
            .unwrap_or_else(|e| panic!("{name} verify: {}", e.meta.logs.join("\n")));

        let want = &case["expected"];
        let got = env.voyage_state(1);
        let pairs = [
            ("valid_days", got.valid_days as u64),
            ("excluded_days", got.excluded_days as u64),
            ("baseline_fuel_kg", got.baseline_fuel_kg),
            ("adjusted_baseline_kg", got.adjusted_baseline_kg),
            ("actual_fuel_kg", got.actual_fuel_kg),
            ("creditable_saving_kg", got.creditable_saving_kg),
            ("avoided_co2_kg", got.avoided_co2_kg),
            ("fuel_saving_krw", got.fuel_saving_krw),
            ("ets_saving_krw", got.ets_saving_krw),
            ("payable_krw", got.payable_krw),
            ("emission_factor_x1000", got.emission_factor_x1000 as u64),
            ("fuel_price_krw_per_tonne", got.fuel_price_krw_per_tonne),
            ("eua_price_krw_per_tonne", got.eua_price_krw_per_tonne),
        ];
        for (field, value) in pairs {
            assert_eq!(value, uint(want, field), "{name}: {field}");
        }
    }
}

#[test]
fn scrubber_voyage_verifies_settles_and_distributes() {
    let (mut env, a, b) = active_scrubber_pool();
    env.submit_voyage(voyage_args(1, scrubber_voyage())).unwrap();
    assert!(emitted_event(
        &env.verify_with_fuel_prices(1, VLSFO_PRICE, HSFO_PRICE).unwrap()
    ));

    // Q 90,000 kg: substitute 90,825,453 − actual 72,330,930 = 18,494,523;
    // × 0.99 = 18,309,577 KRW; payable 14,647,661 KRW (see `math.rs`).
    let voyage = env.voyage_state(1);
    assert_eq!(voyage.status, VoyageStatus::Verified);
    assert_eq!((voyage.valid_days, voyage.excluded_days), (3, 2));
    assert_eq!(voyage.baseline_fuel_kg, 0);
    assert_eq!(voyage.adjusted_baseline_kg, 0);
    assert_eq!(voyage.actual_fuel_kg, 90_000);
    assert_eq!(voyage.creditable_saving_kg, 89_100);
    assert_eq!(voyage.avoided_co2_kg, 0);
    assert_eq!(voyage.fuel_saving_krw, 18_309_577);
    assert_eq!(voyage.ets_saving_krw, 0);
    assert_eq!(voyage.payable_krw, SCRUBBER_PAYABLE_KRW);
    assert_eq!(voyage.emission_factor_x1000, 0);
    // Both prices are recorded, so the two costs can be recomputed.
    assert_eq!(voyage.fuel_price_krw_per_tonne, VLSFO_PRICE);
    assert_eq!(voyage.eua_price_krw_per_tonne, HSFO_PRICE);

    // Settlement is the same split as for a baseline voyage:
    // fee 1% = 146,476; net 14,501,185; reserve min(1,450,118, 800,000);
    // rest 13,701,185; investors 2/3 = 9,134,123; owner 4,567,062.
    let split = math::split_payable(SCRUBBER_PAYABLE_KRW, FEE_BPS, 1_000, 6_000, 3_000, RESERVE_TARGET_KRW)
        .unwrap();
    assert_eq!(
        (split.fee, split.to_reserve, split.to_investors, split.to_owner),
        (146_476, 800_000, 9_134_123, 4_567_062)
    );
    let charterer_before = env.tkrw_balance(&env.charterer.pubkey());
    assert!(emitted_event(&env.settle_voyage(1).unwrap()));
    let voyage = env.voyage_state(1);
    assert_eq!(voyage.status, VoyageStatus::Settled);
    assert_eq!(
        (voyage.fee_krw, voyage.reserve_krw, voyage.investors_krw, voyage.owner_krw),
        (split.fee, split.to_reserve, split.to_investors, split.to_owner)
    );
    assert_eq!(
        charterer_before - env.tkrw_balance(&env.charterer.pubkey()),
        SCRUBBER_PAYABLE_KRW
    );
    assert_eq!(env.tkrw_balance(&env.admin.pubkey()), 146_476);
    assert_eq!(env.token_balance(&env.reserve_vault()), 800_000);
    assert_eq!(env.token_balance(&env.vault()), 9_134_123);
    assert_eq!(env.tkrw_balance(&env.owner.pubkey()), 4_567_062);

    // The money total grows; the fuel and CO2 totals do not.
    let vessel = env.vessel_state();
    assert_eq!(vessel.settled_krw, SCRUBBER_PAYABLE_KRW);
    assert_eq!(vessel.saved_fuel_kg, 0);
    assert_eq!(vessel.avoided_co2_kg, 0);

    // 9,134,123 / 80 units: A 50 × 114,176.5375 = 5,708,826.9 → 5,708,826;
    // B 30 × 114,176.5375 = 3,425,296.1 → 3,425,296.
    let a_before = env.tkrw_balance(&a.pubkey());
    let b_before = env.tkrw_balance(&b.pubkey());
    env.claim(&a).unwrap();
    env.claim(&b).unwrap();
    assert_eq!(env.tkrw_balance(&a.pubkey()) - a_before, 5_708_826);
    assert_eq!(env.tkrw_balance(&b.pubkey()) - b_before, 3_425_296);
    assert_eq!(env.token_balance(&env.vault()), 1);

    assert_alpha_err(env.settle_voyage(1), "AlreadySettled");
    env.transfer_units(&a, &b.pubkey(), 10).unwrap();
    env.reconcile_supply(80).unwrap();
    assert!(env.pool_state().supply_matches);
}

#[test]
fn scrubber_off_throughout_pays_nothing() {
    let (mut env, a, _b) = active_scrubber_pool();
    let reports = vec![
        report(1300, 240, 3000, 2 | SCRUBBER_OFF_FLAG),
        report(1280, 240, 2950, SCRUBBER_OFF_FLAG),
        report(1310, 236, 2990, 12 | SCRUBBER_OFF_FLAG),
    ];
    env.submit_voyage(voyage_args(1, reports.clone())).unwrap();
    // The flag is stored as submitted.
    assert_eq!(env.voyage_state(1).noon_reports, reports);
    env.verify_with_fuel_prices(1, VLSFO_PRICE, HSFO_PRICE).unwrap();

    let voyage = env.voyage_state(1);
    assert_eq!(voyage.status, VoyageStatus::Verified);
    assert_eq!((voyage.valid_days, voyage.excluded_days), (0, 3));
    assert_eq!(voyage.actual_fuel_kg, 0);
    assert_eq!(voyage.creditable_saving_kg, 0);
    assert_eq!(voyage.fuel_saving_krw, 0);
    assert_eq!(voyage.payable_krw, 0);

    let charterer_before = env.tkrw_balance(&env.charterer.pubkey());
    env.settle_voyage(1).unwrap();
    assert_eq!(env.voyage_state(1).status, VoyageStatus::Settled);
    assert_eq!(env.tkrw_balance(&env.charterer.pubkey()), charterer_before);
    assert_alpha_err(env.claim(&a), "NothingToClaim");
}

#[test]
fn scrubber_vessel_is_exempt_from_baseline_checks() {
    let mut env = Env::new(legacy_token_program());
    env.create_pool(pool_args()).unwrap();

    // Curves that are zero apart from the daily maximum slot, with R² 0,
    // would be InvalidBaselineCurve and BaselineFitTooWeak on a baseline vessel.
    let mut baseline_args = env.scrubber_vessel_args();
    baseline_args.device_kind = 0;
    assert_alpha_err(env.register_vessel(baseline_args), "InvalidBaselineCurve");
    env.register_vessel(env.scrubber_vessel_args()).unwrap();
    assert_eq!(env.vessel_state().device_kind, DEVICE_KIND_SCRUBBER);

    // The parameter ranges shared by both methods still apply.
    env.imo += 1;
    let mut args = env.scrubber_vessel_args();
    args.bau_bps = 10_001;
    assert_alpha_err(env.register_vessel(args), "InvalidParameter");
    env.imo -= 1;

    // The Beaufort number under the flag is still limited to 12.
    assert_alpha_err(
        env.submit_voyage(voyage_args(
            1,
            vec![report(1300, 240, 3000, 13 | SCRUBBER_OFF_FLAG)],
        )),
        "InvalidBeaufort",
    );
    assert_alpha_err(
        env.submit_voyage(voyage_args(1, vec![report(1300, 240, 3000, 13)])),
        "InvalidBeaufort",
    );

    // Beaufort 12, a speed of 0 and a speed of 655.35 kn exclude nothing:
    // `max_beaufort` is 0 and the curves are empty on this vessel.
    env.submit_voyage(voyage_args(
        1,
        vec![
            report(0, 240, 1000, 12),
            report(u16::MAX, 240, 1000, 0),
            report(1300, 229, 1000, 0),
        ],
    ))
    .unwrap();
    // An inverted spread is accepted and pays nothing (a baseline vessel
    // rejects a zero fuel price; here even zero prices verify).
    env.verify_with_fuel_prices(1, HSFO_PRICE, VLSFO_PRICE).unwrap();
    let voyage = env.voyage_state(1);
    assert_eq!((voyage.valid_days, voyage.excluded_days), (2, 1));
    assert_eq!(voyage.actual_fuel_kg, 20_000);
    assert_eq!(voyage.creditable_saving_kg, 19_800); // 20,000 × 0.99
    assert_eq!(voyage.fuel_saving_krw, 0);
    assert_eq!(voyage.payable_krw, 0);

    // Both prices must be positive.
    env.submit_voyage(voyage_args(2, vec![report(1300, 240, 1000, 0)])).unwrap();
    assert_alpha_err(env.verify_with_fuel_prices(2, 0, HSFO_PRICE), "InvalidPrice");
    assert_alpha_err(env.verify_with_fuel_prices(2, VLSFO_PRICE, 0), "InvalidPrice");
    assert_alpha_err(env.verify_with_fuel_prices(2, 0, 0), "InvalidPrice");
    assert_eq!(env.voyage_state(2).status, VoyageStatus::Submitted);
    // Equal prices: the correction alone makes the spread negative.
    env.verify_with_fuel_prices(2, VLSFO_PRICE, VLSFO_PRICE).unwrap();
    assert_eq!(env.voyage_state(2).payable_krw, 0);
}

#[test]
fn baseline_vessel_rejects_scrubber_flag_and_keeps_its_checks() {
    let mut env = Env::with_pool(legacy_token_program());
    assert_ne!(env.vessel_state().device_kind, DEVICE_KIND_SCRUBBER);

    let mut reports = mixed_voyage();
    reports[0].beaufort |= SCRUBBER_OFF_FLAG;
    assert_alpha_err(env.submit_voyage(voyage_args(1, reports)), "InvalidBeaufort");
    assert_eq!(env.vessel_state().voyage_count, 0);

    // The price spread input checks do not apply: a baseline voyage may
    // report hours beyond its departure-arrival span, exactly as before
    // (`data_crosscheck` covers baseline voyages on other fuel grades).
    let mut args = voyage_args(1, mixed_voyage());
    args.arrival_ts = args.departure_ts + 1;
    env.submit_voyage(args).unwrap();
    assert_alpha_err(env.verify_with_fuel_prices(1, 0, HSFO_PRICE), "InvalidPrice");
    // Unchanged baseline result for the same inputs as before the upgrade.
    env.verify_voyage(1).unwrap();
    let voyage = env.voyage_state(1);
    assert_eq!((voyage.valid_days, voyage.excluded_days), (4, 4));
    assert_eq!(voyage.baseline_fuel_kg, 158_024);
    assert_eq!(voyage.payable_krw, MIXED_PAYABLE_KRW);
    assert_eq!(env.vessel_state().saved_fuel_kg, 9_750);
}

/// Both methods in one pool share the vault and the per-unit accumulator.
#[test]
fn baseline_and_scrubber_vessels_share_a_pool() {
    let mut env = Env::with_pool(legacy_token_program());
    let baseline_imo = env.imo;
    let scrubber_imo = baseline_imo + 1;
    env.imo = scrubber_imo;
    env.register_vessel(env.scrubber_vessel_args()).unwrap();
    let a = env.new_investor(1_000_000);
    env.subscribe(&a, 50).unwrap();
    env.activate_pool().unwrap();

    env.submit_voyage(voyage_args(1, scrubber_voyage())).unwrap();
    env.verify_with_fuel_prices(1, VLSFO_PRICE, HSFO_PRICE).unwrap();
    env.settle_voyage(1).unwrap();

    env.imo = baseline_imo;
    env.submit_and_verify_mixed();
    env.settle_voyage(1).unwrap();
    assert_eq!(env.voyage_state(1).payable_krw, MIXED_PAYABLE_KRW);
    assert_eq!(env.vessel_state().saved_fuel_kg, 9_750);

    // Scrubber voyage: investors 9,134,123. Baseline voyage: reserve is
    // full, so rest = 6,847,846 and investors 4,565,230.
    assert_eq!(env.pool_state().total_distributed_krw, 9_134_123 + 4_565_230);
    env.claim(&a).unwrap();
    // One holder of all 50 units; both per-unit increments are exact.
    assert_eq!(env.investor_state(&a.pubkey()).claimed_krw, 13_699_353);
    assert_eq!(env.pool_state().vessel_count, 2);
}

#[test]
fn register_validates_device_kind_and_daily_maximum() {
    let mut env = Env::new(legacy_token_program());
    env.create_pool(pool_args()).unwrap();

    for device_kind in [4u8, 5, 255] {
        let mut args = env.vessel_args();
        args.device_kind = device_kind;
        assert_alpha_err(env.register_vessel(args), "InvalidParameter");
    }

    // A scrubber vessel must register a positive daily maximum.
    let mut args = env.scrubber_vessel_args();
    args.baseline[DAILY_MAX_CURVE].fuel_kg_per_day[DAILY_MAX_POINT] = 0;
    assert_alpha_err(env.register_vessel(args), "InvalidParameter");

    env.register_vessel(env.scrubber_vessel_args()).unwrap();
    assert_eq!(env.vessel_state().daily_max_fuel_kg(), SCRUBBER_DAILY_MAX_KG);
    assert_eq!(env.pool_state().vessel_count, 1);

    // Device kinds 0..=2 remain baseline vessels.
    for device_kind in 0u8..=2 {
        env.imo += 1;
        let mut args = env.vessel_args();
        args.device_kind = device_kind;
        env.register_vessel(args).unwrap();
    }
}

#[test]
fn submit_rejects_fuel_above_daily_maximum() {
    let mut env = Env::new(legacy_token_program());
    env.create_pool(pool_args()).unwrap();
    env.register_vessel(env.scrubber_vessel_args()).unwrap();

    // 40,000 kg/day: a 24 h segment may report at most 40,000 kg.
    assert_alpha_err(
        env.submit_voyage(voyage_args(1, vec![report(1300, 240, 4001, 2)])),
        "FuelExceedsDailyMax",
    );
    // A 12 h segment at most 20,000 kg; a 23.9 h segment at most 39,833 kg.
    assert_alpha_err(
        env.submit_voyage(voyage_args(1, vec![report(1300, 120, 2001, 2)])),
        "FuelExceedsDailyMax",
    );
    assert_alpha_err(
        env.submit_voyage(voyage_args(1, vec![report(1300, 239, 3984, 2)])),
        "FuelExceedsDailyMax",
    );
    // The bound is physical and also covers segments with the scrubber off
    // and segments without hours.
    assert_alpha_err(
        env.submit_voyage(voyage_args(
            1,
            vec![report(1300, 240, 4001, SCRUBBER_OFF_FLAG)],
        )),
        "FuelExceedsDailyMax",
    );
    assert_alpha_err(
        env.submit_voyage(voyage_args(
            1,
            vec![report(1300, 240, 3000, 0), report(1300, 0, 1, 0)],
        )),
        "FuelExceedsDailyMax",
    );
    assert_eq!(env.vessel_state().voyage_count, 0);

    // Exactly at the bound on every segment.
    env.submit_voyage(voyage_args(
        1,
        vec![
            report(1300, 240, 4000, 2),
            report(1300, 120, 2000, 2),
            report(1300, 239, 3983, 2),
            report(1300, 0, 0, 2),
        ],
    ))
    .unwrap();
}

#[test]
fn submit_validates_fuel_grade_and_hours_against_duration() {
    let mut env = Env::new(legacy_token_program());
    env.create_pool(pool_args()).unwrap();
    env.register_vessel(env.scrubber_vessel_args()).unwrap();

    for grade in [FuelGrade::Lfo, FuelGrade::MdoMgo, FuelGrade::Lng] {
        let mut args = voyage_args(1, scrubber_voyage());
        args.fuel_grade = grade;
        assert_alpha_err(env.submit_voyage(args), "InvalidFuelGrade");
    }

    // 1,075 × 0.1 h reported. A voyage of 1,064 × 0.1 h is 1.03% shorter.
    let mut args = voyage_args(1, scrubber_voyage());
    assert_eq!(args.hours_at_sea_x10, 1_075);
    args.arrival_ts = args.departure_ts + 1_064 * 360;
    assert_alpha_err(env.submit_voyage(args), "ReportMismatch");

    // Within the 1% rounding tolerance: 1,075 ≤ 1,065 × 1.01 = 1,075.65.
    let mut args = voyage_args(1, scrubber_voyage());
    args.arrival_ts = args.departure_ts + 1_065 * 360;
    env.submit_voyage(args).unwrap();

    // Port time makes the voyage longer than the hours at sea.
    let mut args = voyage_args(2, scrubber_voyage());
    args.arrival_ts += 86_400;
    env.submit_voyage(args).unwrap();
}

/// A scrubber vessel registered before the daily maximum existed has zeroed
/// curves. It keeps working without the per-segment bound.
#[test]
fn scrubber_vessel_without_daily_maximum_is_not_bounded() {
    let (mut env, _a, _b) = active_scrubber_pool();
    env.clear_vessel_baseline();
    assert_eq!(env.vessel_state().daily_max_fuel_kg(), 0);

    // 60,000 kg in 24 h is above the 40,000 kg/day the helper registers.
    let reports = vec![report(1300, 240, 6000, 2), report(1300, 240, 3000, 2)];
    env.submit_voyage(voyage_args(1, reports)).unwrap();
    env.verify_with_fuel_prices(1, VLSFO_PRICE, HSFO_PRICE).unwrap();
    let voyage = env.voyage_state(1);
    assert_eq!(voyage.valid_days, 2);
    assert_eq!(voyage.actual_fuel_kg, 90_000);
    assert_eq!(voyage.fuel_saving_krw, 18_309_577);
    assert_eq!(voyage.payable_krw, SCRUBBER_PAYABLE_KRW);
    env.settle_voyage(1).unwrap();
    assert_eq!(env.voyage_state(1).status, VoyageStatus::Settled);

    // The other input checks still apply to it.
    let mut args = voyage_args(2, scrubber_voyage());
    args.fuel_grade = FuelGrade::Lfo;
    assert_alpha_err(env.submit_voyage(args), "InvalidFuelGrade");
}
