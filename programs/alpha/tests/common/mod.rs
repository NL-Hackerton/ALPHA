//! Shared LiteSVM fixture: deploys the program, creates the settlement mint
//! and wraps every instruction in a helper that returns the raw result.
#![allow(dead_code)]

use {
    alpha::{
        instructions::{CreatePoolArgs, RegisterVesselArgs, SubmitVoyageArgs},
        state::*,
    },
    anchor_lang::{
        prelude::Pubkey,
        solana_program::{
            bpf_loader_upgradeable, instruction::Instruction, program_pack::Pack,
            system_instruction, system_program,
        },
        AccountDeserialize, AccountSerialize, InstructionData, ToAccountMetas,
    },
    anchor_spl::{
        associated_token::{
            self, get_associated_token_address_with_program_id,
            spl_associated_token_account::instruction::create_associated_token_account,
        },
        token_2022::{
            self,
            spl_token_2022::{self, extension::ExtensionType},
        },
        token_interface::{Mint, TokenAccount},
    },
    litesvm::{
        types::{FailedTransactionMetadata, TransactionMetadata},
        LiteSVM,
    },
    solana_keypair::Keypair,
    solana_message::{Message, VersionedMessage},
    solana_signer::Signer,
    solana_transaction::versioned::VersionedTransaction,
};

/// Program build under test.
pub const CURRENT_PROGRAM: &[u8] =
    include_bytes!(concat!(env!("CARGO_TARGET_TMPDIR"), "/../deploy/alpha.so"));
/// Build deployed before the price spread method was added.
pub const V1_PROGRAM: &[u8] = include_bytes!("../fixtures/alpha-v1.so");
/// Low-sulphur (VLSFO) and high-sulphur (HSFO) fuel prices, KRW per tonne.
pub const VLSFO_PRICE: u64 = 1_062_286;
pub const HSFO_PRICE: u64 = 803_677;
/// Daily maximum consumption registered for the test scrubber vessel.
pub const SCRUBBER_DAILY_MAX_KG: u32 = 40_000;
/// Payable of `scrubber_voyage` at these prices (see `math.rs` tests).
pub const SCRUBBER_PAYABLE_KRW: u64 = 14_647_661;

/// Five segments on a scrubber vessel: three eligible (90,000 kg), one
/// short, one with the scrubber off. See `math.rs` for the hand calculation.
pub fn scrubber_voyage() -> Vec<NoonReport> {
    vec![
        report(1300, 240, 3000, 2),
        report(1300, 240, 2900, 9),
        report(1300, 120, 1500, 2),
        report(1300, 240, 2800, 3 | SCRUBBER_OFF_FLAG),
        report(0, 235, 3100, 1),
    ]
}

pub type TxResult = Result<TransactionMetadata, FailedTransactionMetadata>;

pub const POOL_ID: u64 = 1;
pub const IMO: u32 = 9_876_543;
pub const UNIT_PRICE_KRW: u64 = 10_000;
pub const TARGET_UNITS: u64 = 1_000;
/// min(absolute cap 100,000,000, 5% of 10,000,000) = 500,000 KRW = 50 units.
pub const INVESTOR_CAP_KRW: u64 = 500_000;
pub const FEE_BPS: u16 = 100;
pub const RESERVE_TARGET_KRW: u64 = 800_000;
pub const FUEL_PRICE: u64 = 850_000;
pub const EUA_PRICE: u64 = 105_000;
pub const PRICE_DATE: u32 = 20_261_207;
/// Payable of `mixed_voyage` at the prices above (see `math.rs` tests).
pub const MIXED_PAYABLE_KRW: u64 = 6_917_016;

/// Laden curve: FC = 32000 × (V / 14)^3 on 10.00..17.50 kn, whole kg.
pub const LADEN_CURVE: BaselineCurve = BaselineCurve {
    min_speed_centikn: 1000,
    step_centikn: 50,
    fuel_kg_per_day: [
        11_662, 13_500, 15_522, 17_736, 20_152, 22_777, 25_621, 28_693, 32_000, 35_552, 39_359,
        43_427, 47_767, 52_387, 57_295, 62_500,
    ],
    fit_a_micro: 11_661_808,
    fit_n_milli: 3_000,
    fit_r2_bps: 9_100,
    baseline_days: 420,
};

