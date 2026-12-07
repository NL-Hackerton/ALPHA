//! Every rejection path listed in docs/PROGRAM.md plus the input validations.

mod common;

use {alpha::state::*, common::*, solana_signer::Signer};

#[test]
fn subscribe_rejects_ineligible_investor() {
    let mut env = Env::with_pool(legacy_token_program());

    // Never approved: the Investor account does not exist.
    let stranger = env.new_wallet(1_000_000);
    let failure = env.subscribe(&stranger, 1).expect_err("unapproved wallet");
    assert!(failure
        .meta
        .logs
        .iter()
        .any(|line| line.contains("AccountNotInitialized")));

    // Approved, then eligibility withdrawn by the account manager.
    let revoked = env.new_investor(1_000_000);
    env.approve_investor(&revoked.pubkey(), false).unwrap();
    assert_alpha_err(env.subscribe(&revoked, 1), "NotEligible");
    assert_eq!(env.pool_state().sold_units, 0);
}

#[test]
fn subscribe_rejects_amount_over_investor_cap() {
    let mut env = Env::with_pool(legacy_token_program());
    let investor = env.new_investor(2_000_000);
    // Cap is 500,000 KRW = 50 units.
    assert_alpha_err(env.subscribe(&investor, 51), "InvestorCapExceeded");
    env.subscribe(&investor, 50).unwrap();
    assert_alpha_err(env.subscribe(&investor, 1), "InvestorCapExceeded");
    assert_eq!(env.investor_state(&investor.pubkey()).units, 50);
}

#[test]
fn subscribe_rejects_units_over_target() {
    let mut env = Env::with_pool(legacy_token_program());
    let investor = env.new_investor(20_000_000);
    // The target check precedes the cap check.
    assert_alpha_err(env.subscribe(&investor, TARGET_UNITS + 1), "PoolFull");
    assert_alpha_err(env.subscribe(&investor, 0), "InvalidAmount");
}

#[test]
fn subscribe_rejects_after_activation() {
    let (mut env, _a, _b) = Env::with_active_pool(legacy_token_program());
    let late = env.new_investor(1_000_000);
    assert_alpha_err(env.subscribe(&late, 1), "PoolNotOpen");
    assert_alpha_err(env.activate_pool(), "PoolNotOpen");
    let mut args = env.vessel_args();
    args.imo += 1;
    assert_alpha_err(env.register_vessel(args), "PoolNotOpen");
}

#[test]
fn activate_requires_sold_units() {
    let mut env = Env::with_pool(legacy_token_program());
    assert_alpha_err(env.activate_pool(), "NothingSold");
}

#[test]
fn settle_rejects_unverified_and_duplicate() {
    let (mut env, _a, _b) = Env::with_active_pool(legacy_token_program());

    env.submit_voyage(voyage_args(1, mixed_voyage())).unwrap();
    assert_alpha_err(env.settle_voyage(1), "VoyageNotVerified");

    env.verify_voyage(1).unwrap();
    env.settle_voyage(1).unwrap();
    assert_alpha_err(env.settle_voyage(1), "AlreadySettled");
    assert_alpha_err(env.verify_voyage(1), "InvalidVoyageStatus");
    assert_eq!(env.vessel_state().settled_krw, MIXED_PAYABLE_KRW);

    env.submit_voyage(voyage_args(2, mixed_voyage())).unwrap();
    env.reject_voyage(2, 7).unwrap();
    assert_alpha_err(env.settle_voyage(2), "VoyageNotVerified");
}

#[test]
fn settle_requires_active_pool() {
    let mut env = Env::with_pool(legacy_token_program());
    env.submit_and_verify_mixed();
    assert_alpha_err(env.settle_voyage(1), "PoolNotActive");
}

#[test]
fn role_keys_are_enforced() {
    let (mut env, _a, _b) = Env::with_active_pool(legacy_token_program());
    let outsider = env.new_wallet(50_000_000);

    assert_alpha_err(
        env.submit_voyage_as(&outsider, voyage_args(1, mixed_voyage())),
        "UnauthorizedProvider",
    );
    env.submit_voyage(voyage_args(1, mixed_voyage())).unwrap();

    assert_alpha_err(
        env.verify_voyage_as(&outsider, 1, true, 0),
        "UnauthorizedVerifier",
    );
    // A registered role key of another role is not accepted either.
    let provider = env.provider.insecure_clone();
    assert_alpha_err(
        env.verify_voyage_as(&provider, 1, true, 0),
        "UnauthorizedVerifier",
    );
    env.verify_voyage(1).unwrap();

    assert_alpha_err(env.settle_voyage_as(&outsider, 1), "UnauthorizedCharterer");
    assert_eq!(env.voyage_state(1).status, VoyageStatus::Verified);

    let wallet = env.new_wallet(0);
    assert_alpha_err(
        env.approve_investor_as(&outsider, &wallet.pubkey(), true),
        "UnauthorizedAccountManager",
    );
}

