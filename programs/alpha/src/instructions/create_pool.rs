use anchor_lang::{prelude::*, system_program};
use anchor_spl::{
    token_2022::{
        self,
        spl_token_2022::{
            extension::ExtensionType,
            state::{AccountState, Mint as MintState},
        },
        Token2022,
    },
    token_interface::{
        self, DefaultAccountStateInitialize, InitializeMint2, Mint, PermanentDelegateInitialize,
        TokenAccount, TokenInterface,
    },
};

use crate::{errors::AlphaError, events::PoolCreated, state::*};

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct CreatePoolArgs {
    pub pool_id: u64,
    pub name: String,
    pub unit_price_krw: u64,
    pub target_units: u64,
    /// Absolute per-investor cap. The stored cap is the lower of this value
    /// and 5% of the issue.
    pub investor_cap_krw: u64,
    pub investor_bps: u16,
    pub owner_bps: u16,
    pub reserve_bps: u16,
    pub reserve_target_krw: u64,
}

#[derive(Accounts)]
#[instruction(args: CreatePoolArgs)]
pub struct CreatePool<'info> {
    pub admin: Signer<'info>,
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = admin @ AlphaError::UnauthorizedAdmin,
        has_one = settlement_mint
    )]
    pub config: Box<Account<'info, Config>>,
    #[account(
        init,
        payer = payer,
        space = 8 + Pool::INIT_SPACE,
        seeds = [POOL_SEED, &args.pool_id.to_le_bytes()],
        bump
    )]
    pub pool: Box<Account<'info, Pool>>,
    /// CHECK: Created and initialized in the handler as a Token-2022 mint.
    /// The seeds fix the address; the system program rejects an existing account.
    #[account(mut, seeds = [MINT_SEED, pool.key().as_ref()], bump)]
    pub security_mint: UncheckedAccount<'info>,
    #[account(mint::token_program = token_program)]
    pub settlement_mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        init,
        payer = payer,
        seeds = [SUBSCRIPTION_VAULT_SEED, pool.key().as_ref()],
        bump,
        token::mint = settlement_mint,
        token::authority = pool,
        token::token_program = token_program
    )]
    pub subscription_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        init,
        payer = payer,
        seeds = [VAULT_SEED, pool.key().as_ref()],
        bump,
        token::mint = settlement_mint,
        token::authority = pool,
        token::token_program = token_program
    )]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        init,
        payer = payer,
        seeds = [RESERVE_VAULT_SEED, pool.key().as_ref()],
        bump,
        token::mint = settlement_mint,
        token::authority = pool,
        token::token_program = token_program
    )]
    pub reserve_vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        token::mint = settlement_mint,
        token::token_program = token_program
    )]
    pub proceeds_recipient: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
    pub token_2022_program: Program<'info, Token2022>,
    pub system_program: Program<'info, System>,
}

