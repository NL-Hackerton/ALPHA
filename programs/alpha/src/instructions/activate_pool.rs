use anchor_lang::prelude::*;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

use crate::{errors::AlphaError, events::PoolActivated, state::*};

#[derive(Accounts)]
pub struct ActivatePool<'info> {
    pub admin: Signer<'info>,
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = admin @ AlphaError::UnauthorizedAdmin,
        has_one = settlement_mint
    )]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [POOL_SEED, &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
        has_one = subscription_vault,
        has_one = proceeds_recipient
    )]
    pub pool: Account<'info, Pool>,
    pub settlement_mint: InterfaceAccount<'info, Mint>,
    #[account(mut)]
    pub subscription_vault: InterfaceAccount<'info, TokenAccount>,
    #[account(mut)]
    pub proceeds_recipient: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
}

pub fn handle_activate_pool(ctx: Context<ActivatePool>) -> Result<()> {
    let pool = &mut ctx.accounts.pool;
    require!(
        pool.status == PoolStatus::Subscribing,
        AlphaError::PoolNotOpen
    );
    // Settlement divides by `sold_units`.
    require!(pool.sold_units > 0, AlphaError::NothingSold);
    pool.status = PoolStatus::Active;

    let proceeds_krw = ctx.accounts.subscription_vault.amount;
    let pool_id = pool.pool_id.to_le_bytes();
    let signer: &[&[&[u8]]] = &[&[POOL_SEED, &pool_id, &[pool.bump]]];
    token_interface::transfer_checked(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.key(),
            TransferChecked {
                from: ctx.accounts.subscription_vault.to_account_info(),
                mint: ctx.accounts.settlement_mint.to_account_info(),
                to: ctx.accounts.proceeds_recipient.to_account_info(),
                authority: pool.to_account_info(),
            },
            signer,
        ),
        proceeds_krw,
        ctx.accounts.settlement_mint.decimals,
    )?;

    emit!(PoolActivated {
        pool: pool.key(),
        sold_units: pool.sold_units,
        proceeds_krw,
        proceeds_recipient: pool.proceeds_recipient,
    });
    Ok(())
}