#[test]
fn subscribe_and_transfer_require_account_manager() {
    let mut env = Env::with_pool(legacy_token_program());
    let a = env.new_investor(1_000_000);
    let b = env.new_investor(1_000_000);
    let outsider = env.new_wallet(0);

    assert_alpha_err(
        env.subscribe_as(&outsider, &a, 10),
        "UnauthorizedAccountManager",
    );
    // The investor cannot stand in for the account manager.
    assert_alpha_err(env.subscribe_as(&a, &a, 10), "UnauthorizedAccountManager");
    env.subscribe(&a, 10).unwrap();

    assert_alpha_err(
        env.transfer_units_as(&outsider, &a, &b.pubkey(), 1),
        "UnauthorizedAccountManager",
    );
    env.transfer_units(&a, &b.pubkey(), 1).unwrap();
    assert_eq!(env.investor_state(&b.pubkey()).units, 1);
}

#[test]
fn admin_instructions_reject_other_signers() {
    let mut env = Env::new(legacy_token_program());
    let outsider = env.new_wallet(0);
    let ix = env.create_pool_ix(&outsider.pubkey(), pool_args());
    assert_alpha_err(env.send(&[ix], &[&outsider]), "UnauthorizedAdmin");
}

#[test]
fn submit_rejects_mismatched_totals() {
    let mut env = Env::with_pool(legacy_token_program());

    // Noon report fuel sums to 262,000 kg; 1% tolerance is ±2,650 kg of the
    // declared 265,000 kg.
    let mut args = voyage_args(1, mixed_voyage());
    args.fuel_consumed_kg = 265_000;
    assert_alpha_err(env.submit_voyage(args), "ReportMismatch");

    // Hours sum to 1,795; declared 1,900 is 5.5% off.
    let mut args = voyage_args(1, mixed_voyage());
    args.hours_at_sea_x10 = 1_900;
    assert_alpha_err(env.submit_voyage(args), "ReportMismatch");

    // Within 1% on both totals.
    let mut args = voyage_args(1, mixed_voyage());
    args.fuel_consumed_kg = 263_500;
    args.hours_at_sea_x10 = 1_800;
    env.submit_voyage(args).unwrap();
}

#[test]
fn submit_validates_inputs() {
    let mut env = Env::with_pool(legacy_token_program());

    assert_alpha_err(
        env.submit_voyage(voyage_args(2, mixed_voyage())),
        "InvalidVoyageNumber",
    );
    assert_alpha_err(env.submit_voyage(voyage_args(1, vec![])), "InvalidReportCount");
    assert_alpha_err(
        env.submit_voyage(voyage_args(
            1,
            vec![report(1400, 240, 2900, 3); MAX_NOON_REPORTS + 1],
        )),
        "InvalidReportCount",
    );

    let mut args = voyage_args(1, mixed_voyage());
    args.arrival_ts = args.departure_ts;
    assert_alpha_err(env.submit_voyage(args), "InvalidTimeRange");

    let mut args = voyage_args(1, mixed_voyage());
    args.eu_coverage_bps = 2_500;
    assert_alpha_err(env.submit_voyage(args), "InvalidCoverage");

    let mut reports = mixed_voyage();
    reports[0].beaufort = 13;
    assert_alpha_err(env.submit_voyage(voyage_args(1, reports)), "InvalidBeaufort");

    let mut reports = mixed_voyage();
    reports[0].beaufort = 12;
    env.submit_voyage(voyage_args(1, reports)).unwrap();
    assert_eq!(env.vessel_state().voyage_count, 1);
}

#[test]
fn transfer_rejects_ineligible_receiver() {
    let (mut env, a, _b) = Env::with_active_pool(legacy_token_program());
    let revoked = env.new_investor(0);
    env.approve_investor(&revoked.pubkey(), false).unwrap();
    assert_alpha_err(
        env.transfer_units(&a, &revoked.pubkey(), 5),
        "NotEligible",
    );

    // A wallet without an Investor account cannot be named as receiver.
    let stranger = env.new_wallet(0);
    assert!(env.transfer_units(&a, &stranger.pubkey(), 5).is_err());
    assert_eq!(env.investor_state(&a.pubkey()).units, 50);
    assert_eq!(env.token_balance(&env.security_account(&a.pubkey())), 50);
}

