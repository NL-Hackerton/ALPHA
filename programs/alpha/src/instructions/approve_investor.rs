use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::{self, get_associated_token_address_with_program_id, AssociatedToken},
    token_2022::Token2022,
};

use crate::{errors::AlphaError, events::InvestorApproved, state::*};

#[derive(Accounts)]
pub struct ApproveInvestor<'info> {
    pub account_manager: Signer<'info>,
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = account_manager @ AlphaError::UnauthorizedAccountManager
    )]
    pub config: Account<'info, Config>,
    #[account(
        seeds = [POOL_SEED, &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
        has_one = security_mint
    )]
    pub pool: Account<'info, Pool>,
    /// CHECK: Wallet being approved. Only its address is used.
    pub wallet: UncheckedAccount<'info>,
    #[account(
        init_if_needed,
        payer = payer,
        space = 8 + Investor::INIT_SPACE,
        seeds = [INVESTOR_SEED, pool.key().as_ref(), wallet.key().as_ref()],
        bump
    )]
    pub investor: Account<'info, Investor>,
    /// CHECK: Address is pinned by `has_one` on the pool; the ATA program
    /// validates it as a Token-2022 mint.
    pub security_mint: UncheckedAccount<'info>,
    /// CHECK: Must be the wallet's Token-2022 associated token account for
    /// the security mint. Created here if absent.
    #[account(
        mut,
        address = get_associated_token_address_with_program_id(
            &wallet.key(),
            &security_mint.key(),
            &token_2022_program.key(),
        )
    )]
    pub investor_token: UncheckedAccount<'info>,
    pub token_2022_program: Program<'info, Token2022>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn handle_approve_investor(ctx: Context<ApproveInvestor>, eligible: bool, tier: u8) -> Result<()> {
    require!(
        tier == TIER_RETAIL || tier == TIER_PROFESSIONAL,
        AlphaError::InvalidTier
    );
    // A holder above the cap cannot be reclassified as retail; the excess
    // must be transferred out first. A new Investor holds zero units.
    if tier == TIER_RETAIL {
        let pool = &ctx.accounts.pool;
        let holding_krw = ctx
            .accounts
            .investor
            .units
            .checked_mul(pool.unit_price_krw)
            .ok_or(AlphaError::MathOverflow)?;
        require!(
            holding_krw <= pool.investor_cap_krw,
            AlphaError::InvestorCapExceeded
        );
    }

    // DefaultAccountState(Frozen) on the mint makes the new account frozen;
    // it stays frozen outside program instructions.
    associated_token::create_idempotent(CpiContext::new(
        ctx.accounts.associated_token_program.key(),
        associated_token::Create {
            payer: ctx.accounts.payer.to_account_info(),
            associated_token: ctx.accounts.investor_token.to_account_info(),
            authority: ctx.accounts.wallet.to_account_info(),
            mint: ctx.accounts.security_mint.to_account_info(),
            system_program: ctx.accounts.system_program.to_account_info(),
            token_program: ctx.accounts.token_2022_program.to_account_info(),
        },
    ))?;

    let investor = &mut ctx.accounts.investor;
    // Balances and accrual state persist when eligibility is updated.
    investor.pool = ctx.accounts.pool.key();
    investor.wallet = ctx.accounts.wallet.key();
    investor.eligible = eligible;
    investor.tier = tier;
    investor.bump = ctx.bumps.investor;

    emit!(InvestorApproved {
        pool: investor.pool,
        investor: investor.key(),
        wallet: investor.wallet,
        token_account: ctx.accounts.investor_token.key(),
        eligible,
        tier,
    });
    Ok(())
}