/// Ballast curve: 85% of the laden curve, whole kg.
pub const BALLAST_CURVE: BaselineCurve = BaselineCurve {
    min_speed_centikn: 1000,
    step_centikn: 50,
    fuel_kg_per_day: [
        9_913, 11_475, 13_194, 15_076, 17_129, 19_360, 21_778, 24_389, 27_200, 30_219, 33_455,
        36_913, 40_602, 44_529, 48_701, 53_125,
    ],
    fit_a_micro: 9_912_536,
    fit_n_milli: 3_000,
    fit_r2_bps: 8_800,
    baseline_days: 310,
};

pub fn legacy_token_program() -> Pubkey {
    anchor_spl::token::ID
}

pub fn token_2022_program() -> Pubkey {
    token_2022::ID
}

pub fn report(speed_centikn: u16, hours_x10: u8, fuel_10kg: u16, beaufort: u8) -> NoonReport {
    NoonReport {
        speed_centikn,
        hours_x10,
        fuel_10kg,
        beaufort,
    }
}

/// Four valid days and one day per filter (two for the speed range).
/// Hand-calculated totals: baseline 158,024 kg, actual 142,000 kg.
pub fn mixed_voyage() -> Vec<NoonReport> {
    vec![
        report(1400, 240, 2900, 3),
        report(1320, 240, 2400, 4),
        report(1475, 235, 3100, 5),
        report(1400, 240, 3300, 7),
        report(1350, 120, 1400, 2),
        report(950, 240, 900, 2),
        report(1760, 240, 6400, 1),
        report(1750, 240, 5800, 0),
    ]
}

/// Voyage summary whose totals equal the noon report sums.
pub fn voyage_args(voyage_no: u32, noon_reports: Vec<NoonReport>) -> SubmitVoyageArgs {
    let fuel_consumed_kg = noon_reports.iter().map(|r| r.fuel_10kg as u64 * 10).sum();
    let hours_at_sea_x10 = noon_reports.iter().map(|r| r.hours_x10 as u32).sum();
    SubmitVoyageArgs {
        voyage_no,
        departure_port: *b"KRPUS",
        arrival_port: *b"NLRTM",
        departure_ts: 1_790_000_000,
        arrival_ts: 1_790_000_000 + hours_at_sea_x10 as i64 * 360,
        distance_nm_x10: 108_000,
        hours_at_sea_x10,
        cargo_tonnes: 52_000,
        loading_condition: LoadingCondition::Laden,
        fuel_grade: FuelGrade::Hfo,
        fuel_consumed_kg,
        eu_coverage_bps: 5_000,
        report_hash: [7u8; 32],
        noon_reports,
    }
}

pub fn pool_args() -> CreatePoolArgs {
    CreatePoolArgs {
        pool_id: POOL_ID,
        name: "ALPHA Rotor Sail Pool 1".to_string(),
        unit_price_krw: UNIT_PRICE_KRW,
        target_units: TARGET_UNITS,
        investor_cap_krw: 100_000_000,
        investor_bps: 6_000,
        owner_bps: 3_000,
        reserve_bps: 1_000,
        reserve_target_krw: RESERVE_TARGET_KRW,
    }
}

pub struct Env {
    pub svm: LiteSVM,
    pub token_program: Pubkey,
    pub tkrw: Pubkey,
    /// IMO number of the vessel the vessel and voyage helpers address.
    pub imo: u32,
    /// Relayer: the only key holding SOL. Pays every fee and rent.
    pub payer: Keypair,
    pub admin: Keypair,
    pub manager: Keypair,
    pub provider: Keypair,
    pub verifier: Keypair,
    pub charterer: Keypair,
    pub owner: Keypair,
    pub recipient: Keypair,
}

impl Env {
    /// Deploys the program with `admin` as its upgrade authority. No mint,
    /// no config.
    pub fn bare(token_program: Pubkey) -> Self {
        Self::bare_with_program(token_program, CURRENT_PROGRAM)
    }

    /// Same as `bare`, running the given program build.
    pub fn bare_with_program(token_program: Pubkey, bytes: &[u8]) -> Self {
        let mut svm = LiteSVM::new();
        svm.add_program(alpha::id(), bytes).unwrap();

        let mut env = Env {
            svm,
            token_program,
            tkrw: Pubkey::default(),
            imo: IMO,
            payer: Keypair::new(),
            admin: Keypair::new(),
            manager: Keypair::new(),
            provider: Keypair::new(),
            verifier: Keypair::new(),
            charterer: Keypair::new(),
            owner: Keypair::new(),
            recipient: Keypair::new(),
        };
        // Role keys and investors hold no SOL.
        env.svm.airdrop(&env.payer.pubkey(), 100_000_000_000).unwrap();

        // LiteSVM deploys with no upgrade authority. ProgramData metadata is
        // bincode: u32 variant, u64 slot, Option<Pubkey> at offset 12.
        let program_data = env.program_data();
        let mut account = env.svm.get_account(&program_data).unwrap();
        account.data[12] = 1;
        account.data[13..45].copy_from_slice(env.admin.pubkey().as_ref());
        env.svm.set_account(program_data, account).unwrap();
        env
    }