#[test]
fn transfer_rejects_receiver_over_cap() {
    let (mut env, a, b) = Env::with_active_pool(legacy_token_program());
    // B holds 30 units; 21 more would be 510,000 KRW > 500,000 KRW.
    assert_alpha_err(
        env.transfer_units(&a, &b.pubkey(), 21),
        "InvestorCapExceeded",
    );
    env.transfer_units(&a, &b.pubkey(), 20).unwrap();
    assert_eq!(env.investor_state(&b.pubkey()).units, 50);

    assert_alpha_err(env.transfer_units(&a, &b.pubkey(), 0), "InvalidAmount");
    assert_alpha_err(env.transfer_units(&b, &a.pubkey(), 51), "InsufficientUnits");
}

#[test]
fn transfer_rejects_self_transfer() {
    let (mut env, a, _b) = Env::with_active_pool(legacy_token_program());
    assert_alpha_err(env.transfer_units(&a, &a.pubkey(), 1), "SelfTransfer");
    let investor = env.investor_state(&a.pubkey());
    assert_eq!((investor.units, investor.claimable_krw), (50, 0));
    assert_eq!(env.token_balance(&env.security_account(&a.pubkey())), 50);
}

#[test]
fn initialize_config_requires_upgrade_authority() {
    let mut env = Env::bare(legacy_token_program());
    env.create_settlement_mint(false);
    env.create_tkrw_account(&env.admin.pubkey());

    // A signer that is not the program's upgrade authority cannot become admin.
    let outsider = solana_keypair::Keypair::new();
    assert_alpha_err(env.initialize_config_as(&outsider), "UnauthorizedAdmin");
    assert!(env.svm.get_account(&env.config()).is_none());

    // A ProgramData account of another program is not accepted either.
    let admin = env.admin.insecure_clone();
    let mut ix = env.initialize_config_ix(&admin.pubkey());
    let foreign = anchor_lang::prelude::Pubkey::find_program_address(
        &[anchor_spl::token_2022::ID.as_ref()],
        &anchor_lang::solana_program::bpf_loader_upgradeable::ID,
    )
    .0;
    let position = ix
        .accounts
        .iter()
        .position(|meta| meta.pubkey == env.program_data())
        .unwrap();
    ix.accounts[position].pubkey = foreign;
    assert!(env.send(&[ix], &[&admin]).is_err());

    env.initialize_config_as(&admin).unwrap();
    assert_eq!(env.svm.get_account(&env.config()).unwrap().owner, alpha::id());
    // Config is a singleton; a second initialization fails.
    assert!(env.initialize_config_as(&admin).is_err());
}

#[test]
fn initialize_config_rejects_settlement_mint_with_extensions() {
    let mut env = Env::bare(token_2022_program());
    env.create_settlement_mint(true);
    env.create_tkrw_account(&env.admin.pubkey());
    let admin = env.admin.insecure_clone();
    assert_alpha_err(env.initialize_config_as(&admin), "UnsupportedSettlementMint");

    // A Token-2022 mint without extensions is accepted.
    let mut env = Env::bare(token_2022_program());
    env.create_settlement_mint(false);
    env.create_tkrw_account(&env.admin.pubkey());
    let admin = env.admin.insecure_clone();
    env.initialize_config_as(&admin).unwrap();
}

#[test]
fn direct_token_2022_transfer_fails_on_frozen_account() {
    let (mut env, a, b) = Env::with_active_pool(legacy_token_program());
    let failure = env
        .direct_security_transfer(&a, &b.pubkey(), 1)
        .expect_err("frozen account must reject a wallet-signed transfer");
    // Token-2022 TokenError::AccountFrozen = 0x11.
    assert!(
        format!("{:?}", failure.err).contains("Custom(17)"),
        "{:?}",
        failure.err
    );
    assert_eq!(env.token_balance(&env.security_account(&a.pubkey())), 50);
    assert_eq!(env.token_balance(&env.security_account(&b.pubkey())), 30);
}

#[test]
fn claim_rejects_zero_amount() {
    let (mut env, a, _b) = Env::with_active_pool(legacy_token_program());
    assert_alpha_err(env.claim(&a), "NothingToClaim");
}

