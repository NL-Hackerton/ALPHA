use anchor_lang::prelude::*;
use anchor_spl::token_interface::Mint;

use crate::{errors::AlphaError, events::SupplyReconciled, state::*};

#[derive(Accounts)]
pub struct ReconcileSupply<'info> {
    pub account_manager: Signer<'info>,
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = account_manager @ AlphaError::UnauthorizedAccountManager
    )]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [POOL_SEED, &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
        has_one = security_mint
    )]
    pub pool: Account<'info, Pool>,
    pub security_mint: InterfaceAccount<'info, Mint>,
}

pub fn handle_reconcile_supply(ctx: Context<ReconcileSupply>, registry_supply: u64) -> Result<()> {
    let mint_supply = ctx.accounts.security_mint.supply;
    let pool = &mut ctx.accounts.pool;
    // The legal registry is authoritative. A mismatch is recorded and
    // disclosed, not corrected here.
    pool.registry_supply = registry_supply;
    pool.supply_matches = registry_supply == mint_supply;
    pool.reconciled_at = Clock::get()?.unix_timestamp;

    emit!(SupplyReconciled {
        pool: pool.key(),
        account_manager: ctx.accounts.account_manager.key(),
        registry_supply,
        mint_supply,
        supply_matches: pool.supply_matches,
        reconciled_at: pool.reconciled_at,
    });
    Ok(())
}