    /// Creates the tKRW mint (authority `admin`, 0 decimals). With
    /// `with_extension` the Token-2022 mint carries a PermanentDelegate.
    pub fn create_settlement_mint(&mut self, with_extension: bool) {
        let mint = Keypair::new();
        let token_program = self.token_program;
        let extensions: &[ExtensionType] = if with_extension {
            &[ExtensionType::PermanentDelegate]
        } else {
            &[]
        };
        let mint_len = if with_extension {
            ExtensionType::try_calculate_account_len::<spl_token_2022::state::Mint>(extensions)
                .unwrap()
        } else {
            spl_token_2022::state::Mint::LEN
        };
        let mut ixs = vec![system_instruction::create_account(
            &self.payer.pubkey(),
            &mint.pubkey(),
            self.svm.minimum_balance_for_rent_exemption(mint_len),
            mint_len as u64,
            &token_program,
        )];
        if with_extension {
            ixs.push(
                spl_token_2022::instruction::initialize_permanent_delegate(
                    &token_program,
                    &mint.pubkey(),
                    &self.admin.pubkey(),
                )
                .unwrap(),
            );
        }
        ixs.push(
            spl_token_2022::instruction::initialize_mint2(
                &token_program,
                &mint.pubkey(),
                &self.admin.pubkey(),
                None,
                0,
            )
            .unwrap(),
        );
        self.send(&ixs, &[&mint]).unwrap();
        self.tkrw = mint.pubkey();
    }

    /// Zeroes both baseline curves of the current vessel in place: the
    /// state of a scrubber vessel registered before the daily maximum existed.
    pub fn clear_vessel_baseline(&mut self) {
        let address = self.vessel();
        let mut account = self.svm.get_account(&address).unwrap();
        let mut vessel = self.vessel_state();
        for curve in vessel.baseline.iter_mut() {
            *curve = BaselineCurve {
                min_speed_centikn: 0,
                step_centikn: 0,
                fuel_kg_per_day: [0; CURVE_POINTS],
                fit_a_micro: 0,
                fit_n_milli: 0,
                fit_r2_bps: 0,
                baseline_days: 0,
            };
        }
        let mut data = Vec::new();
        vessel.try_serialize(&mut data).unwrap();
        account.data[..data.len()].copy_from_slice(&data);
        self.svm.set_account(address, account).unwrap();
    }

    /// Replaces the program code in place, as an upgrade does. Every other
    /// account keeps its data.
    pub fn replace_program(&mut self, bytes: &[u8]) {
        self.svm.add_program(alpha::id(), bytes).unwrap();
    }

    /// Scrubber vessel (price spread method) under `self.imo`. The baseline
    /// curves are unused and zeroed except for the daily maximum slot.
    pub fn scrubber_vessel_args(&self) -> RegisterVesselArgs {
        let zero_curve = BaselineCurve {
            min_speed_centikn: 0,
            step_centikn: 0,
            fuel_kg_per_day: [0; CURVE_POINTS],
            fit_a_micro: 0,
            fit_n_milli: 0,
            fit_r2_bps: 0,
            baseline_days: 0,
        };
        let mut laden = zero_curve;
        laden.fuel_kg_per_day[DAILY_MAX_POINT] = SCRUBBER_DAILY_MAX_KG;
        RegisterVesselArgs {
            name: "MV Busan Scrubber".to_string(),
            device_kind: DEVICE_KIND_SCRUBBER,
            baseline: [laden, zero_curve],
            max_beaufort: 0,
            min_hours_x10: 230,
            bau_bps: 500,
            uncertainty_bps: 100,
            charterer_share_bps: 8_000,
            ..self.vessel_args()
        }
    }

    /// Approves a scrubber voyage: the VLSFO price goes in the fuel price
    /// argument and the HSFO price in the EUA price argument.
    pub fn verify_with_fuel_prices(&mut self, voyage_no: u32, vlsfo: u64, hsfo: u64) -> TxResult {
        let verifier = self.verifier.insecure_clone();
        self.verify_voyage_with(&verifier, voyage_no, true, 0, vlsfo, hsfo, PRICE_DATE)
    }

