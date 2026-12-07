use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_2022::{self, FreezeAccount, MintTo, ThawAccount, Token2022},
    token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked},
};

use crate::{errors::AlphaError, events::Subscribed, state::*};

#[derive(Accounts)]
pub struct Subscribe<'info> {
    pub wallet: Signer<'info>,
    /// Subscription reflects an entry the account manager made in the legal
    /// registry, so it co-signs with the investor.
    pub account_manager: Signer<'info>,
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = account_manager @ AlphaError::UnauthorizedAccountManager
    )]
    pub config: Box<Account<'info, Config>>,
    #[account(
        mut,
        seeds = [POOL_SEED, &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
        has_one = security_mint,
        has_one = subscription_vault
    )]
    pub pool: Box<Account<'info, Pool>>,
    #[account(
        mut,
        seeds = [INVESTOR_SEED, pool.key().as_ref(), wallet.key().as_ref()],
        bump = investor.bump
    )]
    pub investor: Box<Account<'info, Investor>>,
    #[account(mut)]
    pub security_mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        mut,
        associated_token::mint = security_mint,
        associated_token::authority = wallet,
        associated_token::token_program = token_2022_program
    )]
    pub investor_token: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(address = subscription_vault.mint)]
    pub settlement_mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        mut,
        token::mint = settlement_mint,
        token::authority = wallet,
        token::token_program = token_program
    )]
    pub payer_token: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(mut)]
    pub subscription_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
    pub token_2022_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
}

pub fn handle_subscribe(ctx: Context<Subscribe>, units: u64) -> Result<()> {
    let pool = &mut ctx.accounts.pool;
    let investor = &mut ctx.accounts.investor;

    // Check order is part of the interface: eligibility, pool status,
    // target, per-investor cap (retail tier only).
    require!(investor.eligible, AlphaError::NotEligible);
    require!(
        pool.status == PoolStatus::Subscribing,
        AlphaError::PoolNotOpen
    );
    require!(units > 0, AlphaError::InvalidAmount);
    let sold_units = pool
        .sold_units
        .checked_add(units)
        .ok_or(AlphaError::MathOverflow)?;
    require!(sold_units <= pool.target_units, AlphaError::PoolFull);
    // `target_units × unit_price_krw` fits in u64 (checked at creation), so
    // the products below cannot overflow once `units ≤ target_units`.
    let amount_krw = units
        .checked_mul(pool.unit_price_krw)
        .ok_or(AlphaError::MathOverflow)?;
    let subscribed_krw = investor
        .subscribed_krw
        .checked_add(amount_krw)
        .ok_or(AlphaError::MathOverflow)?;
    let new_units = investor
        .units
        .checked_add(units)
        .ok_or(AlphaError::MathOverflow)?;
    let holding_krw = new_units
        .checked_mul(pool.unit_price_krw)
        .ok_or(AlphaError::MathOverflow)?;
    // The second term covers units received through `transfer_units`.
    require!(
        !investor.is_capped()
            || (subscribed_krw <= pool.investor_cap_krw && holding_krw <= pool.investor_cap_krw),
        AlphaError::InvestorCapExceeded
    );

    investor.checkpoint(pool.acc_per_unit)?;
    investor.set_units(new_units, pool.acc_per_unit)?;
    investor.subscribed_krw = subscribed_krw;
    pool.sold_units = sold_units;

    token_interface::transfer_checked(
        CpiContext::new(
            ctx.accounts.token_program.key(),
            TransferChecked {
                from: ctx.accounts.payer_token.to_account_info(),
                mint: ctx.accounts.settlement_mint.to_account_info(),
                to: ctx.accounts.subscription_vault.to_account_info(),
                authority: ctx.accounts.wallet.to_account_info(),
            },
        ),
        amount_krw,
        ctx.accounts.settlement_mint.decimals,
    )?;

    let pool_id = pool.pool_id.to_le_bytes();
    let signer: &[&[&[u8]]] = &[&[POOL_SEED, &pool_id, &[pool.bump]]];
    let token_2022_id = ctx.accounts.token_2022_program.key();
    // The holding account is thawed only for the duration of the mint.
    token_2022::thaw_account(CpiContext::new_with_signer(
        token_2022_id,
        ThawAccount {
            account: ctx.accounts.investor_token.to_account_info(),
            mint: ctx.accounts.security_mint.to_account_info(),
            authority: pool.to_account_info(),
        },
        signer,
    ))?;
    token_2022::mint_to(
        CpiContext::new_with_signer(
            token_2022_id,
            MintTo {
                mint: ctx.accounts.security_mint.to_account_info(),
                to: ctx.accounts.investor_token.to_account_info(),
                authority: pool.to_account_info(),
            },
            signer,
        ),
        units,
    )?;
    token_2022::freeze_account(CpiContext::new_with_signer(
        token_2022_id,
        FreezeAccount {
            account: ctx.accounts.investor_token.to_account_info(),
            mint: ctx.accounts.security_mint.to_account_info(),
            authority: pool.to_account_info(),
        },
        signer,
    ))?;

    emit!(Subscribed {
        pool: pool.key(),
        wallet: investor.wallet,
        units,
        amount_krw,
        investor_units: investor.units,
        investor_subscribed_krw: investor.subscribed_krw,
        sold_units: pool.sold_units,
    });
    Ok(())
}
