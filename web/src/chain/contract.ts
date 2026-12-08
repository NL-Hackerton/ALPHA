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
// - Methods reject with ChainError (web/src/chain/failures.ts): `message` is
//   one Korean line and `code` is a ChainErrorCode. A transaction the program
//   rejects is not an error; it resolves to a TxResult with `ok: false`.
//
// Changes
// - ChainErrorCode added; lookups of a missing pool, vessel or voyage reject
//   with code "not_found", RPC outages with "rpc_unavailable".
// - TxRecord gained `label`, `summary` and `args` (decoded instruction
//   arguments), so that one instruction can be shown as two actions
//   (approve_investor: 적격 승인 / 적격 해제).
// - Investor classes: tier 1 = 일반투자자 (per-investor cap applies), tier 2 =
//   전문투자자 (no cap). InvestorView gained `tierName` and `capApplies`.
// - ServiceStatus: `relayerLamports` is null when the balance is unknown;
//   `mutationsOpen`, `sessionsClosedReason` and `mutationsClosedReason` added.
// - submitVoyage, verifyVoyage, settleVoyage and activatePool reject with
//   code "refused" and send nothing when the voyage or pool is already past
//   that step. listTransactions caps `limit` at 100.
// - Read-your-writes: TxResult, TxRecord and SessionInfo carry the confirmed
//   `slot`. getPool, getVoyage and getInvestor take { minSlot } and answer
//   with ReadMeta (`slot` the node answered at, `stale` when it had not
//   reached minSlot in time).
// - Second saving method. SavingMethod ("baseline" | "priceSpread") is on
//   VesselView and VoyageView; a scrubber vessel is settled by the price
//   spread between low- and high-sulphur fuel. VoyageView.priceSpread holds
//   the display values of that method, NoonReportRow gained `scrubberOn` and
//   `excludedReason`. `excluded` keeps its three codes: a segment excluded
//   because the scrubber was idle has `excluded: null` and
//   `excludedReason: "스크러버 미가동"`, so screens should treat a non-null
//   excludedReason as the exclusion mark.
// - Visitor sessions of either method: createSession takes
//   { template: "baseline" | "priceSpread" } and SessionInfo carries
//   `template` and `method`.
// - Several reference pools: ServiceStatus.referencePools lists them all
//   (`referencePoolId` stays the first). createSession takes { template }.
// - Session composition: a professional investor and a retail counterparty
//   subscribe before the visitor. SessionInfo gained `parties` and
//   `unapprovedWallet`; `ineligibleWallet` now has an Investor account marked
//   not eligible, so a transfer to it fails with the program error
//   NotEligible, while `unapprovedWallet` has no Investor account at all.

export type Cluster = "localnet" | "devnet";

export type ChainErrorCode =
  | "not_found" // pool, vessel, voyage or fixture does not exist
  | "invalid_request" // malformed id, address, amount or transaction
  | "refused" // well-formed, but the current state makes the call pointless
  | "rpc_unavailable" // no response from the primary or the fallback RPC
  | "rpc_failed"; // the RPC answered with an error

export type PoolStatus = "Subscribing" | "Active" | "Closed";
export type VoyageStatus =
  | "NotSubmitted" // fixture exists, nothing on chain yet
  | "Submitted"
  | "Verified"
  | "Settled"
  | "Rejected";
export type LoadingCondition = "Laden" | "Ballast";
export type FuelGrade = "Hfo" | "Lfo" | "MdoMgo" | "Lng";
// How a vessel's saving is computed. "baseline": fuel saved against the
// pre-retrofit speed-fuel curve. "priceSpread" (scrubber): what the fuel burnt
// with the scrubber running would have cost as low-sulphur fuel, minus what
// it did cost as high-sulphur fuel.
export type SavingMethod = "baseline" | "priceSpread";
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

// Slot a read was answered at. `stale` is true when the caller asked for
// minSlot and the node had not reached it within the wait; the caller should
// read once more.
export interface ReadMeta {
  slot: number;
  stale: boolean;
}