    pub fn program_data(&self) -> Pubkey {
        Pubkey::find_program_address(&[alpha::id().as_ref()], &bpf_loader_upgradeable::ID).0
    }

    /// Fee vault is the tKRW account of `self.admin` regardless of the signer.
    pub fn initialize_config_ix(&self, admin: &Pubkey) -> Instruction {
        Instruction::new_with_bytes(
            alpha::id(),
            &alpha::instruction::InitializeConfig {
                account_manager: self.manager.pubkey(),
                fee_bps: FEE_BPS,
            }
            .data(),
            alpha::accounts::InitializeConfig {
                admin: *admin,
                payer: self.payer.pubkey(),
                config: self.config(),
                settlement_mint: self.tkrw,
                fee_vault: self.tkrw_account(&self.admin.pubkey()),
                token_program: self.token_program,
                system_program: system_program::ID,
                program: alpha::id(),
                program_data: self.program_data(),
            }
            .to_account_metas(None),
        )
    }

    pub fn initialize_config_as(&mut self, admin: &Keypair) -> TxResult {
        let ix = self.initialize_config_ix(&admin.pubkey());
        self.send(&[ix], &[admin])
    }

    /// Program, tKRW mint under `token_program`, token accounts and config.
    pub fn new(token_program: Pubkey) -> Self {
        let mut env = Self::bare(token_program);
        env.create_settlement_mint(false);
        for wallet in [
            env.admin.pubkey(),
            env.owner.pubkey(),
            env.recipient.pubkey(),
            env.charterer.pubkey(),
        ] {
            env.create_tkrw_account(&wallet);
        }
        env.mint_tkrw(&env.charterer.pubkey(), 100_000_000);
        let admin = env.admin.insecure_clone();
        env.initialize_config_as(&admin).unwrap();
        env
    }

    /// Config, pool and vessel with the default arguments.
    pub fn with_pool(token_program: Pubkey) -> Self {
        let mut env = Self::new(token_program);
        env.create_pool(pool_args()).unwrap();
        env.register_vessel(env.vessel_args()).unwrap();
        env
    }

    /// Pool with investor A (50 units) and B (30 units), activated.
    pub fn with_active_pool(token_program: Pubkey) -> (Self, Keypair, Keypair) {
        let mut env = Self::with_pool(token_program);
        let a = env.new_investor(1_000_000);
        let b = env.new_investor(1_000_000);
        env.subscribe(&a, 50).unwrap();
        env.subscribe(&b, 30).unwrap();
        env.activate_pool().unwrap();
        (env, a, b)
    }

    // ---- transaction plumbing -------------------------------------------

    /// Transaction with the relayer as fee payer plus the given role signers.
    pub fn build_tx(&self, ixs: &[Instruction], signers: &[&Keypair]) -> VersionedTransaction {
        let message = Message::new_with_blockhash(
            ixs,
            Some(&self.payer.pubkey()),
            &self.svm.latest_blockhash(),
        );
        let mut all: Vec<&Keypair> = vec![&self.payer];
        for signer in signers {
            if all.iter().all(|known| known.pubkey() != signer.pubkey()) {
                all.push(signer);
            }
        }
        VersionedTransaction::try_new(VersionedMessage::Legacy(message), &all).unwrap()
    }

    /// Sends with the relayer as fee payer. The blockhash is rotated first
    /// so that a repeated identical instruction is a new transaction.
    pub fn send(&mut self, ixs: &[Instruction], signers: &[&Keypair]) -> TxResult {
        self.svm.expire_blockhash();
        let tx = self.build_tx(ixs, signers);
        self.svm.send_transaction(tx)
    }

    // ---- addresses ------------------------------------------------------

    pub fn config(&self) -> Pubkey {
        Pubkey::find_program_address(&[CONFIG_SEED], &alpha::id()).0
    }

    pub fn pool(&self) -> Pubkey {
        Pubkey::find_program_address(&[POOL_SEED, &POOL_ID.to_le_bytes()], &alpha::id()).0
    }

    fn pool_pda(&self, seed: &[u8]) -> Pubkey {
        Pubkey::find_program_address(&[seed, self.pool().as_ref()], &alpha::id()).0
    }

    pub fn security_mint(&self) -> Pubkey {
        self.pool_pda(MINT_SEED)
    }

    pub fn subscription_vault(&self) -> Pubkey {
        self.pool_pda(SUBSCRIPTION_VAULT_SEED)
    }

