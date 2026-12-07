//! ALPHA: verification and distribution layer for vessel energy-saving retrofits.
//!
//! The program is not a legal securities ledger. It verifies that a cash flow
//! originates from measured fuel savings and executes and discloses its
//! distribution. On-chain unit supply is reconciled against the legal registry
//! through `reconcile_supply`.

pub mod errors;
pub mod events;
pub mod instructions;
pub mod math;
pub mod state;

use anchor_lang::prelude::*;

pub use errors::*;
pub use events::*;
pub use instructions::*;
pub use state::*;

declare_id!("AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen");

#[program]
pub mod alpha {
    use super::*;

    pub fn initialize_config(
        ctx: Context<InitializeConfig>,
        account_manager: Pubkey,
        fee_bps: u16,
    ) -> Result<()> {
        instructions::initialize_config::handle_initialize_config(ctx, account_manager, fee_bps)
    }

    pub fn create_pool(ctx: Context<CreatePool>, args: CreatePoolArgs) -> Result<()> {
        instructions::create_pool::handle_create_pool(ctx, args)
    }

    pub fn register_vessel(ctx: Context<RegisterVessel>, args: RegisterVesselArgs) -> Result<()> {
        instructions::register_vessel::handle_register_vessel(ctx, args)
    }

    pub fn approve_investor(ctx: Context<ApproveInvestor>, eligible: bool, tier: u8) -> Result<()> {
        instructions::approve_investor::handle_approve_investor(ctx, eligible, tier)
    }

    pub fn subscribe(ctx: Context<Subscribe>, units: u64) -> Result<()> {
        instructions::subscribe::handle_subscribe(ctx, units)
    }

    pub fn activate_pool(ctx: Context<ActivatePool>) -> Result<()> {
        instructions::activate_pool::handle_activate_pool(ctx)
    }

    pub fn submit_voyage(ctx: Context<SubmitVoyage>, args: SubmitVoyageArgs) -> Result<()> {
        instructions::submit_voyage::handle_submit_voyage(ctx, args)
    }

    pub fn verify_voyage(
        ctx: Context<VerifyVoyage>,
        approve: bool,
        reason_code: u16,
        fuel_price_krw_per_tonne: u64,
        eua_price_krw_per_tonne: u64,
        price_date: u32,
    ) -> Result<()> {
        instructions::verify_voyage::handle_verify_voyage(
            ctx,
            approve,
            reason_code,
            fuel_price_krw_per_tonne,
            eua_price_krw_per_tonne,
            price_date,
        )
    }

    pub fn settle_voyage(ctx: Context<SettleVoyage>) -> Result<()> {
        instructions::settle_voyage::handle_settle_voyage(ctx)
    }

    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        instructions::claim::handle_claim(ctx)
    }

    pub fn transfer_units(ctx: Context<TransferUnits>, units: u64) -> Result<()> {
        instructions::transfer_units::handle_transfer_units(ctx, units)
    }

    pub fn reconcile_supply(ctx: Context<ReconcileSupply>, registry_supply: u64) -> Result<()> {
        instructions::reconcile_supply::handle_reconcile_supply(ctx, registry_supply)
    }
}