export interface ReadOptions {
  // Answer from this slot or later, so that a read sees a transaction the
  // caller knows was confirmed in that slot.
  minSlot?: number;
}

export interface TxResult {
  signature: string;
  // Slot the transaction was confirmed in.
  slot: number;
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
  method: SavingMethod;
  // Coefficients of the price-spread method (stored on chain in bauBps and
  // uncertaintyBps); null for a baseline vessel. equivalenceBps corrects for
  // the heating value difference and the scrubber's own consumption.
  // dailyMaxFuelKg is the registered upper bound on consumption per 24 hours
  // (0 on vessels registered before the bound existed).
  priceSpread: { equivalenceBps: number; meteringErrorBps: number; dailyMaxFuelKg: number } | null;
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
  baseline: BaselineCurveView[]; // [Laden, Ballast]; all zero for a priceSpread vessel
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
  // Korean reason whenever the row is excluded, including "스크러버 미가동",
  // for which `excluded` has no code. null for a counted row.
  excludedReason: string | null;
  // Whether the scrubber ran in the segment; null for a baseline vessel.
  scrubberOn: boolean | null;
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

// Display values of a verified priceSpread voyage:
//   substituteCostKrw = eligibleFuelKg × VLSFO price × (1 − equivalenceBps)
//   actualCostKrw     = eligibleFuelKg × HSFO price
//   grossKrw          = max(0, substitute − actual), rounded down once
//   savingKrw         = grossKrw × (1 − meteringErrorBps)
//   payableKrw        = savingKrw × the vessel's chartererShareBps
// The stored values are also in VoyageSavings under their on-chain field
// names (actualFuelKg, creditableSavingKg, fuelSavingKrw; fuelPriceKrwPerTonne
// holds the VLSFO price and euaPriceKrwPerTonne the HSFO price).
export interface PriceSpreadView {
  eligibleFuelKg: number; // Q: high-sulphur fuel burnt with the scrubber running
  scrubberOffSegments: number; // report rows excluded because the scrubber was idle
  shortSegments: number; // report rows excluded for too few hours
  equivalenceBps: number;
  meteringErrorBps: number;
  vlsfoPriceKrwPerTonne: number;
  hsfoPriceKrwPerTonne: number;
  spreadKrwPerTonne: number; // VLSFO minus HSFO price
  substituteCostKrw: number; // what the same work would have cost on VLSFO
  actualCostKrw: number; // what the HSFO burnt did cost
  // The difference the saving is computed from. It is taken before rounding,
  // so it can be 1 KRW less than substituteCostKrw − actualCostKrw.
  grossKrw: number;
  creditableFuelKg: number; // Q less the metering error (display only)
  savingKrw: number;
  payableKrw: number;
}

export interface VoyageDistribution {
  feeKrw: number;
  reserveKrw: number;
  investorsKrw: number;
  ownerKrw: number;
}

export interface VoyageView {
  method: SavingMethod;
  priceSpread: PriceSpreadView | null; // null for baseline voyages and until Verified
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

export interface PoolView extends ReadMeta {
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

export interface InvestorView extends ReadMeta {
  poolId: string;
  wallet: string;
  exists: boolean;
  eligible: boolean;
  tier: number; // 1 = 일반투자자, 2 = 전문투자자, 0 while no Investor account exists
  tierName: string | null; // Korean class name, null while no Investor account exists
  capApplies: boolean; // false for 전문투자자
  subscribedKrw: number;
  units: number;
  holdingKrw: number; // units * unitPriceKrw
  // Room left for a further subscription, computed as the program checks it:
  // subscribe requires both subscribedKrw + amount <= cap and
  // (units + new units) * unitPriceKrw <= cap, so this is the smaller of the
  // two margins. Transferring units away lowers the holding but not
  // subscribedKrw, which the program never decreases; the margin therefore
  // does not grow back after a transfer. The unsold remainder of the pool
  // bounds it as well, and is the only bound when capApplies is false.
  remainingCapKrw: number;
  claimableKrw: number; // settled + pending accrual
  claimedKrw: number;
  tkrwBalance: number;
  tokenAccount: string | null;
  tokenAccountFrozen: boolean | null;
}

// Arguments decoded from the transaction's instruction. A field is present
// only for the instructions that carry it.
export interface TxArgs {
  wallet?: string; // approve_investor: the wallet whose eligibility changed
  eligible?: boolean; // approve_investor
  tier?: number; // approve_investor
  tierName?: string; // approve_investor, Korean investor class
  units?: number; // subscribe, transfer_units, direct token transfer
  registrySupply?: number; // supply reconciliation: units in the legal registry
  approve?: boolean; // verify_voyage
  amountKrw?: number; // tKRW grant
}

export interface TxRecord {
  signature: string;
  explorerUrl: string;
  blockTime: number;
  slot: number;
  instruction: string;
  // Korean action name; never a raw instruction name (mint_to -> 모의 원화 지급).
  label: string;
  // Korean one-phrase summary of the arguments (e.g. "1,000좌"), or null.
  summary: string | null;
  args: TxArgs;
  ok: boolean;
  error: TxError | null;
  feeLamports: number | null;
  computeUnits: number | null;
}

export interface SessionParty {
  wallet: string;
  tier: number;
  tierName: string;
  // Units subscribed for this party while the session was created.
  subscribedUnits: number;
}

export interface SessionInfo {
  poolId: string;
  investor: string;
  // A second eligible retail investor controlled by the server: the transfer
  // target. It can receive units only up to its own cap.
  counterparty: string;
  // Has an Investor account marked not eligible: a transfer to it is rejected
  // by the program with NotEligible.
  ineligibleWallet: string;
  // Was never approved and has no Investor account: a transfer to it is
  // rejected with Anchor AccountNotInitialized.
  unapprovedWallet: string;
  // Who holds the pool when the session starts. The institution is the
  // professional investor that subscribed most of the issue.
  parties: { investor: SessionParty; counterparty: SessionParty; institution: SessionParty };
  // feeLamports and computeUnits are null here for transactions that
  // succeeded: their receipts are not read during setup. listTransactions
  // reports them once fetched.
  setupTransactions: TxResult[];
  // What the pool was made from; `method` is how its vessels are settled.
  template: PoolTemplateName;
  method: SavingMethod;
  // Slot of the last setup transaction: reads of the new pool should ask for it.
  slot: number;
}

export interface ReferencePool {
  id: string;
  name: string; // display name, marked as mock
  method: SavingMethod;
}

// Which demo pool createSession builds, named after its saving method.
// "baseline" (default): three retrofit vessels and seven voyages.
// "priceSpread": one scrubber vessel and three voyages. Pool terms, the
// preset investors and every later call are the same for both.
export type PoolTemplateName = SavingMethod;

export interface SessionOptions {
  template?: PoolTemplateName;
}

export interface ServiceStatus {
  cluster: Cluster;
  programId: string;
  rpcHealthy: boolean;
  // null when the balance could not be read (rpcHealthy is false then).
  relayerLamports: number | null;
  // New sessions: relayer balance at or above the session threshold.
  sessionsOpen: boolean;
  sessionsClosedReason: "relayer_low" | "rpc_unavailable" | null;
  // Changes to existing sessions: relayer balance at or above the (lower)
  // mutation threshold, so that open sessions can still be finished after
  // new ones are stopped.
  mutationsOpen: boolean;
  mutationsClosedReason: "relayer_low" | "rpc_unavailable" | null;
  referencePoolId: string | null;
  // Every read-only reference pool, the one in referencePoolId first.
  referencePools: ReferencePool[];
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
  // fixture vessels), approve_investor for the visitor, the counterparty, the
  // institution and the ineligible wallet, subscriptions of the institution
  // and the counterparty, tKRW funding of the visitor and the charterer.
  createSession(investor: string, options?: SessionOptions): Promise<SessionInfo>;

  getPool(poolId: string, options?: ReadOptions): Promise<PoolView>;
  getVoyage(poolId: string, imo: number, voyageNo: number, options?: ReadOptions): Promise<VoyageView & ReadMeta>;
  getInvestor(poolId: string, wallet: string, options?: ReadOptions): Promise<InvestorView>;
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