    pub fn vault(&self) -> Pubkey {
        self.pool_pda(VAULT_SEED)
    }

    pub fn reserve_vault(&self) -> Pubkey {
        self.pool_pda(RESERVE_VAULT_SEED)
    }

    pub fn vessel(&self) -> Pubkey {
        Pubkey::find_program_address(
            &[VESSEL_SEED, self.pool().as_ref(), &self.imo.to_le_bytes()],
            &alpha::id(),
        )
        .0
    }

    pub fn voyage(&self, voyage_no: u32) -> Pubkey {
        Pubkey::find_program_address(
            &[VOYAGE_SEED, self.vessel().as_ref(), &voyage_no.to_le_bytes()],
            &alpha::id(),
        )
        .0
    }

    pub fn investor(&self, wallet: &Pubkey) -> Pubkey {
        Pubkey::find_program_address(
            &[INVESTOR_SEED, self.pool().as_ref(), wallet.as_ref()],
            &alpha::id(),
        )
        .0
    }

    pub fn tkrw_account(&self, wallet: &Pubkey) -> Pubkey {
        get_associated_token_address_with_program_id(wallet, &self.tkrw, &self.token_program)
    }

    pub fn security_account(&self, wallet: &Pubkey) -> Pubkey {
        get_associated_token_address_with_program_id(
            wallet,
            &self.security_mint(),
            &token_2022::ID,
        )
    }

    // ---- token helpers --------------------------------------------------

    pub fn create_tkrw_account(&mut self, wallet: &Pubkey) {
        let ix = create_associated_token_account(
            &self.payer.pubkey(),
            wallet,
            &self.tkrw,
            &self.token_program,
        );
        self.send(&[ix], &[]).unwrap();
    }

    pub fn mint_tkrw(&mut self, wallet: &Pubkey, amount: u64) {
        let admin = self.admin.insecure_clone();
        let ix = spl_token_2022::instruction::mint_to(
            &self.token_program,
            &self.tkrw,
            &self.tkrw_account(wallet),
            &admin.pubkey(),
            &[],
            amount,
        )
        .unwrap();
        self.send(&[ix], &[&admin]).unwrap();
    }

    pub fn token_balance(&self, account: &Pubkey) -> u64 {
        self.token_account(account).amount
    }

    pub fn token_account(&self, account: &Pubkey) -> TokenAccount {
        let data = self.svm.get_account(account).unwrap().data;
        TokenAccount::try_deserialize(&mut &data[..]).unwrap()
    }

    pub fn tkrw_balance(&self, wallet: &Pubkey) -> u64 {
        self.token_balance(&self.tkrw_account(wallet))
    }

    pub fn security_supply(&self) -> u64 {
        let data = self.svm.get_account(&self.security_mint()).unwrap().data;
        Mint::try_deserialize(&mut &data[..]).unwrap().supply
    }

    // ---- state readers --------------------------------------------------

    fn read<T: AccountDeserialize>(&self, address: &Pubkey) -> T {
        let data = self.svm.get_account(address).unwrap().data;
        T::try_deserialize(&mut &data[..]).unwrap()
    }

    pub fn pool_state(&self) -> Pool {
        self.read(&self.pool())
    }

    pub fn vessel_state(&self) -> Vessel {
        self.read(&self.vessel())
    }

    pub fn voyage_state(&self, voyage_no: u32) -> Voyage {
        self.read(&self.voyage(voyage_no))
    }

    pub fn investor_state(&self, wallet: &Pubkey) -> Investor {
        self.read(&self.investor(wallet))
    }

    // ---- instructions ---------------------------------------------------

    pub fn create_pool_ix(&self, admin: &Pubkey, args: CreatePoolArgs) -> Instruction {
        Instruction::new_with_bytes(
            alpha::id(),
            &alpha::instruction::CreatePool { args }.data(),
            alpha::accounts::CreatePool {
                admin: *admin,
                payer: self.payer.pubkey(),
                config: self.config(),
                pool: self.pool(),
                security_mint: self.security_mint(),
                settlement_mint: self.tkrw,
                subscription_vault: self.subscription_vault(),
                vault: self.vault(),
                reserve_vault: self.reserve_vault(),
                proceeds_recipient: self.tkrw_account(&self.recipient.pubkey()),
                token_program: self.token_program,
                token_2022_program: token_2022::ID,
                system_program: system_program::ID,
            }
            .to_account_metas(None),
        )
    }

