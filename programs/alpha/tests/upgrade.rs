//! Upgrade compatibility: accounts written by the previously deployed build
//! (`fixtures/alpha-v1.so`) must keep working after the program code is
//! replaced by the current build.

mod common;

use {alpha::state::*, common::*, solana_signer::Signer};

#[test]
fn accounts_created_before_upgrade_work_after_it() {
    // ---- before the upgrade: everything runs on the deployed build -------
    let mut env = Env::bare_with_program(legacy_token_program(), V1_PROGRAM);
    env.create_settlement_mint(false);
    for wallet in [
        env.admin.pubkey(),
        env.owner.pubkey(),
        env.recipient.pubkey(),
        env.charterer.pubkey(),
    ] {
        env.create_tkrw_account(&wallet);
    }
    env.mint_tkrw(&env.charterer.pubkey(), 100_000_000);
    let admin = env.admin.insecure_clone();
    env.initialize_config_as(&admin).unwrap();
    env.create_pool(pool_args()).unwrap();
    env.register_vessel(env.vessel_args()).unwrap();

    // The old build has no price spread method: zeroed curves are refused
    // and `device_kind` 3 is an uninterpreted code. A second vessel is
    // registered with that code and valid curves.
    let baseline_imo = env.imo;
    env.imo = baseline_imo + 1;
    assert_alpha_err(
        env.register_vessel(env.scrubber_vessel_args()),
        "InvalidBaselineCurve",
    );
    let mut args = env.scrubber_vessel_args();
    args.baseline = [LADEN_CURVE, BALLAST_CURVE];
    env.register_vessel(args).unwrap();
    assert_alpha_err(
        env.submit_voyage(voyage_args(1, scrubber_voyage())),
        "InvalidBeaufort",
    );
    env.imo = baseline_imo;

    let a = env.new_investor(1_000_000);
    let b = env.new_investor(1_000_000);
    let professional = env.new_professional(10_000_000);
    env.subscribe(&a, 50).unwrap();
    env.subscribe(&b, 30).unwrap();
    env.subscribe(&professional, 120).unwrap();
    env.activate_pool().unwrap();

    // Voyage 1 settled, voyage 2 verified, voyage 3 only submitted.
    for voyage_no in 1..=3 {
        env.submit_voyage(voyage_args(voyage_no, mixed_voyage())).unwrap();
    }
    env.verify_voyage(1).unwrap();
    env.settle_voyage(1).unwrap();
    env.verify_voyage(2).unwrap();
    // A claims before the upgrade; B and the professional holder do not.
    env.claim(&a).unwrap();
    // 200 units sold. Voyage 1: investors 4,108,708 → A 50/200 = 1,027,177.
    assert_eq!(env.investor_state(&a.pubkey()).claimed_krw, 1_027_177);

    let pool_before = env.svm.get_account(&env.pool()).unwrap().data;
    let vessel_before = env.svm.get_account(&env.vessel()).unwrap().data;
    let voyage_1_before = env.svm.get_account(&env.voyage(1)).unwrap().data;
    let voyage_2_before = env.svm.get_account(&env.voyage(2)).unwrap().data;
    let investor_b_before = env.svm.get_account(&env.investor(&b.pubkey())).unwrap().data;

    // ---- upgrade ----------------------------------------------------------
    assert_ne!(V1_PROGRAM, CURRENT_PROGRAM, "fixture must be the previous build");
    env.replace_program(CURRENT_PROGRAM);

    // The swap touches no state account.
    assert_eq!(env.svm.get_account(&env.pool()).unwrap().data, pool_before);
    assert_eq!(env.pool_state().vessel_count, 2);
    assert_eq!(env.svm.get_account(&env.vessel()).unwrap().data, vessel_before);
    assert_eq!(env.svm.get_account(&env.voyage(1)).unwrap().data, voyage_1_before);
    assert_eq!(env.svm.get_account(&env.voyage(2)).unwrap().data, voyage_2_before);
    assert_eq!(
        env.svm.get_account(&env.investor(&b.pubkey())).unwrap().data,
        investor_b_before
    );

    // ---- after the upgrade: the current build continues the same pool ------
    // Voyage 1 keeps its settled state.
    assert_alpha_err(env.settle_voyage(1), "AlreadySettled");

    // Voyage 2 was verified by the old build and is settled by the new one.
    // Reserve room is 800,000 − 684,784 = 115,216.
    env.settle_voyage(2).unwrap();
    let voyage = env.voyage_state(2);
    assert_eq!(voyage.status, VoyageStatus::Settled);
    assert_eq!(
        (voyage.fee_krw, voyage.reserve_krw, voyage.investors_krw, voyage.owner_krw),
        (69_170, 115_216, 4_488_420, 2_244_210)
    );

    // Voyage 3 was submitted to the old build and is verified by the new one
    // with the same result as before the upgrade.
    env.verify_voyage(3).unwrap();
    let voyage = env.voyage_state(3);
    assert_eq!((voyage.valid_days, voyage.excluded_days), (4, 4));
    assert_eq!(voyage.baseline_fuel_kg, 158_024);
    assert_eq!(voyage.adjusted_baseline_kg, 151_750);
    assert_eq!(voyage.actual_fuel_kg, 142_000);
    assert_eq!(voyage.creditable_saving_kg, 9_750);
    assert_eq!(voyage.avoided_co2_kg, 30_361);
    assert_eq!(voyage.fuel_saving_krw, 8_287_500);
    assert_eq!(voyage.ets_saving_krw, 1_593_952);
    assert_eq!(voyage.payable_krw, MIXED_PAYABLE_KRW);
    assert_eq!(voyage.emission_factor_x1000, 3114);
    // Reserve is full: investors 4,565,230, owner 2,282,616.
    env.settle_voyage(3).unwrap();
    let voyage = env.voyage_state(3);
    assert_eq!(
        (voyage.fee_krw, voyage.reserve_krw, voyage.investors_krw, voyage.owner_krw),
        (69_170, 0, 4_565_230, 2_282_616)
    );

    let vessel = env.vessel_state();
    assert_eq!(vessel.voyage_count, 3);
    assert_eq!(vessel.saved_fuel_kg, 3 * 9_750);
    assert_eq!(vessel.avoided_co2_kg, 3 * 30_361);
    assert_eq!(vessel.settled_krw, 3 * MIXED_PAYABLE_KRW);
    let pool = env.pool_state();
    assert_eq!(pool.total_distributed_krw, 4_108_708 + 4_488_420 + 4_565_230);

    // Claims span the upgrade. Total to investors 13,162,358 over 200 units:
    // A  50 units: 3,290,589.5 → 3,290,589 in total (1,027,177 claimed before)
    // B  30 units: 1,974,353.7 → 1,974,353
    // P 120 units: 7,897,414.8 → 7,897,414
    env.claim(&a).unwrap();
    env.claim(&b).unwrap();
    env.claim(&professional).unwrap();
    assert_eq!(env.investor_state(&a.pubkey()).claimed_krw, 3_290_589);
    assert_eq!(env.investor_state(&b.pubkey()).claimed_krw, 1_974_353);
    assert_eq!(env.investor_state(&professional.pubkey()).claimed_krw, 7_897_414);
    assert_eq!(env.token_balance(&env.vault()), 13_162_358 - 13_162_356);

    // Registry instructions and a new voyage on the old vessel.
    env.transfer_units(&professional, &b.pubkey(), 20).unwrap();
    assert_eq!(env.investor_state(&b.pubkey()).units, 50);
    env.reconcile_supply(200).unwrap();
    assert!(env.pool_state().supply_matches);
    env.submit_and_verify_mixed();
    assert_eq!(env.voyage_state(4).payable_krw, MIXED_PAYABLE_KRW);

    // The old vessel is still a baseline vessel: the scrubber flag is refused.
    let mut reports = mixed_voyage();
    reports[1].beaufort |= SCRUBBER_OFF_FLAG;
    assert_alpha_err(env.submit_voyage(voyage_args(5, reports)), "InvalidBeaufort");

    // The vessel registered with `device_kind` 3 now follows the price
    // spread method, which only the current build implements.
    env.imo = baseline_imo + 1;
    env.submit_voyage(voyage_args(1, scrubber_voyage())).unwrap();
    env.verify_with_fuel_prices(1, VLSFO_PRICE, HSFO_PRICE).unwrap();
    let voyage = env.voyage_state(1);
    assert_eq!((voyage.valid_days, voyage.excluded_days), (3, 2));
    assert_eq!(voyage.creditable_saving_kg, 89_100);
    assert_eq!(voyage.payable_krw, SCRUBBER_PAYABLE_KRW);
    assert_eq!(env.vessel_state().saved_fuel_kg, 0);
}
