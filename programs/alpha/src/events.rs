use anchor_lang::prelude::*;

use crate::state::{BaselineCurve, FuelGrade, LoadingCondition};

#[event]
pub struct ConfigInitialized {
    pub admin: Pubkey,
    pub account_manager: Pubkey,
    pub settlement_mint: Pubkey,
    pub fee_vault: Pubkey,
    pub fee_bps: u16,
}

#[event]
pub struct PoolCreated {
    pub pool: Pubkey,
    pub pool_id: u64,
    pub name: String,
    pub security_mint: Pubkey,
    pub subscription_vault: Pubkey,
    pub vault: Pubkey,
    pub reserve_vault: Pubkey,
    pub proceeds_recipient: Pubkey,
    pub unit_price_krw: u64,
    pub target_units: u64,
    pub investor_cap_krw: u64,
    pub investor_bps: u16,
    pub owner_bps: u16,
    pub reserve_bps: u16,
    pub reserve_target_krw: u64,
}

#[event]
pub struct VesselRegistered {
    pub pool: Pubkey,
    pub vessel: Pubkey,
    pub imo: u32,
    pub name: String,
    pub device_kind: u8,
    pub owner: Pubkey,
    pub charterer: Pubkey,
    pub data_provider: Pubkey,
    pub verifier: Pubkey,
    pub baseline: [BaselineCurve; 2],
    pub max_beaufort: u8,
    pub min_hours_x10: u8,
    pub bau_bps: u16,
    pub uncertainty_bps: u16,
    pub protocol_hash: [u8; 32],
    pub charterer_share_bps: u16,
}

#[event]
pub struct InvestorApproved {
    pub pool: Pubkey,
    pub investor: Pubkey,
    pub wallet: Pubkey,
    pub token_account: Pubkey,
    pub eligible: bool,
    pub tier: u8,
}

#[event]
pub struct Subscribed {
    pub pool: Pubkey,
    pub wallet: Pubkey,
    pub units: u64,
    pub amount_krw: u64,
    pub investor_units: u64,
    pub investor_subscribed_krw: u64,
    pub sold_units: u64,
}

#[event]
pub struct PoolActivated {
    pub pool: Pubkey,
    pub sold_units: u64,
    pub proceeds_krw: u64,
    pub proceeds_recipient: Pubkey,
}

#[event]
pub struct VoyageSubmitted {
    pub vessel: Pubkey,
    pub voyage: Pubkey,
    pub voyage_no: u32,
    pub data_provider: Pubkey,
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
    pub noon_report_count: u8,
    pub report_hash: [u8; 32],
}

/// Carries every input, the curve, filter outcome and result of the saving calculation so
/// the figures can be recomputed from the event alone.
#[event]
pub struct VoyageVerified {
    pub vessel: Pubkey,
    pub voyage: Pubkey,
    pub voyage_no: u32,
    pub verifier: Pubkey,
    pub report_hash: [u8; 32],
    pub protocol_hash: [u8; 32],
    pub noon_report_count: u8,
    pub fuel_grade: FuelGrade,
    pub fuel_consumed_kg: u64,
    pub eu_coverage_bps: u16,
    pub loading_condition: LoadingCondition,
    /// Curve of the voyage's loading condition, as used in the calculation.
    pub baseline: BaselineCurve,
    pub max_beaufort: u8,
    pub min_hours_x10: u8,
    pub bau_bps: u16,
    pub uncertainty_bps: u16,
    pub charterer_share_bps: u16,
    pub emission_factor_x1000: u16,
    pub fuel_price_krw_per_tonne: u64,
    pub eua_price_krw_per_tonne: u64,
    pub price_date: u32,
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
}

#[event]
pub struct VoyageRejected {
    pub vessel: Pubkey,
    pub voyage: Pubkey,
    pub voyage_no: u32,
    pub verifier: Pubkey,
    pub reason_code: u16,
}

#[event]
pub struct VoyageSettled {
    pub pool: Pubkey,
    pub vessel: Pubkey,
    pub voyage: Pubkey,
    pub voyage_no: u32,
    pub charterer: Pubkey,
    pub payable_krw: u64,
    pub fee_krw: u64,
    pub reserve_krw: u64,
    pub investors_krw: u64,
    pub owner_krw: u64,
    pub sold_units: u64,
    pub acc_per_unit: u128,
    pub total_distributed_krw: u64,
}

#[event]
pub struct Claimed {
    pub pool: Pubkey,
    pub wallet: Pubkey,
    pub amount_krw: u64,
    pub claimed_krw: u64,
}

#[event]
pub struct UnitsTransferred {
    pub pool: Pubkey,
    pub from: Pubkey,
    pub to: Pubkey,
    pub units: u64,
    pub from_units: u64,
    pub to_units: u64,
}

#[event]
pub struct SupplyReconciled {
    pub pool: Pubkey,
    pub account_manager: Pubkey,
    pub registry_supply: u64,
    pub mint_supply: u64,
    pub supply_matches: bool,
    pub reconciled_at: i64,
}