    pub fn create_pool(&mut self, args: CreatePoolArgs) -> TxResult {
        let admin = self.admin.insecure_clone();
        let ix = self.create_pool_ix(&admin.pubkey(), args);
        self.send(&[ix], &[&admin])
    }

    pub fn vessel_args(&self) -> RegisterVesselArgs {
        RegisterVesselArgs {
            imo: self.imo,
            name: "MV Busan Pioneer".to_string(),
            device_kind: 1,
            owner: self.owner.pubkey(),
            charterer: self.charterer.pubkey(),
            data_provider: self.provider.pubkey(),
            verifier: self.verifier.pubkey(),
            baseline: [LADEN_CURVE, BALLAST_CURVE],
            max_beaufort: 6,
            min_hours_x10: 230,
            bau_bps: 100,
            uncertainty_bps: 300,
            protocol_hash: [9u8; 32],
            charterer_share_bps: 7_000,
        }
    }

    pub fn register_vessel(&mut self, args: RegisterVesselArgs) -> TxResult {
        let admin = self.admin.insecure_clone();
        let vessel = Pubkey::find_program_address(
            &[VESSEL_SEED, self.pool().as_ref(), &args.imo.to_le_bytes()],
            &alpha::id(),
        )
        .0;
        let ix = Instruction::new_with_bytes(
            alpha::id(),
            &alpha::instruction::RegisterVessel { args }.data(),
            alpha::accounts::RegisterVessel {
                admin: admin.pubkey(),
                payer: self.payer.pubkey(),
                config: self.config(),
                pool: self.pool(),
                vessel,
                system_program: system_program::ID,
            }
            .to_account_metas(None),
        );
        self.send(&[ix], &[&admin])
    }

    pub fn approve_investor_as(&mut self, signer: &Keypair, wallet: &Pubkey, eligible: bool) -> TxResult {
        self.approve_investor_tier_as(signer, wallet, eligible, TIER_RETAIL)
    }

    pub fn approve_investor_tier_as(
        &mut self,
        signer: &Keypair,
        wallet: &Pubkey,
        eligible: bool,
        tier: u8,
    ) -> TxResult {
        let ix = Instruction::new_with_bytes(
            alpha::id(),
            &alpha::instruction::ApproveInvestor { eligible, tier }.data(),
            alpha::accounts::ApproveInvestor {
                account_manager: signer.pubkey(),
                payer: self.payer.pubkey(),
                config: self.config(),
                pool: self.pool(),
                wallet: *wallet,
                investor: self.investor(wallet),
                security_mint: self.security_mint(),
                investor_token: self.security_account(wallet),
                token_2022_program: token_2022::ID,
                associated_token_program: associated_token::ID,
                system_program: system_program::ID,
            }
            .to_account_metas(None),
        );
        self.send(&[ix], &[signer])
    }

    pub fn approve_investor(&mut self, wallet: &Pubkey, eligible: bool) -> TxResult {
        let manager = self.manager.insecure_clone();
        self.approve_investor_as(&manager, wallet, eligible)
    }

    /// Wallet with a tKRW account and no SOL, without eligibility.
    pub fn new_wallet(&mut self, tkrw: u64) -> Keypair {
        let wallet = Keypair::new();
        self.create_tkrw_account(&wallet.pubkey());
        if tkrw > 0 {
            self.mint_tkrw(&wallet.pubkey(), tkrw);
        }
        wallet
    }

    pub fn set_tier(&mut self, wallet: &Pubkey, tier: u8) -> TxResult {
        let manager = self.manager.insecure_clone();
        self.approve_investor_tier_as(&manager, wallet, true, tier)
    }

    /// Funded and approved professional investor (no per-investor cap).
    pub fn new_professional(&mut self, tkrw: u64) -> Keypair {
        let wallet = self.new_wallet(tkrw);
        self.set_tier(&wallet.pubkey(), TIER_PROFESSIONAL).unwrap();
        wallet
    }

    /// Funded and approved retail investor.
    pub fn new_investor(&mut self, tkrw: u64) -> Keypair {
        let wallet = self.new_wallet(tkrw);
        self.approve_investor(&wallet.pubkey(), true).unwrap();
        wallet
    }

    pub fn subscribe(&mut self, wallet: &Keypair, units: u64) -> TxResult {
        let manager = self.manager.insecure_clone();
        self.subscribe_as(&manager, wallet, units)
    }

