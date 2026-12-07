use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_2022::{self, FreezeAccount, ThawAccount, Token2022, TransferChecked},
    token_interface::{Mint, TokenAccount},
};

use crate::{errors::AlphaError, events::UnitsTransferred, state::*};

#[derive(Accounts)]
pub struct TransferUnits<'info> {
    pub wallet: Signer<'info>,
    /// A transfer reflects an entry the account manager made in the legal
    /// registry, so it co-signs with the sender.
    pub account_manager: Signer<'info>,
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = account_manager @ AlphaError::UnauthorizedAccountManager
    )]
    pub config: Box<Account<'info, Config>>,
    #[account(
        seeds = [POOL_SEED, &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
        has_one = security_mint
    )]
    pub pool: Box<Account<'info, Pool>>,
    #[account(
        mut,
        seeds = [INVESTOR_SEED, pool.key().as_ref(), wallet.key().as_ref()],
        bump = from_investor.bump
    )]
    pub from_investor: Box<Account<'info, Investor>>,
    // `dup` turns off Anchor's implicit duplicate check for this account so
    // that the handler's explicit `SelfTransfer` check is the one that fires.
    #[account(
        mut,
        dup,
        seeds = [INVESTOR_SEED, pool.key().as_ref(), to_investor.wallet.as_ref()],
        bump = to_investor.bump
    )]
    pub to_investor: Box<Account<'info, Investor>>,
    pub security_mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        mut,
        associated_token::mint = security_mint,
        associated_token::authority = wallet,
        associated_token::token_program = token_2022_program
    )]
    pub from_token: Box<InterfaceAccount<'info, TokenAccount>>,
    // Equals `from_token` only when the Investor accounts are equal, which
    // the handler rejects.
    #[account(
        mut,
        dup,
        associated_token::mint = security_mint,
        associated_token::authority = to_investor.wallet,
        associated_token::token_program = token_2022_program
    )]
    pub to_token: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_2022_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
}

pub fn handle_transfer_units(ctx: Context<TransferUnits>, units: u64) -> Result<()> {
    let pool = &ctx.accounts.pool;
    let from = &mut ctx.accounts.from_investor;
    let to = &mut ctx.accounts.to_investor;

    // The same Investor account on both sides would be written back twice
    // from two stale copies. This is the only guard: both receiver accounts
    // are marked `dup`.
    require_keys_neq!(from.key(), to.key(), AlphaError::SelfTransfer);
    require!(units > 0, AlphaError::InvalidAmount);
    require!(to.eligible, AlphaError::NotEligible);
    let from_units = from
        .units
        .checked_sub(units)
        .ok_or(AlphaError::InsufficientUnits)?;
    let to_units = to
        .units
        .checked_add(units)
        .ok_or(AlphaError::MathOverflow)?;
    let to_holding_krw = to_units
        .checked_mul(pool.unit_price_krw)
        .ok_or(AlphaError::MathOverflow)?;
    require!(
        !to.is_capped() || to_holding_krw <= pool.investor_cap_krw,
        AlphaError::InvestorCapExceeded
    );

    // Distributions accrued so far stay with the balances that earned them.
    from.checkpoint(pool.acc_per_unit)?;
    to.checkpoint(pool.acc_per_unit)?;
    from.set_units(from_units, pool.acc_per_unit)?;
    to.set_units(to_units, pool.acc_per_unit)?;

    let pool_id = pool.pool_id.to_le_bytes();
    let signer: &[&[&[u8]]] = &[&[POOL_SEED, &pool_id, &[pool.bump]]];
    let token_2022_id = ctx.accounts.token_2022_program.key();
    let mint = ctx.accounts.security_mint.to_account_info();
    let pool_info = pool.to_account_info();
    let holdings = [
        ctx.accounts.from_token.to_account_info(),
        ctx.accounts.to_token.to_account_info(),
    ];

    for account in &holdings {
        token_2022::thaw_account(CpiContext::new_with_signer(
            token_2022_id,
            ThawAccount {
                account: account.clone(),
                mint: mint.clone(),
                authority: pool_info.clone(),
            },
            signer,
        ))?;
    }
    // The pool PDA moves the units as the mint's permanent delegate; the
    // sender's signature authorizes the instruction, not the token transfer.
    token_2022::transfer_checked(
        CpiContext::new_with_signer(
            token_2022_id,
            TransferChecked {
                from: holdings[0].clone(),
                mint: mint.clone(),
                to: holdings[1].clone(),
                authority: pool_info.clone(),
            },
            signer,
        ),
        units,
        ctx.accounts.security_mint.decimals,
    )?;
    for account in &holdings {
        token_2022::freeze_account(CpiContext::new_with_signer(
            token_2022_id,
            FreezeAccount {
                account: account.clone(),
                mint: mint.clone(),
                authority: pool_info.clone(),
            },
            signer,
        ))?;
    }

    emit!(UnitsTransferred {
        pool: pool.key(),
        from: from.wallet,
        to: to.wallet,
        units,
        from_units,
        to_units,
    });
    Ok(())
}
