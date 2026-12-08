use anchor_lang::prelude::*;

use crate::errors::AlphaError;

pub const CONFIG_SEED: &[u8] = b"config";
pub const POOL_SEED: &[u8] = b"pool";
pub const MINT_SEED: &[u8] = b"mint";
pub const SUBSCRIPTION_VAULT_SEED: &[u8] = b"sub_vault";
pub const VAULT_SEED: &[u8] = b"vault";
pub const RESERVE_VAULT_SEED: &[u8] = b"reserve";
pub const VESSEL_SEED: &[u8] = b"vessel";
pub const VOYAGE_SEED: &[u8] = b"voyage";
pub const INVESTOR_SEED: &[u8] = b"investor";

pub const BPS_DENOMINATOR: u16 = 10_000;
/// Scale of `Pool::acc_per_unit`.
pub const ACC_SCALE: u128 = 1_000_000_000_000;
pub const MAX_NAME_LEN: usize = 32;
pub const MAX_NOON_REPORTS: usize = 40;
/// Statutory share of the issue a single investor may hold, in bps.
pub const INVESTOR_CAP_BPS: u64 = 500;
pub const MAX_BEAUFORT: u8 = 12;
/// `Vessel::device_kind` of an exhaust gas scrubber. Selects the price
/// spread method; every other value uses the speed-fuel baseline method.
pub const DEVICE_KIND_SCRUBBER: u8 = 3;
/// Bit of `NoonReport::beaufort` that marks a segment during which the
/// scrubber was not operating. Accepted for scrubber vessels only; the low
/// seven bits still carry the Beaufort number.
pub const SCRUBBER_OFF_FLAG: u8 = 0x80;
/// Retail investor: `Pool::investor_cap_krw` applies.
pub const TIER_RETAIL: u8 = 1;
/// Professional investor: exempt from the per-investor cap.
pub const TIER_PROFESSIONAL: u8 = 2;
pub const CURVE_POINTS: usize = 16;
/// Baseline fits at or below this R² (bps) are not accepted.
pub const MIN_FIT_R2_BPS: u16 = 8_000;

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub account_manager: Pubkey,
    pub settlement_mint: Pubkey,
    pub fee_vault: Pubkey,
    pub fee_bps: u16,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum PoolStatus {
    Subscribing,
    Active,
    Closed,
}