    pub fn subscribe_as(&mut self, manager: &Keypair, wallet: &Keypair, units: u64) -> TxResult {
        let key = wallet.pubkey();
        let ix = Instruction::new_with_bytes(
            alpha::id(),
            &alpha::instruction::Subscribe { units }.data(),
            alpha::accounts::Subscribe {
                wallet: key,
                account_manager: manager.pubkey(),
                config: self.config(),
                pool: self.pool(),
                investor: self.investor(&key),
                security_mint: self.security_mint(),
                investor_token: self.security_account(&key),
                settlement_mint: self.tkrw,
                payer_token: self.tkrw_account(&key),
                subscription_vault: self.subscription_vault(),
                token_program: self.token_program,
                token_2022_program: token_2022::ID,
                associated_token_program: associated_token::ID,
            }
            .to_account_metas(None),
        );
        self.send(&[ix], &[wallet, manager])
    }

    pub fn activate_pool(&mut self) -> TxResult {
        let admin = self.admin.insecure_clone();
        let ix = Instruction::new_with_bytes(
            alpha::id(),
            &alpha::instruction::ActivatePool {}.data(),
            alpha::accounts::ActivatePool {
                admin: admin.pubkey(),
                config: self.config(),
                pool: self.pool(),
                settlement_mint: self.tkrw,
                subscription_vault: self.subscription_vault(),
                proceeds_recipient: self.tkrw_account(&self.recipient.pubkey()),
                token_program: self.token_program,
            }
            .to_account_metas(None),
        );
        self.send(&[ix], &[&admin])
    }

    pub fn submit_voyage_ix(&self, signer: &Pubkey, args: SubmitVoyageArgs) -> Instruction {
        Instruction::new_with_bytes(
            alpha::id(),
            &alpha::instruction::SubmitVoyage { args: args.clone() }.data(),
            alpha::accounts::SubmitVoyage {
                data_provider: *signer,
                payer: self.payer.pubkey(),
                vessel: self.vessel(),
                voyage: self.voyage(args.voyage_no),
                system_program: system_program::ID,
            }
            .to_account_metas(None),
        )
    }

    pub fn submit_voyage_as(&mut self, signer: &Keypair, args: SubmitVoyageArgs) -> TxResult {
        let ix = self.submit_voyage_ix(&signer.pubkey(), args);
        self.send(&[ix], &[signer])
    }

    pub fn submit_voyage(&mut self, args: SubmitVoyageArgs) -> TxResult {
        let provider = self.provider.insecure_clone();
        self.submit_voyage_as(&provider, args)
    }

