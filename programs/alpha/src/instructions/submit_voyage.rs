use anchor_lang::prelude::*;

use crate::{errors::AlphaError, events::VoyageSubmitted, math, state::*};

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct SubmitVoyageArgs {
    pub voyage_no: u32,
    pub departure_port: [u8; 5],
    pub arrival_port: [u8; 5],
    pub departure_ts: i64,
    pub arrival_ts: i64,
    pub distance_nm_x10: u32,
    pub hours_at_sea_x10: u32,
    pub cargo_tonnes: u32,
    pub loading_condition: LoadingCondition,
    pub fuel_grade: FuelGrade,
    pub fuel_consumed_kg: u64,
    pub eu_coverage_bps: u16,
    /// SHA-256 of the original voyage report file.
    pub report_hash: [u8; 32],
    pub noon_reports: Vec<NoonReport>,
}

#[derive(Accounts)]
#[instruction(args: SubmitVoyageArgs)]
pub struct SubmitVoyage<'info> {
    pub data_provider: Signer<'info>,
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        seeds = [VESSEL_SEED, vessel.pool.as_ref(), &vessel.imo.to_le_bytes()],
        bump = vessel.bump,
        has_one = data_provider @ AlphaError::UnauthorizedProvider
    )]
    pub vessel: Box<Account<'info, Vessel>>,
    #[account(
        init,
        payer = payer,
        space = 8 + Voyage::INIT_SPACE,
        seeds = [VOYAGE_SEED, vessel.key().as_ref(), &args.voyage_no.to_le_bytes()],
        bump
    )]
    pub voyage: Box<Account<'info, Voyage>>,
    pub system_program: Program<'info, System>,
}

pub fn handle_submit_voyage(ctx: Context<SubmitVoyage>, args: SubmitVoyageArgs) -> Result<()> {
    let vessel = &mut ctx.accounts.vessel;
    let next_no = vessel
        .voyage_count
        .checked_add(1)
        .ok_or(AlphaError::MathOverflow)?;
    require!(args.voyage_no == next_no, AlphaError::InvalidVoyageNumber);
    require!(
        !args.noon_reports.is_empty() && args.noon_reports.len() <= MAX_NOON_REPORTS,
        AlphaError::InvalidReportCount
    );
    require!(
        args.arrival_ts > args.departure_ts,
        AlphaError::InvalidTimeRange
    );
    require!(
        matches!(args.eu_coverage_bps, 0 | 5_000 | 10_000),
        AlphaError::InvalidCoverage
    );

    // u16 × 10 and u8 summed over at most 40 reports cannot overflow u64.
    let mut fuel_sum_kg: u64 = 0;
    let mut hours_sum_x10: u64 = 0;
    // Only a scrubber vessel may set the scrubber-off bit; for any other
    // vessel the bit makes the value exceed 12 and is rejected.
    let price_spread = vessel.uses_price_spread();
    let beaufort_mask = if price_spread {
        !SCRUBBER_OFF_FLAG
    } else {
        u8::MAX
    };
    // Zero on vessels registered before the bound existed: no check.
    let daily_max_kg = if price_spread {
        vessel.daily_max_fuel_kg() as u64
    } else {
        0
    };
    for report in &args.noon_reports {
        require!(
            report.beaufort & beaufort_mask <= MAX_BEAUFORT,
            AlphaError::InvalidBeaufort
        );
        let fuel_kg = report.fuel_10kg as u64 * 10;
        // fuel ≤ daily_max × hours / 24, cross-multiplied to stay exact.
        // The payable of a price spread voyage grows with reported fuel, so
        // each segment is capped by what the engine can burn in its hours.
        require!(
            daily_max_kg == 0 || fuel_kg * 240 <= daily_max_kg * report.hours_x10 as u64,
            AlphaError::FuelExceedsDailyMax
        );
        fuel_sum_kg += fuel_kg;
        hours_sum_x10 += report.hours_x10 as u64;
    }
    if price_spread {
        require!(
            args.fuel_grade == FuelGrade::Hfo,
            AlphaError::InvalidFuelGrade
        );
        // Reported hours cannot exceed the voyage duration (1% tolerance for
        // per-segment rounding). `hours_x10` is in units of 360 seconds.
        let duration_s = (args.arrival_ts as i128 - args.departure_ts as i128) as u128;
        require!(
            hours_sum_x10 as u128 * 360 * 100 <= duration_s * 101,
            AlphaError::ReportMismatch
        );
    }
    require!(
        math::within_one_percent(fuel_sum_kg, args.fuel_consumed_kg)
            && math::within_one_percent(hours_sum_x10, args.hours_at_sea_x10 as u64),
        AlphaError::ReportMismatch
    );

    vessel.voyage_count = next_no;

    let now = Clock::get()?.unix_timestamp;
    let noon_report_count = args.noon_reports.len() as u8;
    let voyage = &mut ctx.accounts.voyage;
    // Result, price and settlement fields stay zero until `verify_voyage`
    // and `settle_voyage` write them.
    voyage.vessel = vessel.key();
    voyage.voyage_no = args.voyage_no;
    voyage.departure_port = args.departure_port;
    voyage.arrival_port = args.arrival_port;
    voyage.departure_ts = args.departure_ts;
    voyage.arrival_ts = args.arrival_ts;
    voyage.distance_nm_x10 = args.distance_nm_x10;
    voyage.hours_at_sea_x10 = args.hours_at_sea_x10;
    voyage.cargo_tonnes = args.cargo_tonnes;
    voyage.loading_condition = args.loading_condition;
    voyage.fuel_grade = args.fuel_grade;
    voyage.fuel_consumed_kg = args.fuel_consumed_kg;
    voyage.eu_coverage_bps = args.eu_coverage_bps;
    voyage.noon_reports = args.noon_reports;
    voyage.report_hash = args.report_hash;
    voyage.status = VoyageStatus::Submitted;
    voyage.submitted_by = ctx.accounts.data_provider.key();
    voyage.submitted_at = now;
    voyage.bump = ctx.bumps.voyage;

    emit!(VoyageSubmitted {
        vessel: voyage.vessel,
        voyage: voyage.key(),
        voyage_no: voyage.voyage_no,
        data_provider: voyage.submitted_by,
        departure_port: voyage.departure_port,
        arrival_port: voyage.arrival_port,
        departure_ts: voyage.departure_ts,
        arrival_ts: voyage.arrival_ts,
        distance_nm_x10: voyage.distance_nm_x10,
        hours_at_sea_x10: voyage.hours_at_sea_x10,
        cargo_tonnes: voyage.cargo_tonnes,
        loading_condition: voyage.loading_condition,
        fuel_grade: voyage.fuel_grade,
        fuel_consumed_kg: voyage.fuel_consumed_kg,
        eu_coverage_bps: voyage.eu_coverage_bps,
        noon_report_count,
        report_hash: voyage.report_hash,
    });
    Ok(())
}
