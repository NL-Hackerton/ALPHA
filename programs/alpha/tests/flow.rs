//! End-to-end flow, formula results and supply reconciliation.

mod common;

use {
    alpha::state::*,
    anchor_spl::token_2022::spl_token_2022::state::AccountState,
    common::*,
    solana_signer::Signer,
};

/// Config → pool → vessel → two investors → subscribe → activate → voyage 1
/// (submit, verify, settle) → claim → transfer → voyage 2 → claims.
fn full_flow(token_program: anchor_lang::prelude::Pubkey) {
    let mut env = Env::with_pool(token_program);
    let pool = env.pool_state();
    assert_eq!(pool.investor_cap_krw, INVESTOR_CAP_KRW);
    assert_eq!(pool.status, PoolStatus::Subscribing);
    assert_eq!(pool.vessel_count, 1);

    let a = env.new_investor(1_000_000);
    let b = env.new_investor(1_000_000);
    let (a_key, b_key) = (a.pubkey(), b.pubkey());
    // DefaultAccountState keeps a freshly created holding account frozen.
    assert_eq!(
        env.token_account(&env.security_account(&a_key)).state,
        AccountState::Frozen
    );

    assert!(emitted_event(&env.subscribe(&a, 50).unwrap()));
    env.subscribe(&b, 30).unwrap();
    assert_eq!(env.tkrw_balance(&a_key), 500_000);
    assert_eq!(env.tkrw_balance(&b_key), 700_000);
    assert_eq!(env.token_balance(&env.subscription_vault()), 800_000);
    assert_eq!(env.token_balance(&env.security_account(&a_key)), 50);
    assert_eq!(env.token_balance(&env.security_account(&b_key)), 30);
    assert_eq!(
        env.token_account(&env.security_account(&a_key)).state,
        AccountState::Frozen
    );
    assert_eq!(env.security_supply(), 80);
    assert_eq!(env.investor_state(&a_key).subscribed_krw, 500_000);

    env.activate_pool().unwrap();
    assert_eq!(env.pool_state().status, PoolStatus::Active);
    assert_eq!(env.token_balance(&env.subscription_vault()), 0);
    assert_eq!(env.tkrw_balance(&env.recipient.pubkey()), 800_000);

    // Voyage 1: 6,917,016 → fee 69,170 / reserve 684,784 / investors
    // 4,108,708 / owner 2,054,354 (see `math.rs` tests).
    let charterer_before = env.tkrw_balance(&env.charterer.pubkey());
    let voyage_no = env.submit_and_verify_mixed();
    assert_eq!(voyage_no, 1);
    assert!(emitted_event(&env.settle_voyage(1).unwrap()));

    let voyage = env.voyage_state(1);
    assert_eq!(voyage.status, VoyageStatus::Settled);
    assert_eq!(
        (voyage.fee_krw, voyage.reserve_krw, voyage.investors_krw, voyage.owner_krw),
        (69_170, 684_784, 4_108_708, 2_054_354)
    );
    assert_eq!(env.tkrw_balance(&env.admin.pubkey()), 69_170);
    assert_eq!(env.token_balance(&env.reserve_vault()), 684_784);
    assert_eq!(env.token_balance(&env.vault()), 4_108_708);
    assert_eq!(env.tkrw_balance(&env.owner.pubkey()), 2_054_354);
    assert_eq!(
        charterer_before - env.tkrw_balance(&env.charterer.pubkey()),
        MIXED_PAYABLE_KRW
    );
    // 4,108,708 × 1e12 / 80 units
    assert_eq!(env.pool_state().acc_per_unit, 51_358_850_000_000_000);

    // A claims 50 × 51,358.85 = 2,567,942.5 → 2,567,942.
    env.claim(&a).unwrap();
    assert_eq!(env.tkrw_balance(&a_key), 500_000 + 2_567_942);
    assert_eq!(env.investor_state(&a_key).claimed_krw, 2_567_942);

    // A → B 10 units. B's accrual on 30 units (1,540,765.5 → 1,540,765) is
    // fixed into `claimable_krw` before its balance changes.
    env.transfer_units(&a, &b_key, 10).unwrap();
    assert_eq!(env.token_balance(&env.security_account(&a_key)), 40);
    assert_eq!(env.token_balance(&env.security_account(&b_key)), 40);
    for wallet in [&a_key, &b_key] {
        assert_eq!(
            env.token_account(&env.security_account(wallet)).state,
            AccountState::Frozen
        );
    }
    let b_state = env.investor_state(&b_key);
    assert_eq!((b_state.units, b_state.claimable_krw), (40, 1_540_765));
    assert_eq!(env.investor_state(&a_key).units, 40);
    assert_eq!(env.security_supply(), 80);

    // Voyage 2: reserve room is 800,000 − 684,784 = 115,216, so investors
    // receive 4,488,420 and the owner 2,244,210.
    env.submit_and_verify_mixed();
    env.settle_voyage(2).unwrap();
    let voyage = env.voyage_state(2);
    assert_eq!(
        (voyage.fee_krw, voyage.reserve_krw, voyage.investors_krw, voyage.owner_krw),
        (69_170, 115_216, 4_488_420, 2_244_210)
    );
    assert_eq!(env.token_balance(&env.reserve_vault()), RESERVE_TARGET_KRW);

    // Equal holdings (40 : 40) earn equal amounts from voyage 2:
    // 40 × 4,488,420 / 80 = 2,244,210 each.
    let a_before = env.tkrw_balance(&a_key);
    let b_before = env.tkrw_balance(&b_key);
    env.claim(&a).unwrap();
    env.claim(&b).unwrap();
    assert_eq!(env.tkrw_balance(&a_key) - a_before, 2_244_210);
    assert_eq!(env.tkrw_balance(&b_key) - b_before, 1_540_765 + 2_244_210);

    // Every tKRW paid by the charterer is in exactly one place.
    let fee = env.tkrw_balance(&env.admin.pubkey());
    let reserve = env.token_balance(&env.reserve_vault());
    let vault = env.token_balance(&env.vault());
    let owner = env.tkrw_balance(&env.owner.pubkey());
    let claimed =
        env.investor_state(&a_key).claimed_krw + env.investor_state(&b_key).claimed_krw;
    assert_eq!(fee, 138_340);
    assert_eq!(owner, 4_298_564);
    assert_eq!(claimed, 8_597_127);
    // 1 KRW of flooring dust stays in the vault.
    assert_eq!(vault, 1);
    assert_eq!(fee + reserve + vault + owner + claimed, 2 * MIXED_PAYABLE_KRW);

    let pool = env.pool_state();
    assert_eq!(pool.total_distributed_krw, 8_597_128);
    let vessel = env.vessel_state();
    assert_eq!(vessel.voyage_count, 2);
    assert_eq!(vessel.saved_fuel_kg, 2 * 9_750);
    assert_eq!(vessel.avoided_co2_kg, 2 * 30_361);
    assert_eq!(vessel.settled_krw, 2 * MIXED_PAYABLE_KRW);

    assert_alpha_err(env.claim(&a), "NothingToClaim");

    // The relayer paid every fee and rent; no role key ever held SOL.
    for key in [
        env.admin.pubkey(),
        env.manager.pubkey(),
        env.provider.pubkey(),
        env.verifier.pubkey(),
        env.charterer.pubkey(),
        env.owner.pubkey(),
        a_key,
        b_key,
    ] {
        assert_eq!(env.svm.get_balance(&key).unwrap_or(0), 0);
    }
}