    pub fn verify_voyage_as(&mut self, signer: &Keypair, voyage_no: u32, approve: bool, reason_code: u16) -> TxResult {
        self.verify_voyage_with(signer, voyage_no, approve, reason_code, FUEL_PRICE, EUA_PRICE, PRICE_DATE)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn verify_voyage_with(
        &mut self,
        signer: &Keypair,
        voyage_no: u32,
        approve: bool,
        reason_code: u16,
        fuel_price_krw_per_tonne: u64,
        eua_price_krw_per_tonne: u64,
        price_date: u32,
    ) -> TxResult {
        let ix = Instruction::new_with_bytes(
            alpha::id(),
            &alpha::instruction::VerifyVoyage {
                approve,
                reason_code,
                fuel_price_krw_per_tonne,
                eua_price_krw_per_tonne,
                price_date,
            }
            .data(),
            alpha::accounts::VerifyVoyage {
                verifier: signer.pubkey(),
                vessel: self.vessel(),
                voyage: self.voyage(voyage_no),
            }
            .to_account_metas(None),
        );
        self.send(&[ix], &[signer])
    }

    pub fn verify_voyage(&mut self, voyage_no: u32) -> TxResult {
        let verifier = self.verifier.insecure_clone();
        self.verify_voyage_as(&verifier, voyage_no, true, 0)
    }

    pub fn reject_voyage(&mut self, voyage_no: u32, reason_code: u16) -> TxResult {
        let verifier = self.verifier.insecure_clone();
        self.verify_voyage_as(&verifier, voyage_no, false, reason_code)
    }

    pub fn settle_voyage_as(&mut self, signer: &Keypair, voyage_no: u32) -> TxResult {
        let ix = Instruction::new_with_bytes(
            alpha::id(),
            &alpha::instruction::SettleVoyage {}.data(),
            alpha::accounts::SettleVoyage {
                charterer: signer.pubkey(),
                config: self.config(),
                pool: self.pool(),
                vessel: self.vessel(),
                voyage: self.voyage(voyage_no),
                settlement_mint: self.tkrw,
                charterer_token: self.tkrw_account(&signer.pubkey()),
                fee_vault: self.tkrw_account(&self.admin.pubkey()),
                reserve_vault: self.reserve_vault(),
                vault: self.vault(),
                owner_token: self.tkrw_account(&self.owner.pubkey()),
                token_program: self.token_program,
            }
            .to_account_metas(None),
        );
        self.send(&[ix], &[signer])
    }

    pub fn settle_voyage(&mut self, voyage_no: u32) -> TxResult {
        let charterer = self.charterer.insecure_clone();
        self.settle_voyage_as(&charterer, voyage_no)
    }

    /// Submits and verifies `mixed_voyage` as the next voyage.
    pub fn submit_and_verify_mixed(&mut self) -> u32 {
        let voyage_no = self.vessel_state().voyage_count + 1;
        self.submit_voyage(voyage_args(voyage_no, mixed_voyage())).unwrap();
        self.verify_voyage(voyage_no).unwrap();
        voyage_no
    }

    pub fn claim(&mut self, wallet: &Keypair) -> TxResult {
        let key = wallet.pubkey();
        let ix = Instruction::new_with_bytes(
            alpha::id(),
            &alpha::instruction::Claim {}.data(),
            alpha::accounts::Claim {
                wallet: key,
                pool: self.pool(),
                investor: self.investor(&key),
                settlement_mint: self.tkrw,
                vault: self.vault(),
                recipient_token: self.tkrw_account(&key),
                token_program: self.token_program,
            }
            .to_account_metas(None),
        );
        self.send(&[ix], &[wallet])
    }

    pub fn transfer_units(&mut self, from: &Keypair, to: &Pubkey, units: u64) -> TxResult {
        let manager = self.manager.insecure_clone();
        self.transfer_units_as(&manager, from, to, units)
    }

    pub fn transfer_units_as(
        &mut self,
        manager: &Keypair,
        from: &Keypair,
        to: &Pubkey,
        units: u64,
    ) -> TxResult {
        let key = from.pubkey();
        let ix = Instruction::new_with_bytes(
            alpha::id(),
            &alpha::instruction::TransferUnits { units }.data(),
            alpha::accounts::TransferUnits {
                wallet: key,
                account_manager: manager.pubkey(),
                config: self.config(),
                pool: self.pool(),
                from_investor: self.investor(&key),
                to_investor: self.investor(to),
                security_mint: self.security_mint(),
                from_token: self.security_account(&key),
                to_token: self.security_account(to),
                token_2022_program: token_2022::ID,
                associated_token_program: associated_token::ID,
            }
            .to_account_metas(None),
        );
        self.send(&[ix], &[from, manager])
    }

    pub fn reconcile_supply_as(&mut self, signer: &Keypair, registry_supply: u64) -> TxResult {
        let ix = Instruction::new_with_bytes(
            alpha::id(),
            &alpha::instruction::ReconcileSupply { registry_supply }.data(),
            alpha::accounts::ReconcileSupply {
                account_manager: signer.pubkey(),
                config: self.config(),
                pool: self.pool(),
                security_mint: self.security_mint(),
            }
            .to_account_metas(None),
        );
        self.send(&[ix], &[signer])
    }

    pub fn reconcile_supply(&mut self, registry_supply: u64) -> TxResult {
        let manager = self.manager.insecure_clone();
        self.reconcile_supply_as(&manager, registry_supply)
    }

    /// Plain Token-2022 `transfer_checked` signed by the holder, bypassing
    /// the program.
    pub fn direct_security_transfer(&mut self, from: &Keypair, to: &Pubkey, units: u64) -> TxResult {
        let ix = spl_token_2022::instruction::transfer_checked(
            &token_2022::ID,
            &self.security_account(&from.pubkey()),
            &self.security_mint(),
            &self.security_account(to),
            &from.pubkey(),
            &[],
            units,
            0,
        )
        .unwrap();
        self.send(&[ix], &[from])
    }
}

/// Asserts that the transaction failed with the named program error.
#[track_caller]
pub fn assert_alpha_err(result: TxResult, name: &str) {
    let failure = result.expect_err("transaction should fail");
    let needle = format!("Error Code: {name}.");
    assert!(
        failure.meta.logs.iter().any(|line| line.contains(&needle)),
        "expected {name}, got {:?}\n{}",
        failure.err,
        failure.meta.logs.join("\n")
    );
}

/// True when the program log contains an Anchor event (`Program data:`).
pub fn emitted_event(meta: &TransactionMetadata) -> bool {
    meta.logs.iter().any(|line| line.starts_with("Program data: "))
}
