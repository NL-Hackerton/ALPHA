// Shared contract between the chain layer (web/src/chain/**) and the web UI
// (route handlers and screens). The chain layer implements ChainService; the
// UI depends only on the types in this file.
//
// Conventions
// - Public keys, signatures and pool ids cross this boundary as strings.
// - KRW amounts, kilograms and unit counts are JS numbers (all values fit in
//   2^53). u128 accumulators are decimal strings.
// - Timestamps are unix seconds (0 = not set). priceDate is YYYYMMDD.
// - Every string in `reason` fields is a single Korean line ready for display.

export type Cluster = "localnet" | "devnet";

export type PoolStatus = "Subscribing" | "Active" | "Closed";
export type VoyageStatus =
  | "NotSubmitted" // fixture exists, nothing on chain yet
  | "Submitted"
  | "Verified"
  | "Settled"
  | "Rejected";
export type LoadingCondition = "Laden" | "Ballast";
export type FuelGrade = "Hfo" | "Lfo" | "MdoMgo" | "Lng";
export type RoleName =
  | "admin"
  | "accountManager"
  | "dataProvider"
  | "verifier"
  | "charterer"
  | "owner"
  | "relayer";

export interface TxError {
  // Anchor/custom error code when the program returned one, else null.
  code: number | null;
  // Error name as declared in the program (e.g. "InvestorCapExceeded") or the
  // token program error name (e.g. "AccountFrozen").
  name: string;
  reason: string;
}

export interface TxResult {
  signature: string;
  ok: boolean;
  explorerUrl: string;
  instruction: string; // program instruction name, e.g. "subscribe"
  signedBy: RoleName[] | "investor"[] | (RoleName | "investor")[];
  feeLamports: number | null;
  computeUnits: number | null;
  error: TxError | null;
}

export interface BaselineCurveView {
  loadingCondition: LoadingCondition;
  minSpeedKn: number;
  maxSpeedKn: number;
  stepKn: number;
  fuelKgPerDay: number[]; // 16 grid points
  fitA: number; // kg/day coefficient of FC = a * V^n
  fitN: number;
  fitR2: number; // 0..1
  baselineDays: number;
}

export interface VesselView {
  address: string;
  imo: number;
  name: string; // on-chain name (ASCII)
  displayName: string; // Korean display name from fixtures, marked as mock
  shipType: string;
  dwt: number;
  deviceKind: string; // Korean device label
  deviceCostKrw: number;
  owner: string;
  charterer: string;
  dataProvider: string;
  verifier: string;
  baseline: BaselineCurveView[]; // [Laden, Ballast]
  maxBeaufort: number;
  minHours: number;
  bauBps: number;
  uncertaintyBps: number;
  chartererShareBps: number;
  protocolHash: string; // hex
  voyageCount: number; // submitted on chain
  savedFuelKg: number;
  avoidedCo2Kg: number;
  settledKrw: number;
}

export interface NoonReportRow {
  dateUtc: string; // ISO minute precision, from the fixture CSV
  distanceNm: number;
  hours: number;
  speedKn: number;
  beaufort: number;
  fuelTonnes: number;
  // Filled after verification (or by the reference implementation for
  // display of exclusion reasons); null before submission is decoded.
  excluded: null | "Beaufort" | "Hours" | "SpeedRange";
}

export interface VoyageSavings {
  validDays: number;
  excludedDays: number;
  baselineFuelKg: number;
  adjustedBaselineKg: number;
  actualFuelKg: number;
  creditableSavingKg: number;
  avoidedCo2Kg: number;
  emissionFactor: number; // tCO2 per tonne fuel
  fuelSavingKrw: number;
  etsSavingKrw: number;
  payableKrw: number;
  fuelPriceKrwPerTonne: number;
  euaPriceKrwPerTonne: number;
  priceDate: number;
}

export interface VoyageDistribution {
  feeKrw: number;
  reserveKrw: number;
  investorsKrw: number;
  ownerKrw: number;
}

export interface VoyageView {
  address: string | null; // null while NotSubmitted
  poolId: string;
  imo: number;
  voyageNo: number;
  status: VoyageStatus;
  // EU MRV Article 9 per-voyage items
  departurePort: string; // UN/LOCODE
  departurePortName: string;
  arrivalPort: string;
  arrivalPortName: string;
  departureTs: number;
  arrivalTs: number;
  distanceNm: number;
  hoursAtSea: number;
  cargoTonnes: number;
  loadingCondition: LoadingCondition;
  fuelGrade: FuelGrade;
  fuelConsumedKg: number;
  euCoverageBps: number; // 10000 intra-EEA, 5000 extra-EEA, 0 not covered
  reportHash: string; // hex SHA-256 of the source CSV
  noonReports: NoonReportRow[];
  savings: VoyageSavings | null; // null until Verified
  distribution: VoyageDistribution | null; // null until Settled
  rejectReasonCode: number | null;
  submittedBy: string | null;
  verifiedBy: string | null;
  settledBy: string | null;
  submittedAt: number;
  verifiedAt: number;
  settledAt: number;
  // True when the on-chain savings equal the reference implementation output
  // for the same inputs. null until Verified.
  matchesReference: boolean | null;
}

