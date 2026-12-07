use anchor_lang::prelude::*;
use anchor_spl::{
    token_2022::{
        self,
        spl_token_2022::{
            extension::{BaseStateWithExtensions, StateWithExtensions},
            state::Mint as MintState,
        },
    },
    token_interface::{Mint, TokenAccount, TokenInterface},
};

use crate::{errors::AlphaError, events::ConfigInitialized, program::Alpha, state::*};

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
    /// Config is a singleton whose first writer becomes admin, so only the
    /// program's upgrade authority may create it.
    #[account(
        constraint = program.programdata_address()? == Some(program_data.key())
            @ AlphaError::UnauthorizedAdmin
    )]
    pub program: Program<'info, Alpha>,
    #[account(
        constraint = program_data.upgrade_authority_address == Some(admin.key())
            @ AlphaError::UnauthorizedAdmin
    )]
    pub program_data: Account<'info, ProgramData>,
}

pub fn handle_initialize_config(ctx: Context<InitializeConfig>, account_manager: Pubkey, fee_bps: u16) -> Result<()> {
    require!(fee_bps <= BPS_DENOMINATOR, AlphaError::InvalidSplit);
    // All amounts are whole KRW; a settlement mint with decimals would
    // silently rescale every figure.
    require!(
        ctx.accounts.settlement_mint.decimals == 0,
        AlphaError::InvalidParameter
    );

    // Transfer fees, hooks, a permanent delegate and similar extensions let
    // vault balances diverge from the recorded amounts.
    let mint_info = ctx.accounts.settlement_mint.to_account_info();
    if *mint_info.owner == token_2022::ID {
        let data = mint_info.try_borrow_data()?;
        let extensions = StateWithExtensions::<MintState>::unpack(&data)?.get_extension_types()?;
        require!(
            extensions.is_empty(),
            AlphaError::UnsupportedSettlementMint
        );
    }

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
