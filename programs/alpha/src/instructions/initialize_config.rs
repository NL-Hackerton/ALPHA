use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::{errors::AlphaError, events::ConfigInitialized, state::*};

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    pub admin: Signer<'info>,
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        init,
        payer = payer,
        space = 8 + Config::INIT_SPACE,
        seeds = [CONFIG_SEED],
        bump
    )]
    pub config: Account<'info, Config>,
    #[account(mint::token_program = token_program)]
    pub settlement_mint: InterfaceAccount<'info, Mint>,
    #[account(
        token::mint = settlement_mint,
        token::token_program = token_program
    )]
    pub fee_vault: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

pub fn handle_initialize_config(ctx: Context<InitializeConfig>, account_manager: Pubkey, fee_bps: u16) -> Result<()> {
    require!(fee_bps <= BPS_DENOMINATOR, AlphaError::InvalidSplit);
    // All amounts are whole KRW; a settlement mint with decimals would
    // silently rescale every figure.
    require!(
        ctx.accounts.settlement_mint.decimals == 0,
        AlphaError::InvalidParameter
    );

    let config = &mut ctx.accounts.config;
    config.admin = ctx.accounts.admin.key();
    config.account_manager = account_manager;
    config.settlement_mint = ctx.accounts.settlement_mint.key();
    config.fee_vault = ctx.accounts.fee_vault.key();
    config.fee_bps = fee_bps;
    config.bump = ctx.bumps.config;

    emit!(ConfigInitialized {
        admin: config.admin,
        account_manager,
        settlement_mint: config.settlement_mint,
        fee_vault: config.fee_vault,
        fee_bps,
    });
    Ok(())
}