export interface PoolView {
  poolId: string;
  address: string;
  name: string;
  isReference: boolean;
  status: PoolStatus;
  securityMint: string;
  unitPriceKrw: number;
  targetUnits: number;
  soldUnits: number;
  investorCapKrw: number;
  investorBps: number;
  ownerBps: number;
  reserveBps: number;
  reserveTargetKrw: number;
  feeBps: number;
  chartererShareNote: number; // charterer_share_bps of the first vessel, for headline display
  subscriptionVaultKrw: number;
  vaultKrw: number;
  reserveKrw: number;
  totalDistributedKrw: number;
  accPerUnit: string;
  mintSupply: number;
  registrySupply: number;
  reconciledAt: number;
  supplyMatches: boolean;
  vessels: VesselView[];
  // All fixture voyages of the pool's vessels, in vessel then voyage order,
  // each with its current on-chain status.
  voyages: VoyageView[];
  totals: {
    savedFuelKg: number;
    avoidedCo2Kg: number;
    settledKrw: number;
    verifiedVoyages: number;
    settledVoyages: number;
  };
}

export interface InvestorView {
  poolId: string;
  wallet: string;
  exists: boolean;
  eligible: boolean;
  tier: number;
  subscribedKrw: number;
  units: number;
  holdingKrw: number; // units * unitPriceKrw
  remainingCapKrw: number;
  claimableKrw: number; // settled + pending accrual
  claimedKrw: number;
  tkrwBalance: number;
  tokenAccount: string | null;
  tokenAccountFrozen: boolean | null;
}

export interface TxRecord {
  signature: string;
  explorerUrl: string;
  blockTime: number;
  instruction: string;
  ok: boolean;
  error: TxError | null;
  feeLamports: number | null;
  computeUnits: number | null;
}

export interface SessionInfo {
  poolId: string;
  investor: string;
  // A second eligible investor controlled by the server (transfer target) and
  // a wallet that is not eligible (rejected transfer target).
  counterparty: string;
  ineligibleWallet: string;
  setupTransactions: TxResult[];
}

export interface ServiceStatus {
  cluster: Cluster;
  programId: string;
  rpcHealthy: boolean;
  relayerLamports: number;
  sessionsOpen: boolean; // false when the relayer balance is below the threshold
  referencePoolId: string | null;
  settlementMint: string;
  roles: Record<RoleName, string>; // public keys
}

export interface UnsignedTx {
  // Base64 legacy transaction, fee payer = relayer, already partially signed
  // by every server-side signer. The browser adds the investor signature.
  txBase64: string;
  instruction: string;
}

export interface ChainService {
  status(): Promise<ServiceStatus>;
  explorerTx(signature: string): string;
  explorerAddress(address: string): string;

  // Creates a fresh pool for one visitor: create_pool, register_vessel (all
  // fixture vessels), approve_investor for the visitor and the counterparty,
  // counterparty subscription, tKRW funding of the visitor and the charterer.
  createSession(investor: string): Promise<SessionInfo>;

  getPool(poolId: string): Promise<PoolView>;
  getVoyage(poolId: string, imo: number, voyageNo: number): Promise<VoyageView>;
  getInvestor(poolId: string, wallet: string): Promise<InvestorView>;
  // Most recent first. Includes failed transactions.
  listTransactions(poolId: string, limit?: number): Promise<TxRecord[]>;

  // Role actions, signed by server-held demo role keys.
  submitVoyage(poolId: string, imo: number, voyageNo: number): Promise<TxResult>;
  verifyVoyage(
    poolId: string,
    imo: number,
    voyageNo: number,
    approve: boolean,
    reasonCode?: number,
  ): Promise<TxResult>;
  settleVoyage(poolId: string, imo: number, voyageNo: number): Promise<TxResult>;
  activatePool(poolId: string): Promise<TxResult>;
  reconcileSupply(poolId: string, registrySupply: number): Promise<TxResult>;
  setEligibility(poolId: string, wallet: string, eligible: boolean): Promise<TxResult>;

  // Investor actions. The server builds and partially signs; the browser
  // signs with the investor key and posts the result to sendSigned.
  buildSubscribe(poolId: string, investor: string, units: number): Promise<UnsignedTx>;
  buildClaim(poolId: string, investor: string): Promise<UnsignedTx>;
  buildTransfer(poolId: string, from: string, to: string, units: number): Promise<UnsignedTx>;
  // Plain Token-2022 transfer_checked sent by the holder, bypassing the
  // program. It must fail because the accounts are frozen.
  buildDirectTokenTransfer(
    poolId: string,
    from: string,
    to: string,
    units: number,
  ): Promise<UnsignedTx>;
  // Sends without preflight so that rejected transactions land on chain and
  // keep a signature.
  sendSigned(txBase64: string): Promise<TxResult>;
}