#[account]
#[derive(InitSpace)]
pub struct Pool {
    pub pool_id: u64,
    #[max_len(MAX_NAME_LEN)]
    pub name: String,
    pub security_mint: Pubkey,
    pub subscription_vault: Pubkey,
    pub vault: Pubkey,
    pub reserve_vault: Pubkey,
    pub proceeds_recipient: Pubkey,
    pub unit_price_krw: u64,
    pub target_units: u64,
    pub sold_units: u64,
    pub investor_cap_krw: u64,
    pub investor_bps: u16,
    pub owner_bps: u16,
    pub reserve_bps: u16,
    pub reserve_target_krw: u64,
    pub acc_per_unit: u128,
    pub total_distributed_krw: u64,
    pub registry_supply: u64,
    pub reconciled_at: i64,
    pub supply_matches: bool,
    pub status: PoolStatus,
    pub vessel_count: u32,
    pub bump: u8,
    pub mint_bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Vessel {
    pub pool: Pubkey,
    pub imo: u32,
    #[max_len(MAX_NAME_LEN)]
    pub name: String,
    /// `DEVICE_KIND_SCRUBBER` selects the price spread method. Other values
    /// are classification codes the program does not interpret.
    pub device_kind: u8,
    pub owner: Pubkey,
    pub charterer: Pubkey,
    pub data_provider: Pubkey,
    pub verifier: Pubkey,
    /// Indexed by `LoadingCondition`: 0 = laden, 1 = ballast.
    pub baseline: [BaselineCurve; 2],
    pub max_beaufort: u8,
    pub min_hours_x10: u8,
    pub bau_bps: u16,
    pub uncertainty_bps: u16,
    pub protocol_hash: [u8; 32],
    pub charterer_share_bps: u16,
    pub voyage_count: u32,
    pub saved_fuel_kg: u64,
    pub avoided_co2_kg: u64,
    pub settled_krw: u64,
    pub bump: u8,
}

/// Pre-retrofit speed-fuel baseline for one loading condition.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub struct BaselineCurve {
    /// Speed of the first grid point. Point `j` is at
    /// `min_speed_centikn + j × step_centikn`.
    pub min_speed_centikn: u16,
    pub step_centikn: u16,
    /// 24-hour consumption at each grid speed, strictly increasing.
    pub fuel_kg_per_day: [u32; CURVE_POINTS],
    /// Regression `FC = a × V^n` the grid was sampled from. Recorded for
    /// off-chain cross-checking; only `fit_r2_bps` is checked on-chain.
    pub fit_a_micro: u64,
    pub fit_n_milli: u16,
    pub fit_r2_bps: u16,
    pub baseline_days: u16,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum LoadingCondition {
    Laden,
    Ballast,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum FuelGrade {
    Hfo,
    Lfo,
    MdoMgo,
    Lng,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum VoyageStatus {
    Submitted,
    Verified,
    Settled,
    Rejected,
}

impl Vessel {
    pub fn uses_price_spread(&self) -> bool {
        self.device_kind == DEVICE_KIND_SCRUBBER
    }

    /// Physical upper bound on a scrubber vessel's consumption, kg per 24
    /// hours. The price spread method does not use the baseline curves, so
    /// the bound is kept in the last grid slot of the laden curve to leave
    /// the account layout unchanged. Zero means no bound was registered.
    pub fn daily_max_fuel_kg(&self) -> u32 {
        self.baseline[DAILY_MAX_CURVE].fuel_kg_per_day[DAILY_MAX_POINT]
    }
}

/// Position of a scrubber vessel's daily maximum within `Vessel::baseline`.
pub const DAILY_MAX_CURVE: usize = 0;
pub const DAILY_MAX_POINT: usize = CURVE_POINTS - 1;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub struct NoonReport {
    pub speed_centikn: u16,
    pub hours_x10: u8,
    pub fuel_10kg: u16,
    pub beaufort: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Voyage {
    pub vessel: Pubkey,
    pub voyage_no: u32,
    pub departure_port: [u8; 5],
    pub arrival_port: [u8; 5],
    pub departure_ts: i64,
    pub arrival_ts: i64,
    pub distance_nm_x10: u32,
    pub hours_at_sea_x10: u32,
    pub cargo_tonnes: u32,
    pub loading_condition: LoadingCondition,
    pub fuel_grade: FuelGrade,
    pub fuel_consumed_kg: u64,
    pub eu_coverage_bps: u16,
    #[max_len(MAX_NOON_REPORTS)]
    pub noon_reports: Vec<NoonReport>,
    pub report_hash: [u8; 32],
    pub status: VoyageStatus,
    pub reason_code: u16,
    pub valid_days: u8,
    pub excluded_days: u8,
    pub baseline_fuel_kg: u64,
    pub adjusted_baseline_kg: u64,
    pub actual_fuel_kg: u64,
    pub creditable_saving_kg: u64,
    pub avoided_co2_kg: u64,
    pub fuel_saving_krw: u64,
    pub ets_saving_krw: u64,
    pub payable_krw: u64,
    pub emission_factor_x1000: u16,
    pub fuel_price_krw_per_tonne: u64,
    pub eua_price_krw_per_tonne: u64,
    pub price_date: u32,
    pub fee_krw: u64,
    pub reserve_krw: u64,
    pub investors_krw: u64,
    pub owner_krw: u64,
    pub submitted_by: Pubkey,
    pub verified_by: Pubkey,
    pub settled_by: Pubkey,
    pub submitted_at: i64,
    pub verified_at: i64,
    pub settled_at: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Investor {
    pub pool: Pubkey,
    pub wallet: Pubkey,
    pub eligible: bool,
    /// `TIER_RETAIL` or `TIER_PROFESSIONAL`.
    pub tier: u8,
    pub subscribed_krw: u64,
    pub units: u64,
    pub reward_debt: u128,
    pub claimable_krw: u64,
    pub claimed_krw: u64,
    pub bump: u8,
}

impl Investor {
    /// The per-investor cap binds every tier except professional.
    pub fn is_capped(&self) -> bool {
        self.tier != TIER_PROFESSIONAL
    }

    fn accrued(units: u64, acc_per_unit: u128) -> Result<u128> {
        Ok((units as u128)
            .checked_mul(acc_per_unit)
            .ok_or(AlphaError::MathOverflow)?
            / ACC_SCALE)
    }

    /// Moves the distribution accrued since the last checkpoint into
    /// `claimable_krw`. Must run before `units` changes so that the old
    /// balance earns exactly the distributions made while it was held.
    pub fn checkpoint(&mut self, acc_per_unit: u128) -> Result<()> {
        let accrued = Self::accrued(self.units, acc_per_unit)?;
        let pending = accrued
            .checked_sub(self.reward_debt)
            .ok_or(AlphaError::MathOverflow)?;
        let pending = u64::try_from(pending).map_err(|_| AlphaError::MathOverflow)?;
        self.claimable_krw = self
            .claimable_krw
            .checked_add(pending)
            .ok_or(AlphaError::MathOverflow)?;
        self.reward_debt = accrued;
        Ok(())
    }

    /// Sets the unit balance. `checkpoint` must have been called with the
    /// same `acc_per_unit` in this instruction.
    pub fn set_units(&mut self, units: u64, acc_per_unit: u128) -> Result<()> {
        self.units = units;
        self.reward_debt = Self::accrued(units, acc_per_unit)?;
        Ok(())
    }
}
