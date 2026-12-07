use anchor_lang::prelude::*;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

use crate::{errors::AlphaError, events::VoyageSettled, math, state::*};

#[derive(Accounts)]
pub struct SettleVoyage<'info> {
    pub charterer: Signer<'info>,
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = settlement_mint,
        has_one = fee_vault
    )]
    pub config: Box<Account<'info, Config>>,
    #[account(
        mut,
        seeds = [POOL_SEED, &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
        has_one = vault,
        has_one = reserve_vault
    )]
    pub pool: Box<Account<'info, Pool>>,
    #[account(
        mut,
        seeds = [VESSEL_SEED, pool.key().as_ref(), &vessel.imo.to_le_bytes()],
        bump = vessel.bump,
        has_one = pool,
        has_one = charterer @ AlphaError::UnauthorizedCharterer
    )]
    pub vessel: Box<Account<'info, Vessel>>,
    #[account(
        mut,
        seeds = [VOYAGE_SEED, vessel.key().as_ref(), &voyage.voyage_no.to_le_bytes()],
        bump = voyage.bump,
        has_one = vessel
    )]
    pub voyage: Box<Account<'info, Voyage>>,
    pub settlement_mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        mut,
        token::mint = settlement_mint,
        token::authority = charterer,
        token::token_program = token_program
    )]
    pub charterer_token: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(mut)]
    pub fee_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(mut)]
    pub reserve_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(mut)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        mut,
        token::mint = settlement_mint,
        token::authority = vessel.owner,
        token::token_program = token_program
    )]
    pub owner_token: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
}

impl<'info> SettleVoyage<'info> {
    fn pay(&self, to: &InterfaceAccount<'info, TokenAccount>, amount: u64) -> Result<()> {
        if amount == 0 {
            return Ok(());
        }
        token_interface::transfer_checked(
            CpiContext::new(
                self.token_program.key(),
                TransferChecked {
                    from: self.charterer_token.to_account_info(),
                    mint: self.settlement_mint.to_account_info(),
                    to: to.to_account_info(),
                    authority: self.charterer.to_account_info(),
                },
            ),
            amount,
            self.settlement_mint.decimals,
        )
    }
}

pub fn handle_settle_voyage(ctx: Context<SettleVoyage>) -> Result<()> {
    require!(
        ctx.accounts.pool.status == PoolStatus::Active,
        AlphaError::PoolNotActive
    );
    match ctx.accounts.voyage.status {
        VoyageStatus::Verified => {}
        VoyageStatus::Settled => return err!(AlphaError::AlreadySettled),
        VoyageStatus::Submitted | VoyageStatus::Rejected => {
            return err!(AlphaError::VoyageNotVerified)
        }
    }

    let payable_krw = ctx.accounts.voyage.payable_krw;
    let reserve_room = ctx
        .accounts
        .pool
        .reserve_target_krw
        .saturating_sub(ctx.accounts.reserve_vault.amount);
    let split = math::split_payable(
        payable_krw,
        ctx.accounts.config.fee_bps,
        ctx.accounts.pool.reserve_bps,
        ctx.accounts.pool.investor_bps,
        ctx.accounts.pool.owner_bps,
        reserve_room,
    )
    .ok_or(AlphaError::MathOverflow)?;

    ctx.accounts.pay(&ctx.accounts.fee_vault, split.fee)?;
    ctx.accounts.pay(&ctx.accounts.reserve_vault, split.to_reserve)?;
    ctx.accounts.pay(&ctx.accounts.vault, split.to_investors)?;
    ctx.accounts.pay(&ctx.accounts.owner_token, split.to_owner)?;

    let pool = &mut ctx.accounts.pool;
    // `sold_units > 0` is guaranteed by `activate_pool`. The floor leaves at
    // most `sold_units / 1e12` KRW per settlement undistributed in the vault,
    // so the vault always covers every claim.
    let increment = (split.to_investors as u128)
        .checked_mul(ACC_SCALE)
        .ok_or(AlphaError::MathOverflow)?
        .checked_div(pool.sold_units as u128)
        .ok_or(AlphaError::MathOverflow)?;
    pool.acc_per_unit = pool
        .acc_per_unit
        .checked_add(increment)
        .ok_or(AlphaError::MathOverflow)?;
    pool.total_distributed_krw = pool
        .total_distributed_krw
        .checked_add(split.to_investors)
        .ok_or(AlphaError::MathOverflow)?;

    let vessel = &mut ctx.accounts.vessel;
    vessel.settled_krw = vessel
        .settled_krw
        .checked_add(payable_krw)
        .ok_or(AlphaError::MathOverflow)?;

    let voyage = &mut ctx.accounts.voyage;
    voyage.status = VoyageStatus::Settled;
    voyage.fee_krw = split.fee;
    voyage.reserve_krw = split.to_reserve;
    voyage.investors_krw = split.to_investors;
    voyage.owner_krw = split.to_owner;
    voyage.settled_by = ctx.accounts.charterer.key();
    voyage.settled_at = Clock::get()?.unix_timestamp;

    emit!(VoyageSettled {
        pool: pool.key(),
        vessel: vessel.key(),
        voyage: voyage.key(),
        voyage_no: voyage.voyage_no,
        charterer: voyage.settled_by,
        payable_krw,
        fee_krw: split.fee,
        reserve_krw: split.to_reserve,
        investors_krw: split.to_investors,
        owner_krw: split.to_owner,
        sold_units: pool.sold_units,
        acc_per_unit: pool.acc_per_unit,
        total_distributed_krw: pool.total_distributed_krw,
    });
    Ok(())
}
