use anchor_lang::prelude::*;

use crate::{errors::AlphaError, events::VesselRegistered, math, state::*};

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct RegisterVesselArgs {
    pub imo: u32,
    pub name: String,
    pub device_kind: u8,
    pub owner: Pubkey,
    pub charterer: Pubkey,
    pub data_provider: Pubkey,
    pub verifier: Pubkey,
    /// Index 0 = laden, 1 = ballast.
    pub baseline: [BaselineCurve; 2],
    pub max_beaufort: u8,
    pub min_hours_x10: u8,
    pub bau_bps: u16,
    pub uncertainty_bps: u16,
    pub protocol_hash: [u8; 32],
    pub charterer_share_bps: u16,
}

#[derive(Accounts)]
#[instruction(args: RegisterVesselArgs)]
pub struct RegisterVessel<'info> {
    pub admin: Signer<'info>,
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = admin @ AlphaError::UnauthorizedAdmin
    )]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [POOL_SEED, &pool.pool_id.to_le_bytes()],
        bump = pool.bump
    )]
    pub pool: Account<'info, Pool>,
    #[account(
        init,
        payer = payer,
        space = 8 + Vessel::INIT_SPACE,
        seeds = [VESSEL_SEED, pool.key().as_ref(), &args.imo.to_le_bytes()],
        bump
    )]
    pub vessel: Account<'info, Vessel>,
    pub system_program: Program<'info, System>,
}

pub fn handle_register_vessel(ctx: Context<RegisterVessel>, args: RegisterVesselArgs) -> Result<()> {
    let pool = &mut ctx.accounts.pool;
    // Investors subscribe against a fixed asset list; it cannot change after
    // subscription closes.
    require!(
        pool.status == PoolStatus::Subscribing,
        AlphaError::PoolNotOpen
    );
    require!(args.name.len() <= MAX_NAME_LEN, AlphaError::NameTooLong);
    require!(
        args.max_beaufort <= MAX_BEAUFORT
            && args.bau_bps <= BPS_DENOMINATOR
            && args.uncertainty_bps <= BPS_DENOMINATOR
            && args.charterer_share_bps <= BPS_DENOMINATOR,
        AlphaError::InvalidParameter
    );
    require!(
        args.device_kind <= DEVICE_KIND_SCRUBBER,
        AlphaError::InvalidParameter
    );
    // The price spread method does not read the baseline curves, so a
    // scrubber vessel registers them unchecked (zeros by convention), except
    // for the slot that carries its daily maximum consumption.
    let curves: &[BaselineCurve] = if args.device_kind == DEVICE_KIND_SCRUBBER {
        require!(
            args.baseline[DAILY_MAX_CURVE].fuel_kg_per_day[DAILY_MAX_POINT] > 0,
            AlphaError::InvalidParameter
        );
        &[]
    } else {
        &args.baseline
    };
    for curve in curves {
        require!(
            math::curve_is_valid(curve),
            AlphaError::InvalidBaselineCurve
        );
        require!(
            curve.fit_r2_bps <= BPS_DENOMINATOR,
            AlphaError::InvalidParameter
        );
        require!(
            curve.fit_r2_bps > MIN_FIT_R2_BPS,
            AlphaError::BaselineFitTooWeak
        );
    }
    pool.vessel_count = pool
        .vessel_count
        .checked_add(1)
        .ok_or(AlphaError::MathOverflow)?;

    let vessel = &mut ctx.accounts.vessel;
    vessel.pool = pool.key();
    vessel.imo = args.imo;
    vessel.name = args.name;
    vessel.device_kind = args.device_kind;
    vessel.owner = args.owner;
    vessel.charterer = args.charterer;
    vessel.data_provider = args.data_provider;
    vessel.verifier = args.verifier;
    vessel.baseline = args.baseline;
    vessel.max_beaufort = args.max_beaufort;
    vessel.min_hours_x10 = args.min_hours_x10;
    vessel.bau_bps = args.bau_bps;
    vessel.uncertainty_bps = args.uncertainty_bps;
    vessel.protocol_hash = args.protocol_hash;
    vessel.charterer_share_bps = args.charterer_share_bps;
    vessel.voyage_count = 0;
    vessel.saved_fuel_kg = 0;
    vessel.avoided_co2_kg = 0;
    vessel.settled_krw = 0;
    vessel.bump = ctx.bumps.vessel;

    emit!(VesselRegistered {
        pool: vessel.pool,
        vessel: vessel.key(),
        imo: vessel.imo,
        name: vessel.name.clone(),
        device_kind: vessel.device_kind,
        owner: vessel.owner,
        charterer: vessel.charterer,
        data_provider: vessel.data_provider,
        verifier: vessel.verifier,
        baseline: vessel.baseline,
        max_beaufort: vessel.max_beaufort,
        min_hours_x10: vessel.min_hours_x10,
        bau_bps: vessel.bau_bps,
        uncertainty_bps: vessel.uncertainty_bps,
        protocol_hash: vessel.protocol_hash,
        charterer_share_bps: vessel.charterer_share_bps,
    });
    Ok(())
}