#[test]
fn full_flow_with_legacy_settlement_token() {
    full_flow(legacy_token_program());
}

#[test]
fn full_flow_with_token_2022_settlement_token() {
    full_flow(token_2022_program());
}

#[test]
fn verify_stores_hand_calculated_results() {
    let mut env = Env::with_pool(legacy_token_program());
    env.submit_voyage(voyage_args(1, mixed_voyage())).unwrap();
    let submitted = env.voyage_state(1);
    assert_eq!(submitted.status, VoyageStatus::Submitted);
    assert_eq!(submitted.fuel_consumed_kg, 262_000);
    assert_eq!(submitted.hours_at_sea_x10, 1_795);
    assert_eq!(submitted.noon_reports, mixed_voyage());
    assert_eq!(submitted.report_hash, [7u8; 32]);

    assert!(emitted_event(&env.verify_voyage(1).unwrap()));
    let voyage = env.voyage_state(1);
    assert_eq!(voyage.status, VoyageStatus::Verified);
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
    assert_eq!(voyage.fuel_price_krw_per_tonne, FUEL_PRICE);
    assert_eq!(voyage.eua_price_krw_per_tonne, EUA_PRICE);
    assert_eq!(voyage.price_date, PRICE_DATE);
    assert_eq!(voyage.verified_by, env.verifier.pubkey());
}

