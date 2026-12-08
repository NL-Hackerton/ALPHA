use anchor_lang::prelude::*;

#[error_code]
pub enum AlphaError {
    #[msg("Split ratios are invalid")]
    InvalidSplit,
    #[msg("Pool is not open for subscription")]
    PoolNotOpen,
    #[msg("Investor is not eligible")]
    NotEligible,
    #[msg("Per-investor cap exceeded")]
    InvestorCapExceeded,
    #[msg("Pool target units exceeded")]
    PoolFull,
    #[msg("Signer is not the registered data provider")]
    UnauthorizedProvider,
    #[msg("Noon report totals do not match the voyage summary")]
    ReportMismatch,
    #[msg("Signer is not the registered verifier")]
    UnauthorizedVerifier,
    #[msg("Voyage is not verified")]
    VoyageNotVerified,
    #[msg("Voyage is already settled")]
    AlreadySettled,
    #[msg("Nothing to claim")]
    NothingToClaim,
    #[msg("Pool is not active")]
    PoolNotActive,
    #[msg("Signer is not the registered charterer")]
    UnauthorizedCharterer,
    #[msg("Signer is not the admin")]
    UnauthorizedAdmin,
    #[msg("Signer is not the account manager")]
    UnauthorizedAccountManager,
    #[msg("Voyage is not in the Submitted state")]
    InvalidVoyageStatus,
    #[msg("Noon report count must be between 1 and 40")]
    InvalidReportCount,
    #[msg("Arrival must be later than departure")]
    InvalidTimeRange,
    #[msg("EU coverage must be 0, 5000 or 10000 bps")]
    InvalidCoverage,
    #[msg("Beaufort number must be between 0 and 12")]
    InvalidBeaufort,
    #[msg("Voyage number must be the next in sequence")]
    InvalidVoyageNumber,
    #[msg("Amount must be greater than zero")]
    InvalidAmount,
    #[msg("Parameter out of range")]
    InvalidParameter,
    #[msg("Price must be greater than zero")]
    InvalidPrice,
    #[msg("Name exceeds the maximum length")]
    NameTooLong,
    #[msg("Insufficient units")]
    InsufficientUnits,
    #[msg("No units were sold")]
    NothingSold,
    #[msg("Baseline curve must have a positive step and strictly increasing fuel")]
    InvalidBaselineCurve,
    #[msg("Baseline regression fit is too weak (R2 must exceed 0.8)")]
    BaselineFitTooWeak,
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("Sender and receiver must differ")]
    SelfTransfer,
    #[msg("Settlement mint must not carry Token-2022 extensions")]
    UnsupportedSettlementMint,
    #[msg("Tier must be 1 (retail) or 2 (professional)")]
    InvalidTier,
    #[msg("Segment fuel exceeds the vessel's daily maximum for its hours")]
    FuelExceedsDailyMax,
    #[msg("Price spread voyages must report high-sulphur fuel oil (Hfo)")]
    InvalidFuelGrade,
}
