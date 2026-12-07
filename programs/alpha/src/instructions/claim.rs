use anchor_lang::prelude::*;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

use crate::{errors::AlphaError, events::Claimed, state::*};

#[derive(Accounts)]
pub struct Claim<'info> {
    pub wallet: Signer<'info>,
    #[account(
        seeds = [POOL_SEED, &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
        has_one = vault
    )]
    pub pool: Account<'info, Pool>,
    #[account(
        mut,
        seeds = [INVESTOR_SEED, pool.key().as_ref(), wallet.key().as_ref()],
        bump = investor.bump
    )]
    pub investor: Account<'info, Investor>,
    #[account(address = vault.mint)]
    pub settlement_mint: InterfaceAccount<'info, Mint>,
    #[account(mut)]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    #[account(
        mut,
        token::mint = settlement_mint,
        token::authority = wallet,
        token::token_program = token_program
    )]
    pub recipient_token: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
}

pub fn handle_claim(ctx: Context<Claim>) -> Result<()> {
    let pool = &ctx.accounts.pool;
    let investor = &mut ctx.accounts.investor;

    investor.checkpoint(pool.acc_per_unit)?;
    let amount_krw = investor.claimable_krw;
    require!(amount_krw > 0, AlphaError::NothingToClaim);
    investor.claimable_krw = 0;
    investor.claimed_krw = investor
        .claimed_krw
        .checked_add(amount_krw)
        .ok_or(AlphaError::MathOverflow)?;

    let pool_id = pool.pool_id.to_le_bytes();
    let signer: &[&[&[u8]]] = &[&[POOL_SEED, &pool_id, &[pool.bump]]];
    token_interface::transfer_checked(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.key(),
            TransferChecked {
                from: ctx.accounts.vault.to_account_info(),
                mint: ctx.accounts.settlement_mint.to_account_info(),
                to: ctx.accounts.recipient_token.to_account_info(),
                authority: pool.to_account_info(),
            },
            signer,
        ),
        amount_krw,
        ctx.accounts.settlement_mint.decimals,
    )?;

    emit!(Claimed {
        pool: pool.key(),
        wallet: investor.wallet,
        amount_krw,
        claimed_krw: investor.claimed_krw,
    });
    Ok(())
}