#[test]
fn create_pool_rejects_invalid_split() {
    let mut env = Env::new(legacy_token_program());
    let mut args = pool_args();
    args.investor_bps = 6_001;
    assert_alpha_err(env.create_pool(args), "InvalidSplit");

    let mut args = pool_args();
    args.owner_bps = 2_999;
    assert_alpha_err(env.create_pool(args), "InvalidSplit");

    // The absolute cap applies when it is below 5% of the issue.
    let mut args = pool_args();
    args.investor_cap_krw = 300_000;
    env.create_pool(args).unwrap();
    assert_eq!(env.pool_state().investor_cap_krw, 300_000);
}

#[test]
fn register_vessel_validates_baseline() {
    let mut env = Env::new(legacy_token_program());
    env.create_pool(pool_args()).unwrap();

    // Each check applies to both the laden (0) and the ballast (1) curve.
    for index in 0..2 {
        let mut args = env.vessel_args();
        args.baseline[index].fit_r2_bps = 8_000;
        assert_alpha_err(env.register_vessel(args), "BaselineFitTooWeak");

        let mut args = env.vessel_args();
        args.baseline[index].fuel_kg_per_day[7] = args.baseline[index].fuel_kg_per_day[6];
        assert_alpha_err(env.register_vessel(args), "InvalidBaselineCurve");

        let mut args = env.vessel_args();
        args.baseline[index].step_centikn = 0;
        assert_alpha_err(env.register_vessel(args), "InvalidBaselineCurve");
    }

    let mut args = env.vessel_args();
    args.baseline[0].fit_r2_bps = 8_001;
    args.baseline[1].fit_r2_bps = 8_001;
    env.register_vessel(args).unwrap();
    assert_eq!(env.pool_state().vessel_count, 1);
}

#[test]
fn approve_investor_rejects_unknown_tier() {
    let mut env = Env::with_pool(legacy_token_program());
    let wallet = env.new_wallet(0);
    for tier in [0u8, 3, 255] {
        assert_alpha_err(env.set_tier(&wallet.pubkey(), tier), "InvalidTier");
    }
    assert!(env.svm.get_account(&env.investor(&wallet.pubkey())).is_none());
    env.set_tier(&wallet.pubkey(), TIER_RETAIL).unwrap();
    assert_eq!(env.investor_state(&wallet.pubkey()).tier, TIER_RETAIL);
}

#[test]
fn professional_investor_is_exempt_from_cap() {
    let mut env = Env::with_pool(legacy_token_program());
    let professional = env.new_professional(10_000_000);
    let retail = env.new_investor(1_000_000);

    // 900 units = 9,000,000 KRW against a 500,000 KRW retail cap.
    env.subscribe(&professional, 900).unwrap();
    assert_eq!(env.investor_state(&professional.pubkey()).units, 900);
    assert_alpha_err(env.subscribe(&retail, 51), "InvestorCapExceeded");
    env.subscribe(&retail, 50).unwrap();
    // The pool target still binds a professional investor.
    assert_alpha_err(env.subscribe(&professional, 51), "PoolFull");

    // Transfers follow the receiver's tier.
    env.transfer_units(&retail, &professional.pubkey(), 50).unwrap();
    assert_eq!(env.investor_state(&professional.pubkey()).units, 950);
    assert_alpha_err(
        env.transfer_units(&professional, &retail.pubkey(), 51),
        "InvestorCapExceeded",
    );
    env.transfer_units(&professional, &retail.pubkey(), 50).unwrap();
    assert_eq!(env.token_balance(&env.security_account(&retail.pubkey())), 50);
}

#[test]
fn tier_cannot_be_lowered_while_holding_above_cap() {
    let mut env = Env::with_pool(legacy_token_program());
    let professional = env.new_professional(10_000_000);
    let retail = env.new_investor(0);
    let key = professional.pubkey();
    env.subscribe(&professional, 60).unwrap();

    assert_alpha_err(env.set_tier(&key, TIER_RETAIL), "InvestorCapExceeded");
    assert_eq!(env.investor_state(&key).tier, TIER_PROFESSIONAL);

    // At the cap (50 units) the downgrade is allowed and the cap then binds.
    env.transfer_units(&professional, &retail.pubkey(), 10).unwrap();
    env.set_tier(&key, TIER_RETAIL).unwrap();
    assert_eq!(env.investor_state(&key).tier, TIER_RETAIL);
    assert_alpha_err(env.subscribe(&professional, 1), "InvestorCapExceeded");

    // Raising a retail holder to professional is always allowed.
    env.set_tier(&key, TIER_PROFESSIONAL).unwrap();
    env.subscribe(&professional, 1).unwrap();
}