#[test]
fn ballast_voyage_uses_ballast_curve() {
    let mut env = Env::with_pool(legacy_token_program());
    // Ballast grid: 13.0 kn 21,778, 13.5 kn 24,389, 14.0 kn 27,200 kg/day.
    // day 1: 14.00 kn, 24 h → 27,200
    // day 2: 13.20 kn, 24 h → 21,778 + 2,611 × 0.4 = 22,822.4
    // baseline   = 50,022.4 → 50,022
    // adjusted   = 50,022 × 0.9603 = 48,036.13 → 48,036
    // actual     = 24,000 + 20,500 = 44,500
    // creditable = 3,536 kg
    // avoided    = 3,536 × 3.114 = 11,011.10 → 11,011 kg CO2
    // fuel       = 3,536 × 850 = 3,005,600 KRW
    // ets        = 11,011 × 52.5 = 578,077.5 → 578,077 KRW
    // payable    = 3,583,677 × 0.7 = 2,508,573.9 → 2,508,573 KRW
    let mut args = voyage_args(
        1,
        vec![report(1400, 240, 2400, 3), report(1320, 240, 2050, 2)],
    );
    args.loading_condition = LoadingCondition::Ballast;
    env.submit_voyage(args).unwrap();
    env.verify_voyage(1).unwrap();
    let voyage = env.voyage_state(1);
    assert_eq!(voyage.loading_condition, LoadingCondition::Ballast);
    assert_eq!((voyage.valid_days, voyage.excluded_days), (2, 0));
    assert_eq!(voyage.baseline_fuel_kg, 50_022);
    assert_eq!(voyage.adjusted_baseline_kg, 48_036);
    assert_eq!(voyage.actual_fuel_kg, 44_500);
    assert_eq!(voyage.creditable_saving_kg, 3_536);
    assert_eq!(voyage.avoided_co2_kg, 11_011);
    assert_eq!(voyage.fuel_saving_krw, 3_005_600);
    assert_eq!(voyage.ets_saving_krw, 578_077);
    assert_eq!(voyage.payable_krw, 2_508_573);
}

#[test]
fn settle_requires_existing_owner_token_account() {
    let mut env = Env::new(legacy_token_program());
    // Vessel owner without a tKRW account.
    env.owner = solana_keypair::Keypair::new();
    env.create_pool(pool_args()).unwrap();
    env.register_vessel(env.vessel_args()).unwrap();
    let investor = env.new_investor(1_000_000);
    env.subscribe(&investor, 10).unwrap();
    env.activate_pool().unwrap();
    env.submit_and_verify_mixed();

    let failure = env.settle_voyage(1).expect_err("owner token account is missing");
    assert!(failure
        .meta
        .logs
        .iter()
        .any(|line| line.contains("owner_token") && line.contains("AccountNotInitialized")));

    env.create_tkrw_account(&env.owner.pubkey());
    env.settle_voyage(1).unwrap();
    assert_eq!(env.voyage_state(1).status, VoyageStatus::Settled);
}