pub fn handle_create_pool(ctx: Context<CreatePool>, args: CreatePoolArgs) -> Result<()> {
    require!(args.name.len() <= MAX_NAME_LEN, AlphaError::NameTooLong);
    require!(
        args.unit_price_krw > 0 && args.target_units > 0,
        AlphaError::InvalidAmount
    );
    // Reserve is taken first and the rest is split investor:owner, so the
    // three ratios must cover the net amount exactly and the investor:owner
    // divisor must be non-zero.
    let ratio_sum = args.investor_bps as u32 + args.owner_bps as u32 + args.reserve_bps as u32;
    require!(
        ratio_sum == BPS_DENOMINATOR as u32 && args.reserve_bps < BPS_DENOMINATOR,
        AlphaError::InvalidSplit
    );

    let issue_krw = args
        .target_units
        .checked_mul(args.unit_price_krw)
        .ok_or(AlphaError::MathOverflow)?;
    let statutory_cap =
        u64::try_from(issue_krw as u128 * INVESTOR_CAP_BPS as u128 / BPS_DENOMINATOR as u128)
            .map_err(|_| AlphaError::MathOverflow)?;
    let investor_cap_krw = args.investor_cap_krw.min(statutory_cap);

    let pool_key = ctx.accounts.pool.key();
    let mint_seeds: &[&[u8]] = &[MINT_SEED, pool_key.as_ref(), &[ctx.bumps.security_mint]];
    let token_2022_id = ctx.accounts.token_2022_program.key();

    // Extensions live in the mint's TLV area and must be written before the
    // base mint is initialized: allocate, init extensions, then init mint.
    let mint_len = ExtensionType::try_calculate_account_len::<MintState>(&[
        ExtensionType::DefaultAccountState,
        ExtensionType::PermanentDelegate,
    ])?;
    system_program::create_account(
        CpiContext::new_with_signer(
            ctx.accounts.system_program.key(),
            system_program::CreateAccount {
                from: ctx.accounts.payer.to_account_info(),
                to: ctx.accounts.security_mint.to_account_info(),
            },
            &[mint_seeds],
        ),
        Rent::get()?.minimum_balance(mint_len),
        mint_len as u64,
        &token_2022_id,
    )?;
    token_interface::default_account_state_initialize(
        CpiContext::new(
            token_2022_id,
            DefaultAccountStateInitialize {
                token_program_id: ctx.accounts.token_2022_program.to_account_info(),
                mint: ctx.accounts.security_mint.to_account_info(),
            },
        ),
        &AccountState::Frozen,
    )?;
    token_interface::permanent_delegate_initialize(
        CpiContext::new(
            token_2022_id,
            PermanentDelegateInitialize {
                token_program_id: ctx.accounts.token_2022_program.to_account_info(),
                mint: ctx.accounts.security_mint.to_account_info(),
            },
        ),
        &pool_key,
    )?;
    token_2022::initialize_mint2(
        CpiContext::new(
            token_2022_id,
            InitializeMint2 {
                mint: ctx.accounts.security_mint.to_account_info(),
            },
        ),
        0,
        &pool_key,
        Some(&pool_key),
    )?;

    let pool = &mut ctx.accounts.pool;
    pool.pool_id = args.pool_id;
    pool.name = args.name;
    pool.security_mint = ctx.accounts.security_mint.key();
    pool.subscription_vault = ctx.accounts.subscription_vault.key();
    pool.vault = ctx.accounts.vault.key();
    pool.reserve_vault = ctx.accounts.reserve_vault.key();
    pool.proceeds_recipient = ctx.accounts.proceeds_recipient.key();
    pool.unit_price_krw = args.unit_price_krw;
    pool.target_units = args.target_units;
    pool.sold_units = 0;
    pool.investor_cap_krw = investor_cap_krw;
    pool.investor_bps = args.investor_bps;
    pool.owner_bps = args.owner_bps;
    pool.reserve_bps = args.reserve_bps;
    pool.reserve_target_krw = args.reserve_target_krw;
    pool.acc_per_unit = 0;
    pool.total_distributed_krw = 0;
    pool.registry_supply = 0;
    pool.reconciled_at = 0;
    pool.supply_matches = false;
    pool.status = PoolStatus::Subscribing;
    pool.vessel_count = 0;
    pool.bump = ctx.bumps.pool;
    pool.mint_bump = ctx.bumps.security_mint;

    emit!(PoolCreated {
        pool: pool_key,
        pool_id: pool.pool_id,
        name: pool.name.clone(),
        security_mint: pool.security_mint,
        subscription_vault: pool.subscription_vault,
        vault: pool.vault,
        reserve_vault: pool.reserve_vault,
        proceeds_recipient: pool.proceeds_recipient,
        unit_price_krw: pool.unit_price_krw,
        target_units: pool.target_units,
        investor_cap_krw,
        investor_bps: pool.investor_bps,
        owner_bps: pool.owner_bps,
        reserve_bps: pool.reserve_bps,
        reserve_target_krw: pool.reserve_target_krw,
    });
    Ok(())
}
