use anchor_lang::prelude::*;

use crate::{
    errors::AlphaError,
    events::{VoyageRejected, VoyageVerified},
    math::{self, DayFilter, SavingParams},
    state::*,
};

#[derive(Accounts)]
pub struct VerifyVoyage<'info> {
    pub verifier: Signer<'info>,
    #[account(
        mut,
        seeds = [VESSEL_SEED, vessel.pool.as_ref(), &vessel.imo.to_le_bytes()],
        bump = vessel.bump,
        has_one = verifier @ AlphaError::UnauthorizedVerifier
    )]
    pub vessel: Box<Account<'info, Vessel>>,
    #[account(
        mut,
        seeds = [VOYAGE_SEED, vessel.key().as_ref(), &voyage.voyage_no.to_le_bytes()],
        bump = voyage.bump,
        has_one = vessel
    )]
    pub voyage: Box<Account<'info, Voyage>>,
}

pub fn handle_verify_voyage(
    ctx: Context<VerifyVoyage>,
    approve: bool,
    reason_code: u16,
    fuel_price_krw_per_tonne: u64,
    eua_price_krw_per_tonne: u64,
    price_date: u32,
) -> Result<()> {
    let vessel = &mut ctx.accounts.vessel;
    let voyage = &mut ctx.accounts.voyage;
    require!(
        voyage.status == VoyageStatus::Submitted,
        AlphaError::InvalidVoyageStatus
    );

    voyage.verified_by = ctx.accounts.verifier.key();
    voyage.verified_at = Clock::get()?.unix_timestamp;
    voyage.reason_code = reason_code;

    if !approve {
        voyage.status = VoyageStatus::Rejected;
        emit!(VoyageRejected {
            vessel: vessel.key(),
            voyage: voyage.key(),
            voyage_no: voyage.voyage_no,
            verifier: voyage.verified_by,
            reason_code,
        });
        return Ok(());
    }

    let baseline = vessel.baseline[voyage.loading_condition as usize];
    let (totals, result) = if vessel.uses_price_spread() {
        // Here `fuel_price_krw_per_tonne` is the low-sulphur (VLSFO) price
        // and `eua_price_krw_per_tonne` the high-sulphur (HSFO) price. A
        // closed or inverted spread is valid and yields zero.
        require!(
            fuel_price_krw_per_tonne > 0 && eua_price_krw_per_tonne > 0,
            AlphaError::InvalidPrice
        );
        let totals = math::price_spread_totals(vessel.min_hours_x10, &voyage.noon_reports)
            .ok_or(AlphaError::MathOverflow)?;
        let result = math::compute_price_spread_saving(
            totals.actual_fuel_kg,
            vessel.bau_bps,
            vessel.uncertainty_bps,
            vessel.charterer_share_bps,
            fuel_price_krw_per_tonne,
            eua_price_krw_per_tonne,
        )
        .ok_or(AlphaError::MathOverflow)?;
        (totals, result)
    } else {
        require!(fuel_price_krw_per_tonne > 0, AlphaError::InvalidPrice);
        let totals = math::voyage_totals(
            &baseline,
            &DayFilter {
                max_beaufort: vessel.max_beaufort,
                min_hours_x10: vessel.min_hours_x10,
            },
            &voyage.noon_reports,
        )
        .ok_or(AlphaError::MathOverflow)?;
        let result = math::compute_saving(
            totals.baseline_fuel_kg,
            totals.actual_fuel_kg,
            &SavingParams {
                bau_bps: vessel.bau_bps,
                uncertainty_bps: vessel.uncertainty_bps,
                charterer_share_bps: vessel.charterer_share_bps,
                fuel_grade: voyage.fuel_grade,
                eu_coverage_bps: voyage.eu_coverage_bps,
                fuel_price_krw_per_tonne,
                eua_price_krw_per_tonne,
            },
        )
        .ok_or(AlphaError::MathOverflow)?;
        (totals, result)
    };

    voyage.status = VoyageStatus::Verified;
    voyage.valid_days = totals.valid_days;
    voyage.excluded_days = totals.excluded_days;
    voyage.baseline_fuel_kg = totals.baseline_fuel_kg;
    voyage.adjusted_baseline_kg = result.adjusted_baseline_kg;
    voyage.actual_fuel_kg = totals.actual_fuel_kg;
    voyage.creditable_saving_kg = result.creditable_saving_kg;
    voyage.avoided_co2_kg = result.avoided_co2_kg;
    voyage.fuel_saving_krw = result.fuel_saving_krw;
    voyage.ets_saving_krw = result.ets_saving_krw;
    voyage.payable_krw = result.payable_krw;
    voyage.emission_factor_x1000 = result.emission_factor_x1000;
    voyage.fuel_price_krw_per_tonne = fuel_price_krw_per_tonne;
    voyage.eua_price_krw_per_tonne = eua_price_krw_per_tonne;
    voyage.price_date = price_date;

    // A scrubber saves money, not fuel or CO2: the vessel's saved-fuel and
    // avoided-CO2 totals count baseline method voyages only.
    if !vessel.uses_price_spread() {
        vessel.saved_fuel_kg = vessel
            .saved_fuel_kg
            .checked_add(result.creditable_saving_kg)
            .ok_or(AlphaError::MathOverflow)?;
        vessel.avoided_co2_kg = vessel
            .avoided_co2_kg
            .checked_add(result.avoided_co2_kg)
            .ok_or(AlphaError::MathOverflow)?;
    }

    emit!(VoyageVerified {
        vessel: vessel.key(),
        voyage: voyage.key(),
        voyage_no: voyage.voyage_no,
        verifier: voyage.verified_by,
        report_hash: voyage.report_hash,
        protocol_hash: vessel.protocol_hash,
        noon_report_count: voyage.noon_reports.len() as u8,
        fuel_grade: voyage.fuel_grade,
        fuel_consumed_kg: voyage.fuel_consumed_kg,
        eu_coverage_bps: voyage.eu_coverage_bps,
        loading_condition: voyage.loading_condition,
        baseline,
        max_beaufort: vessel.max_beaufort,
        min_hours_x10: vessel.min_hours_x10,
        bau_bps: vessel.bau_bps,
        uncertainty_bps: vessel.uncertainty_bps,
        charterer_share_bps: vessel.charterer_share_bps,
        emission_factor_x1000: result.emission_factor_x1000,
        fuel_price_krw_per_tonne,
        eua_price_krw_per_tonne,
        price_date,
        valid_days: totals.valid_days,
        excluded_days: totals.excluded_days,
        baseline_fuel_kg: totals.baseline_fuel_kg,
        adjusted_baseline_kg: result.adjusted_baseline_kg,
        actual_fuel_kg: totals.actual_fuel_kg,
        creditable_saving_kg: result.creditable_saving_kg,
        avoided_co2_kg: result.avoided_co2_kg,
        fuel_saving_krw: result.fuel_saving_krw,
        ets_saving_krw: result.ets_saving_krw,
        payable_krw: result.payable_krw,
    });
    Ok(())
}