#[test]
fn negative_saving_is_zero_and_still_settles() {
    let (mut env, a, _b) = Env::with_active_pool(legacy_token_program());
    // Baseline 32,000 kg; adjusted 32,000 × 0.9603 = 30,729 kg < actual 32,000 kg.
    env.submit_voyage(voyage_args(1, vec![report(1400, 240, 3200, 2)])).unwrap();
    env.verify_voyage(1).unwrap();
    let voyage = env.voyage_state(1);
    assert_eq!(voyage.valid_days, 1);
    assert_eq!(voyage.baseline_fuel_kg, 32_000);
    assert_eq!(voyage.adjusted_baseline_kg, 30_729);
    assert_eq!(voyage.actual_fuel_kg, 32_000);
    assert_eq!(voyage.creditable_saving_kg, 0);
    assert_eq!(voyage.avoided_co2_kg, 0);
    assert_eq!(voyage.fuel_saving_krw, 0);
    assert_eq!(voyage.ets_saving_krw, 0);
    assert_eq!(voyage.payable_krw, 0);

    let charterer_before = env.tkrw_balance(&env.charterer.pubkey());
    env.settle_voyage(1).unwrap();
    assert_eq!(env.voyage_state(1).status, VoyageStatus::Settled);
    assert_eq!(env.tkrw_balance(&env.charterer.pubkey()), charterer_before);
    assert_eq!(env.pool_state().acc_per_unit, 0);
    assert_alpha_err(env.claim(&a), "NothingToClaim");
}

#[test]
fn voyage_without_valid_days_verifies_with_zero_saving() {
    let mut env = Env::with_pool(legacy_token_program());
    let reports = vec![report(1400, 240, 3000, 8), report(1400, 100, 1200, 2)];
    env.submit_voyage(voyage_args(1, reports)).unwrap();
    env.verify_voyage(1).unwrap();
    let voyage = env.voyage_state(1);
    assert_eq!(voyage.status, VoyageStatus::Verified);
    assert_eq!((voyage.valid_days, voyage.excluded_days), (0, 2));
    assert_eq!(voyage.baseline_fuel_kg, 0);
    assert_eq!(voyage.actual_fuel_kg, 0);
    assert_eq!(voyage.payable_krw, 0);
}

#[test]
fn rejection_records_reason_code() {
    let mut env = Env::with_pool(legacy_token_program());
    env.submit_voyage(voyage_args(1, mixed_voyage())).unwrap();
    assert!(emitted_event(&env.reject_voyage(1, 42).unwrap()));
    let voyage = env.voyage_state(1);
    assert_eq!(voyage.status, VoyageStatus::Rejected);
    assert_eq!(voyage.reason_code, 42);
    assert_eq!(voyage.payable_krw, 0);
    assert_eq!(env.vessel_state().saved_fuel_kg, 0);
}

#[test]
fn reconcile_records_match_and_mismatch() {
    let (mut env, _a, _b) = Env::with_active_pool(legacy_token_program());
    assert!(!env.pool_state().supply_matches);

    assert!(emitted_event(&env.reconcile_supply(80).unwrap()));
    let pool = env.pool_state();
    assert!(pool.supply_matches);
    assert_eq!(pool.registry_supply, 80);

    env.reconcile_supply(79).unwrap();
    let pool = env.pool_state();
    assert!(!pool.supply_matches);
    assert_eq!(pool.registry_supply, 79);

    let outsider = env.new_wallet(0);
    assert_alpha_err(
        env.reconcile_supply_as(&outsider, 80),
        "UnauthorizedAccountManager",
    );
}

#[test]
fn forty_noon_reports_fit_in_one_transaction() {
    let mut env = Env::with_pool(legacy_token_program());
    let reports = vec![report(1400, 240, 2900, 3); MAX_NOON_REPORTS];
    let args = voyage_args(1, reports);
    let ix = env.submit_voyage_ix(&env.provider.pubkey(), args.clone());
    let tx = env.build_tx(&[ix], &[&env.provider]);
    // Wire size: compact signature count, signatures, message.
    let size = 1 + 64 * tx.signatures.len() + tx.message.serialize().len();
    println!("submit_voyage with {MAX_NOON_REPORTS} noon reports: {size} bytes");
    assert!(size <= 1232, "transaction is {size} bytes");

    env.submit_voyage(args).unwrap();
    assert_eq!(env.voyage_state(1).noon_reports.len(), MAX_NOON_REPORTS);
    let meta = env.verify_voyage(1).unwrap();
    println!("verify_voyage with {MAX_NOON_REPORTS} noon reports: {} CU", meta.compute_units_consumed);
    assert_eq!(env.voyage_state(1).valid_days, 40);
    // 40 × 32,000 kg baseline; 40 × 29,000 kg actual.
    assert_eq!(env.voyage_state(1).baseline_fuel_kg, 1_280_000);
    assert_eq!(env.voyage_state(1).actual_fuel_kg, 1_160_000);
}
