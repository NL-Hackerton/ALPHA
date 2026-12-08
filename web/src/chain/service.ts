// ChainService implementation (see contract.ts). Pure Node TypeScript: no
// Next.js imports and no file system access, so the root scripts and the
// Next server share this module.
//
// Invariants
// - The relayer is the fee payer and the rent payer of every transaction.
// - Nothing is simulated or filtered before sending: a transaction the
//   program rejects still lands on chain and keeps its signature.

import { randomBytes } from "node:crypto";

import { BN, utils } from "@anchor-lang/core";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createMintToInstruction,
  createTransferCheckedInstruction,
} from "@solana/spl-token";
import {
  ComputeBudgetProgram,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  type AccountInfo,
  type TransactionInstruction,
  type VersionedTransactionResponse,
} from "@solana/web3.js";

import type {
  ChainService,
  Cluster,
  InvestorView,
  PoolView,
  ReadMeta,
  ReadOptions,
  SavingMethod,
  SessionOptions,
  RoleName,
  ServiceStatus,
  SessionInfo,
  TxRecord,
  TxResult,
  UnsignedTx,
  VoyageView,
} from "./contract.ts";
import { ChainError } from "./failures.ts";
import referenceTransactions from "./fixtures/reference-transactions.json" with { type: "json" };
import {
  ALL_VESSELS,
  ALL_VOYAGES,
  POOL_TEMPLATES,
  PRICES,
  findVesselFixture,
  findVoyageFixture,
  protocolHash,
  type VesselFixture,
  type VoyageFixture,
} from "./fixtures.ts";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  CONFIG_ADDRESS,
  PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  alphaProgram,
  ataAddress,
  investorAddress,
  parsePoolId,
  poolAddresses,
  vesselAddress,
  voyageAddress,
  type ConfigAccount,
  type InvestorAccount,
  type PoolAddresses,
  type PoolAccount,
  type VesselAccount,
  type VoyageAccount,
} from "./program.ts";
import { DAILY_MAX_POINT, DEVICE_KIND_SCRUBBER } from "./reference/savings.ts";
import { ExpiredError, Rpc, describeTx, investorTierName, type DescribedTx } from "./rpc.ts";
import { pendingVoyageView, poolStatus, vesselView, voyageView } from "./views.ts";

export type ServerKeyName = RoleName | "counterparty" | "institution";

export interface ChainConfig {
  cluster: Cluster;
  rpcUrl: string;
  /** Fallback endpoints in order of preference, used when the primary is rate limited or down. */
  rpcFallbackUrls: string[];
  settlementMint: string;
  referencePoolId: string | null;
  /** Further read-only reference pools, after referencePoolId. */
  extraReferencePoolIds: string[];
  /** New sessions are refused while the relayer holds less than this. */
  sessionMinLamports: number;
  /** Changes to existing sessions are refused while the relayer holds less than this. */
  mutationMinLamports: number;
  /** 64-byte secret keys of the server-held demo keys. */
  secretKeys: Record<ServerKeyName, Uint8Array>;
}

/** Environment variable holding each server key as base64 of the 64-byte secret key. */
export const KEY_ENV: Record<ServerKeyName, string> = {
  admin: "ALPHA_KEY_ADMIN",
  accountManager: "ALPHA_KEY_ACCOUNT_MANAGER",
  dataProvider: "ALPHA_KEY_DATA_PROVIDER",
  verifier: "ALPHA_KEY_VERIFIER",
  charterer: "ALPHA_KEY_CHARTERER",
  owner: "ALPHA_KEY_OWNER",
  relayer: "ALPHA_KEY_RELAYER",
  counterparty: "ALPHA_KEY_COUNTERPARTY",
  institution: "ALPHA_KEY_INSTITUTION",
};

export const TIER_RETAIL = 1;
export const TIER_PROFESSIONAL = 2;

// Terms of every demo pool. Pool name, target and vessel parameters come
// from the fixtures. A professional investor takes most of the issue and a
// retail counterparty a small part, so that the visitor's share of each
// distribution stays in a realistic range.
export const SESSION_TERMS = {
  unitPriceKrw: 10_000,
  investorCapKrw: 30_000_000,
  reserveBps: 500,
  investorBps: 8075,
  ownerBps: 1425,
  reserveTargetKrw: 50_000_000,
  /** Units left unsold for the visitor; the professional investor (tier 2, no cap) takes the rest. */
  visitorRoomUnits: 5_000,
  /** Retail counterparty (tier 1): 500 units below the cap, so it can receive that many. */
  counterpartyUnits: 2_500,
  visitorTkrw: 50_000_000,
} as const;

// A session costs the relayer about 0.03 SOL on devnet from creation to the last
// voyage (measured by scripts/e2e.ts), so the session threshold leaves room
// to finish sessions that are already open.
const DEFAULT_SESSION_MIN_LAMPORTS = 300_000_000;
const DEFAULT_MUTATION_MIN_LAMPORTS = 20_000_000;
const MAX_TX_LIMIT = 100;
const MAX_REBUILDS = 1;
const DEFAULT_TX_LIMIT = 50;
const TX_FETCH_PER_CALL = 8;
const TX_FETCH_BUDGET_MS = 3_000;
const COMPUTE_UNIT_LIMIT = 400_000;
const TX_CACHE_LIMIT = 2_000;
const TOKEN_AMOUNT_OFFSET = 64;
const TOKEN_STATE_OFFSET = 108;
const TOKEN_STATE_FROZEN = 2;
const MINT_SUPPLY_OFFSET = 36;
const ACC_PRECISION = 1_000_000_000_000n;

export function loadChainConfigFromEnv(env: Record<string, string | undefined>): ChainConfig {
  const required = (name: string): string => {
    const value = env[name];
    if (value === undefined || value === "") throw new Error(`환경 변수 ${name}이 없음`);
    return value;
  };
  const optional = (name: string): string | null => {
    const value = env[name];
    return value === undefined || value === "" ? null : value;
  };

  const cluster = required("ALPHA_CLUSTER");
  if (cluster !== "localnet" && cluster !== "devnet") {
    throw new Error(`ALPHA_CLUSTER는 localnet 또는 devnet이어야 함: ${cluster}`);
  }
  const lamports = (name: string, fallback: number): number => {
    const text = optional(name);
    const value = text === null ? fallback : Number(text);
    if (!Number.isSafeInteger(value) || value < 0) throw new Error(`${name}가 0 이상의 정수가 아님: ${text}`);
    return value;
  };

  const secretKeys = {} as Record<ServerKeyName, Uint8Array>;
  for (const [role, name] of Object.entries(KEY_ENV) as [ServerKeyName, string][]) {
    const secret = Buffer.from(required(name), "base64");
    if (secret.length !== 64) throw new Error(`${name}은 64바이트 비밀키의 base64여야 함`);
    secretKeys[role] = secret;
  }

  return {
    cluster,
    rpcUrl: required("ALPHA_RPC_URL"),
    rpcFallbackUrls: (optional("ALPHA_RPC_FALLBACK_URL") ?? "")
      .split(",")
      .map((url) => url.trim())
      .filter((url) => url !== ""),
    settlementMint: required("ALPHA_SETTLEMENT_MINT"),
    referencePoolId: optional("ALPHA_REFERENCE_POOL_ID"),
    extraReferencePoolIds: (optional("ALPHA_REFERENCE_POOL_IDS") ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter((id) => id !== ""),
    sessionMinLamports: lamports("ALPHA_SESSION_MIN_LAMPORTS", DEFAULT_SESSION_MIN_LAMPORTS),
    mutationMinLamports: lamports("ALPHA_MUTATION_MIN_LAMPORTS", DEFAULT_MUTATION_MIN_LAMPORTS),
    secretKeys,
  };
}

/** submit_voyage arguments of a fixture voyage, exactly as the fixture states them. */
export function submitVoyageArgs(input: VoyageFixture["program_input"]) {
  return {
    voyageNo: input.voyage_no,
    departurePort: [...Buffer.from(input.departure_port, "ascii")],
    arrivalPort: [...Buffer.from(input.arrival_port, "ascii")],
    departureTs: new BN(input.departure_ts),
    arrivalTs: new BN(input.arrival_ts),
    distanceNmX10: input.distance_nm_x10,
    hoursAtSeaX10: input.hours_at_sea_x10,
    cargoTonnes: input.cargo_tonnes,
    loadingCondition: input.loading_condition === 0 ? { laden: {} } : { ballast: {} },
    fuelGrade: FUEL_GRADE_ARG[input.fuel_grade],
    fuelConsumedKg: new BN(input.fuel_consumed_kg),
    euCoverageBps: input.eu_coverage_bps,
    reportHash: [...Buffer.from(input.report_hash, "hex")],
    noonReports: input.noon_reports.map((report) => ({
      speedCentikn: report.speed_centikn,
      hoursX10: report.hours_x10,
      fuel10kg: report.fuel_10kg,
      beaufort: report.beaufort,
    })),
  };
}

function scrubberSlot(vessel: VesselFixture): typeof ZERO_CURVE {
  const fuelKgPerDay = [...ZERO_CURVE.fuelKgPerDay];
  fuelKgPerDay[DAILY_MAX_POINT] = vessel.daily_max_fuel_kg ?? 0;
  return { ...ZERO_CURVE, fuelKgPerDay };
}

function isScrubber(vessel: VesselFixture | undefined): boolean {
  return vessel?.device_kind_code === DEVICE_KIND_SCRUBBER;
}

function pubkey(value: string, label: string): PublicKey {
  try {
    return new PublicKey(value);
  } catch {
    throw new ChainError("invalid_request", `${label} 주소 형식이 잘못됨: ${value}`);
  }
}

function unitCount(units: number): BN {
  if (!Number.isSafeInteger(units) || units < 0) throw new ChainError("invalid_request", `수량은 0 이상의 정수여야 함: ${units}`);
  return new BN(units);
}

function tokenAmount(account: AccountInfo<Buffer> | null): number {
  return account === null ? 0 : Number(account.data.readBigUInt64LE(TOKEN_AMOUNT_OFFSET));
}

/** Appends a read-only account so that the transaction shows up in the pool's signature list. */
function tagWithPool(instruction: TransactionInstruction, pool: PublicKey): TransactionInstruction {
  instruction.keys.push({ pubkey: pool, isSigner: false, isWritable: false });
  return instruction;
}

/** One reference pool as bundled by scripts/seed-reference.ts. */
export interface BundledPool {
  poolId: string;
  /** Display name, marked as mock. */
  name: string;
  method: SavingMethod;
  records: TxRecord[];
}

/** web/src/chain/fixtures/reference-transactions.json: the reference pools of each cluster. */
export type ReferenceBundle = Partial<Record<Cluster, { pools: BundledPool[] }>>;

const ZERO_CURVE = {
  minSpeedCentikn: 0,
  stepCentikn: 0,
  fuelKgPerDay: new Array<number>(16).fill(0),
  fitAMicro: new BN(0),
  fitNMilli: 0,
  fitR2Bps: 0,
  baselineDays: 0,
};

interface Boot {
  /** Owner program of the tKRW mint (SPL Token or Token-2022). */
  tokenProgram: PublicKey;
  feeVault: PublicKey;
  feeBps: number;
}

export function createChainService(config: ChainConfig): ChainService {
  const rpc = new Rpc(config.cluster, [config.rpcUrl, ...config.rpcFallbackUrls]);
  const program = alphaProgram(rpc.connection);
  const settlementMint = pubkey(config.settlementMint, "정산 토큰 민트");

  const keys = Object.fromEntries(
    Object.entries(config.secretKeys).map(([name, secret]) => [name, Keypair.fromSecretKey(secret)]),
  ) as Record<ServerKeyName, Keypair>;
  const relayer = keys.relayer.publicKey;
  // The counterparty is a server-held investor, so it reports as "investor".
  const roleByAddress = new Map<string, RoleName>(
    (Object.keys(KEY_ENV) as ServerKeyName[])
      .filter((name): name is RoleName => name !== "counterparty")
      .map((name) => [keys[name].publicKey.toBase58(), name]),
  );

  const explorerSuffix =
    config.cluster === "devnet" ? "?cluster=devnet" : `?cluster=custom&customUrl=${encodeURIComponent(config.rpcUrl)}`;
  const explorerTx = (signature: string) => `https://explorer.solana.com/tx/${signature}${explorerSuffix}`;
  const explorerAddress = (address: string) => `https://explorer.solana.com/address/${address}${explorerSuffix}`;

  const decode = <T>(name: "config" | "pool" | "vessel" | "voyage" | "investor", account: AccountInfo<Buffer>): T =>
    program.coder.accounts.decode<T>(name, account.data);

  let bootPromise: Promise<Boot> | null = null;
  // Config and the tKRW mint never change after setup, so they are read once.
  function boot(): Promise<Boot> {
    bootPromise ??= (async () => {
      const [configInfo, mintInfo] = await rpc.call((connection) =>
        connection.getMultipleAccountsInfo([CONFIG_ADDRESS, settlementMint]),
      );
      if (configInfo === null) throw new Error("프로그램 설정이 초기화되지 않음(setup-cluster를 먼저 실행)");
      if (mintInfo === null) throw new Error(`정산 토큰 민트가 없음: ${settlementMint.toBase58()}`);
      const account = decode<ConfigAccount>("config", configInfo);
      if (!account.settlementMint.equals(settlementMint)) {
        throw new Error("ALPHA_SETTLEMENT_MINT가 온체인 설정의 정산 토큰과 다름");
      }
      return { tokenProgram: mintInfo.owner, feeVault: account.feeVault, feeBps: account.feeBps };
    })().catch((error: unknown) => {
      bootPromise = null;
      throw error;
    });
    return bootPromise;
  }

  const capByPool = new Map<string, number>();
  async function investorCap(pool: string): Promise<number | null> {
    const cached = capByPool.get(pool);
    if (cached !== undefined) return cached;
    const info = await rpc.call((connection) => connection.getAccountInfo(new PublicKey(pool)));
    if (info === null) return null;
    const cap = decode<PoolAccount>("pool", info).investorCapKrw.toNumber();
    capByPool.set(pool, cap);
    return cap;
  }

  function toResult(signature: string, described: DescribedTx): TxResult {
    const signedBy = [...new Set(described.signers.map((signer) => roleByAddress.get(signer) ?? "investor"))];
    return {
      signature,
      ok: described.ok,
      explorerUrl: explorerTx(signature),
      instruction: described.instruction,
      signedBy,
      feeLamports: described.feeLamports,
      computeUnits: described.computeUnits,
      error: described.error,
      slot: described.slot,
    };
  }

  // Confirmed transactions never change, so decoded records are kept by
  // signature: those this process sent itself, those a listing fetched, and
  // the reference pool's, which are bundled at seed time.
  const recordCache = new Map<string, TxRecord>();
  const referenceIds = [config.referencePoolId, ...config.extraReferencePoolIds].filter((id) => id !== null);
  // Name, method and records of the reference pools come from the bundle
  // written at seed time; a configured pool the bundle does not know is
  // listed without a name.
  const bundledPools = (referenceTransactions as ReferenceBundle)[config.cluster]?.pools ?? [];
  const referencePools = referenceIds.map((id) => {
    const bundled = bundledPools.find((pool) => pool.poolId === id);
    for (const record of bundled?.records ?? []) recordCache.set(record.signature, record);
    return { id, name: bundled?.name ?? "", method: bundled?.method ?? "baseline" };
  });

  function remember(signature: string, response: VersionedTransactionResponse, described: DescribedTx): TxRecord {
    const record: TxRecord = {
      signature,
      explorerUrl: explorerTx(signature),
      blockTime: response.blockTime ?? 0,
      slot: response.slot,
      instruction: described.instruction,
      label: described.label,
      summary: described.summary,
      args: described.args,
      ok: described.ok,
      error: described.error,
      feeLamports: described.feeLamports,
      computeUnits: described.computeUnits,
    };
    if (recordCache.size >= TX_CACHE_LIMIT) recordCache.clear();
    recordCache.set(signature, record);
    return record;
  }

  async function submit(tx: Transaction): Promise<TxResult> {
    if (tx.signature === null || tx.recentBlockhash === undefined) throw new Error("서명되지 않은 트랜잭션");
    const signature = utils.bytes.bs58.encode(tx.signature);
    await rpc.sendAndWait(tx.serialize(), signature, tx.recentBlockhash);
    const response = await rpc.receipt(signature);
    let described = describeTx(response, null);
    if (described.error?.name === "InvestorCapExceeded" && described.pool !== null) {
      described = describeTx(response, await investorCap(described.pool));
    }
    remember(signature, response, described);
    return toResult(signature, described);
  }

  async function buildTx(instructions: TransactionInstruction[], signers: ServerKeyName[]): Promise<Transaction> {
    const tx = new Transaction();
    tx.feePayer = relayer;
    tx.recentBlockhash = await rpc.latestBlockhash();
    // Two transactions with the same instructions and blockhash share one
    // signature, and the cluster would drop the second as a duplicate (for
    // example a settlement retried right after its rejection). A random
    // offset in the compute unit limit makes every transaction distinct.
    tx.add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: COMPUTE_UNIT_LIMIT + randomBytes(2).readUInt16LE() }),
      ...instructions,
    );
    tx.partialSign(keys.relayer, ...signers.map((name) => keys[name]));
    return tx;
  }

  // Signed by server keys only, so an expired transaction can be rebuilt.
  // That is safe only after expiry: before it, the first one could still land.
  async function rebuildOnExpiry<T>(
    instructions: TransactionInstruction[],
    signers: ServerKeyName[],
    send: (tx: Transaction) => Promise<T>,
  ): Promise<T> {
    for (let rebuilds = 0; ; rebuilds++) {
      try {
        return await send(await buildTx(instructions, signers));
      } catch (error) {
        if (!(error instanceof ExpiredError) || rebuilds >= MAX_REBUILDS) throw error;
      }
    }
  }

  function sendServerTx(instructions: TransactionInstruction[], signers: ServerKeyName[]): Promise<TxResult> {
    return rebuildOnExpiry(instructions, signers, submit);
  }

  // Session setup sends nine transactions. Reading each receipt would take
  // most of the time on a rate-limited endpoint, so a setup transaction that
  // succeeded is reported without fee and compute units; its receipt is
  // fetched in the background for the transaction list. A failed one is read
  // at once, because the reason is in its logs.
  function sendSetupTx(
    instruction: string,
    instructions: TransactionInstruction[],
    signers: ServerKeyName[],
  ): Promise<TxResult> {
    return rebuildOnExpiry(instructions, signers, async (tx) => {
      if (tx.signature === null || tx.recentBlockhash === undefined) throw new Error("서명되지 않은 트랜잭션");
      const signature = utils.bytes.bs58.encode(tx.signature);
      const { succeeded, slot } = await rpc.sendAndWait(tx.serialize(), signature, tx.recentBlockhash);
      if (!succeeded) {
        const response = await rpc.receipt(signature);
        const described = describeTx(response, SESSION_TERMS.investorCapKrw);
        remember(signature, response, described);
        return toResult(signature, described);
      }
      void requestBody(signature, SESSION_TERMS.investorCapKrw);
      return {
        signature,
        ok: true,
        explorerUrl: explorerTx(signature),
        instruction,
        signedBy: ["relayer", ...signers.map((name) => (name === "counterparty" || name === "institution" ? "investor" : name))],
        feeLamports: null,
        computeUnits: null,
        error: null,
        slot,
      };
    });
  }

  async function buildInvestorTx(
    instruction: string,
    instructions: TransactionInstruction[],
    signers: ServerKeyName[],
  ): Promise<UnsignedTx> {
    const tx = await buildTx(instructions, signers);
    return { txBase64: tx.serialize({ requireAllSignatures: false }).toString("base64"), instruction };
  }

  function subscribeInstruction(
    addresses: PoolAddresses,
    wallet: PublicKey,
    units: BN,
    tokenProgram: PublicKey,
  ): Promise<TransactionInstruction> {
    return program.methods
      .subscribe(units)
      .accountsStrict({
        wallet,
        accountManager: keys.accountManager.publicKey,
        config: CONFIG_ADDRESS,
        pool: addresses.pool,
        investor: investorAddress(addresses.pool, wallet),
        securityMint: addresses.securityMint,
        investorToken: ataAddress(wallet, addresses.securityMint, TOKEN_2022_PROGRAM_ID),
        settlementMint,
        payerToken: ataAddress(wallet, settlementMint, tokenProgram),
        subscriptionVault: addresses.subscriptionVault,
        tokenProgram,
        token2022Program: TOKEN_2022_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      })
      .instruction();
  }

  function approveInstruction(
    addresses: PoolAddresses,
    wallet: PublicKey,
    eligible: boolean,
    tier: number,
  ): Promise<TransactionInstruction> {
    return program.methods
      .approveInvestor(eligible, tier)
      .accountsStrict({
        accountManager: keys.accountManager.publicKey,
        payer: relayer,
        config: CONFIG_ADDRESS,
        pool: addresses.pool,
        wallet,
        investor: investorAddress(addresses.pool, wallet),
        securityMint: addresses.securityMint,
        investorToken: ataAddress(wallet, addresses.securityMint, TOKEN_2022_PROGRAM_ID),
        token2022Program: TOKEN_2022_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  function requireVoyageFixture(imo: number, voyageNo: number): VoyageFixture {
    const fixture = findVoyageFixture(imo, voyageNo);
    if (fixture === undefined) throw new ChainError("not_found", `없는 항차: IMO ${imo} ${voyageNo}항차`);
    return fixture;
  }

  async function status(): Promise<ServiceStatus> {
    // A failed balance read is reported as unknown, never as an empty relayer.
    const relayerLamports = await rpc.call((connection) => connection.getBalance(relayer)).catch(() => null);
    const roles = Object.fromEntries([...roleByAddress].map(([address, role]) => [role, address])) as Record<RoleName, string>;
    const closedBelow = (threshold: number) =>
      relayerLamports === null ? "rpc_unavailable" : relayerLamports < threshold ? "relayer_low" : null;
    const sessionsClosedReason = closedBelow(config.sessionMinLamports);
    const mutationsClosedReason = closedBelow(config.mutationMinLamports);
    return {
      cluster: config.cluster,
      programId: PROGRAM_ID.toBase58(),
      rpcHealthy: relayerLamports !== null,
      relayerLamports,
      sessionsOpen: sessionsClosedReason === null,
      sessionsClosedReason,
      mutationsOpen: mutationsClosedReason === null,
      mutationsClosedReason,
      referencePoolId: config.referencePoolId,
      referencePools,
      settlementMint: settlementMint.toBase58(),
      roles,
    };
  }

  async function createSession(investorAddressText: string, options?: SessionOptions): Promise<SessionInfo> {
    const template = POOL_TEMPLATES[options?.template ?? "baseline"];
    const visitor = pubkey(investorAddressText, "투자자");
    // A server-held key as the visitor would mix the visitor's holdings with a role or a preset investor.
    if (Object.values(keys).some((key) => key.publicKey.equals(visitor))) {
      throw new ChainError("invalid_request", "서버가 보관하는 키의 주소는 방문자 지갑으로 쓸 수 없음");
    }
    const [{ tokenProgram }, relayerLamports] = await Promise.all([
      boot(),
      rpc.call((connection) => connection.getBalance(relayer)),
    ]);
    if (relayerLamports < config.sessionMinLamports) {
      throw new ChainError(
        "refused",
        `릴레이어 잔액이 부족해 새 데모를 시작할 수 없음(잔액 ${(relayerLamports / 1e9).toFixed(3)} SOL, 기준 ${(config.sessionMinLamports / 1e9).toFixed(3)} SOL)`,
      );
    }

    const poolId = randomBytes(8).readBigUInt64LE();
    const addresses = poolAddresses(poolId);
    const admin = keys.admin.publicKey;
    const counterparty = keys.counterparty.publicKey;
    const institution = keys.institution.publicKey;
    // Fresh addresses whose keys are discarded: one is approved and then
    // marked not eligible (NotEligible), the other is never approved
    // (no Investor account).
    const ineligible = Keypair.generate().publicKey;
    const unapproved = Keypair.generate().publicKey;
    const charterer = keys.charterer.publicKey;
    const ownerToken = ataAddress(keys.owner.publicKey, settlementMint, tokenProgram);
    const capexTotal = template.vessels.reduce((sum, vessel) => sum + vessel.device_capex_krw, 0);
    const targetUnits = Math.floor(capexTotal / SESSION_TERMS.unitPriceKrw);
    const institutionUnits = targetUnits - SESSION_TERMS.visitorRoomUnits - SESSION_TERMS.counterpartyUnits;
    if (institutionUnits <= 0) throw new Error(`풀 목표 수량이 너무 작음: ${targetUnits}좌`);

    const createPool = await program.methods
      .createPool({
        poolId: new BN(poolId.toString()),
        name: template.name,
        unitPriceKrw: new BN(SESSION_TERMS.unitPriceKrw),
        targetUnits: new BN(targetUnits),
        investorCapKrw: new BN(SESSION_TERMS.investorCapKrw),
        investorBps: SESSION_TERMS.investorBps,
        ownerBps: SESSION_TERMS.ownerBps,
        reserveBps: SESSION_TERMS.reserveBps,
        reserveTargetKrw: new BN(SESSION_TERMS.reserveTargetKrw),
      })
      .accountsStrict({
        admin,
        payer: relayer,
        config: CONFIG_ADDRESS,
        pool: addresses.pool,
        securityMint: addresses.securityMint,
        settlementMint,
        subscriptionVault: addresses.subscriptionVault,
        vault: addresses.vault,
        reserveVault: addresses.reserveVault,
        proceedsRecipient: ownerToken,
        tokenProgram,
        token2022Program: TOKEN_2022_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .instruction();

    // tKRW for the visitor (subscription), the charterer (every fixture
    // voyage's payable) and the counterparty (its subscription).
    const funding: TransactionInstruction[] = [];
    const grants: [PublicKey, number][] = [
      [visitor, SESSION_TERMS.visitorTkrw],
      [charterer, template.payableTotalKrw],
      [counterparty, SESSION_TERMS.counterpartyUnits * SESSION_TERMS.unitPriceKrw],
      [institution, institutionUnits * SESSION_TERMS.unitPriceKrw],
    ];
    for (const [owner, amount] of grants) {
      const account = ataAddress(owner, settlementMint, tokenProgram);
      funding.push(
        createAssociatedTokenAccountIdempotentInstruction(relayer, account, owner, settlementMint, tokenProgram),
        tagWithPool(createMintToInstruction(settlementMint, account, admin, amount, [], tokenProgram), addresses.pool),
      );
    }

    // Wave 1: the pool and the funding do not depend on each other.
    const wave1 = await Promise.all([
      sendSetupTx(
        "create_pool",
        [
          createAssociatedTokenAccountIdempotentInstruction(relayer, ownerToken, keys.owner.publicKey, settlementMint, tokenProgram),
          createPool,
        ],
        ["admin"],
      ),
      sendSetupTx("mint_to", funding, ["admin"]),
    ]);
    assertSetup(wave1);

    // Wave 2: everything that needs the pool, in parallel.
    const registerVessels = template.vessels.map(async (vessel) => {
      const instruction = await program.methods
        .registerVessel({
          imo: vessel.imo,
          name: vessel.name,
          deviceKind: vessel.device_kind_code,
          owner: keys.owner.publicKey,
          charterer,
          dataProvider: keys.dataProvider.publicKey,
          verifier: keys.verifier.publicKey,
          // A scrubber vessel has no baseline: the two slots are zero-filled,
          // except for the last point of the first one, where the program
          // reads the vessel's daily maximum consumption.
          baseline:
            vessel.baseline.length === 0
              ? [scrubberSlot(vessel), ZERO_CURVE]
              : vessel.baseline.map((curve) => ({
                  minSpeedCentikn: curve.min_speed_centikn,
                  stepCentikn: curve.step_centikn,
                  fuelKgPerDay: curve.fuel_kg_per_day,
                  fitAMicro: new BN(curve.fit_a_micro),
                  fitNMilli: curve.fit_n_milli,
                  fitR2Bps: curve.fit_r2_bps,
                  baselineDays: curve.baseline_days,
                })),
          maxBeaufort: vessel.max_beaufort,
          minHoursX10: vessel.min_hours_x10,
          bauBps: vessel.bau_bps,
          uncertaintyBps: vessel.uncertainty_bps,
          protocolHash: [...protocolHash(vessel)],
          chartererShareBps: vessel.charterer_share_bps,
        })
        .accountsStrict({
          admin,
          payer: relayer,
          config: CONFIG_ADDRESS,
          pool: addresses.pool,
          vessel: vesselAddress(addresses.pool, vessel.imo),
          systemProgram: SystemProgram.programId,
        })
        .instruction();
      return sendSetupTx("register_vessel", [instruction], ["admin"]);
    });
    const approve = (wallet: PublicKey, eligible: boolean) =>
      approveInstruction(addresses, wallet, eligible, TIER_RETAIL).then((instruction) =>
        sendSetupTx("approve_investor", [instruction], ["accountManager"]),
      );
    const presubscribe = (name: "institution" | "counterparty", tier: number, units: number) =>
      Promise.all([
        approveInstruction(addresses, keys[name].publicKey, true, tier),
        subscribeInstruction(addresses, keys[name].publicKey, new BN(units), tokenProgram),
      ]).then((instructions) => sendSetupTx("subscribe", instructions, ["accountManager", name]));
    const wave2 = await Promise.all([
      ...registerVessels,
      approve(visitor, true),
      approve(ineligible, false),
      presubscribe("institution", TIER_PROFESSIONAL, institutionUnits),
      presubscribe("counterparty", TIER_RETAIL, SESSION_TERMS.counterpartyUnits),
    ]);
    assertSetup(wave2);

    const party = (wallet: PublicKey, tier: number, subscribedUnits: number) => ({
      wallet: wallet.toBase58(),
      tier,
      tierName: investorTierName(tier),
      subscribedUnits,
    });
    return {
      poolId: poolId.toString(),
      investor: visitor.toBase58(),
      counterparty: counterparty.toBase58(),
      ineligibleWallet: ineligible.toBase58(),
      unapprovedWallet: unapproved.toBase58(),
      parties: {
        investor: party(visitor, TIER_RETAIL, 0),
        counterparty: party(counterparty, TIER_RETAIL, SESSION_TERMS.counterpartyUnits),
        institution: party(institution, TIER_PROFESSIONAL, institutionUnits),
      },
      setupTransactions: [...wave1, ...wave2],
      template: template.key,
      method: template.method,
      slot: Math.max(...wave2.map((tx) => tx.slot)),
    };
  }

  async function getPool(poolId: string, options?: ReadOptions): Promise<PoolView> {
    const addresses = poolAddresses(parsePoolId(poolId));
    // Which template a pool was made from is read off the chain: the vessel
    // and voyage addresses of every template go into the one request, and
    // the pool consists of the vessels that exist.
    const vesselKeys = ALL_VESSELS.map((vessel) => vesselAddress(addresses.pool, vessel.imo));
    const voyageKeys = ALL_VOYAGES.map((voyage) =>
      voyageAddress(vesselAddress(addresses.pool, voyage.imo), voyage.voyage_no),
    );
    const [{ feeBps }, { infos, slot, stale }] = await Promise.all([
      boot(),
      rpc.accounts(
        [
          addresses.pool,
          addresses.securityMint,
          addresses.subscriptionVault,
          addresses.vault,
          addresses.reserveVault,
          ...vesselKeys,
          ...voyageKeys,
        ],
        options?.minSlot ?? null,
      ),
    ]);
    const [poolInfo, mintInfo, subscriptionInfo, vaultInfo, reserveInfo] = infos;
    if (poolInfo === null) throw new ChainError("not_found", `없는 풀: ${poolId}`);
    const pool = decode<PoolAccount>("pool", poolInfo);
    capByPool.set(addresses.pool.toBase58(), pool.investorCapKrw.toNumber());

    const vesselAccounts = new Map<number, VesselAccount>();
    const vessels = ALL_VESSELS.flatMap((fixture, index) => {
      const info = infos[5 + index];
      if (info === null) return [];
      const account = decode<VesselAccount>("vessel", info);
      vesselAccounts.set(fixture.imo, account);
      return [vesselView(vesselKeys[index], account, fixture)];
    });

    const voyages = ALL_VOYAGES.flatMap((fixture, index) => {
      const info = infos[5 + ALL_VESSELS.length + index];
      const vessel = vesselAccounts.get(fixture.imo);
      if (vessel === undefined) return [];
      if (info === null) return [pendingVoyageView(poolId, fixture)];
      return [voyageView(poolId, voyageKeys[index], vessel, decode<VoyageAccount>("voyage", info), fixture)];
    });

    return {
      slot,
      stale,
      poolId,
      address: addresses.pool.toBase58(),
      name: pool.name,
      isReference: referenceIds.includes(poolId),
      status: poolStatus(pool.status),
      securityMint: addresses.securityMint.toBase58(),
      unitPriceKrw: pool.unitPriceKrw.toNumber(),
      targetUnits: pool.targetUnits.toNumber(),
      soldUnits: pool.soldUnits.toNumber(),
      investorCapKrw: pool.investorCapKrw.toNumber(),
      investorBps: pool.investorBps,
      ownerBps: pool.ownerBps,
      reserveBps: pool.reserveBps,
      reserveTargetKrw: pool.reserveTargetKrw.toNumber(),
      feeBps,
      chartererShareNote: vessels[0]?.chartererShareBps ?? 0,
      subscriptionVaultKrw: tokenAmount(subscriptionInfo),
      vaultKrw: tokenAmount(vaultInfo),
      reserveKrw: tokenAmount(reserveInfo),
      totalDistributedKrw: pool.totalDistributedKrw.toNumber(),
      accPerUnit: pool.accPerUnit.toString(),
      mintSupply: mintInfo === null ? 0 : Number(mintInfo.data.readBigUInt64LE(MINT_SUPPLY_OFFSET)),
      registrySupply: pool.registrySupply.toNumber(),
      reconciledAt: pool.reconciledAt.toNumber(),
      supplyMatches: pool.supplyMatches,
      vessels,
      voyages,
      totals: {
        savedFuelKg: vessels.reduce((sum, vessel) => sum + vessel.savedFuelKg, 0),
        avoidedCo2Kg: vessels.reduce((sum, vessel) => sum + vessel.avoidedCo2Kg, 0),
        settledKrw: vessels.reduce((sum, vessel) => sum + vessel.settledKrw, 0),
        verifiedVoyages: voyages.filter((voyage) => voyage.status === "Verified" || voyage.status === "Settled").length,
        settledVoyages: voyages.filter((voyage) => voyage.status === "Settled").length,
      },
    };
  }

  async function getVoyage(poolId: string, imo: number, voyageNo: number, options?: ReadOptions): Promise<VoyageView & ReadMeta> {
    const fixture = requireVoyageFixture(imo, voyageNo);
    const vessel = vesselAddress(poolAddresses(parsePoolId(poolId)).pool, imo);
    const voyage = voyageAddress(vessel, voyageNo);
    const { infos, slot, stale } = await rpc.accounts([vessel, voyage], options?.minSlot ?? null);
    const [vesselInfo, voyageInfo] = infos;
    if (vesselInfo === null) throw new ChainError("not_found", `풀에 등록되지 않은 선박: IMO ${imo}`);
    const view =
      voyageInfo === null
        ? pendingVoyageView(poolId, fixture)
        : voyageView(
            poolId,
            voyage,
            decode<VesselAccount>("vessel", vesselInfo),
            decode<VoyageAccount>("voyage", voyageInfo),
            fixture,
          );
    return { ...view, slot, stale };
  }

  async function getInvestor(poolId: string, walletText: string, options?: ReadOptions): Promise<InvestorView> {
    const wallet = pubkey(walletText, "지갑");
    const addresses = poolAddresses(parsePoolId(poolId));
    const { tokenProgram } = await boot();
    const securityToken = ataAddress(wallet, addresses.securityMint, TOKEN_2022_PROGRAM_ID);
    const { infos, slot, stale } = await rpc.accounts(
      [addresses.pool, investorAddress(addresses.pool, wallet), securityToken, ataAddress(wallet, settlementMint, tokenProgram)],
      options?.minSlot ?? null,
    );
    const [poolInfo, investorInfo, securityInfo, tkrwInfo] = infos;
    if (poolInfo === null) throw new ChainError("not_found", `없는 풀: ${poolId}`);
    const pool = decode<PoolAccount>("pool", poolInfo);
    const unitPriceKrw = pool.unitPriceKrw.toNumber();
    const investorCapKrw = pool.investorCapKrw.toNumber();
    const investor = investorInfo === null ? null : decode<InvestorAccount>("investor", investorInfo);

    const units = investor?.units.toNumber() ?? 0;
    const subscribedKrw = investor?.subscribedKrw.toNumber() ?? 0;
    const holdingKrw = units * unitPriceKrw;
    const tier = investor?.tier ?? 0;
    // The program applies the per-investor cap to every tier except professional investors.
    const capApplies = tier !== TIER_PROFESSIONAL;
    // subscribe checks the subscription total and the holding against the cap separately.
    const capRoomKrw = Math.max(0, investorCapKrw - Math.max(subscribedKrw, holdingKrw));
    const poolRoomKrw = (pool.targetUnits.toNumber() - pool.soldUnits.toNumber()) * unitPriceKrw;
    // Same order as Investor::checkpoint: floor(units × acc / 1e12) − reward_debt + claimable.
    const accrued =
      investor === null
        ? 0n
        : (BigInt(units) * BigInt(pool.accPerUnit.toString())) / ACC_PRECISION - BigInt(investor.rewardDebt.toString());
    return {
      slot,
      stale,
      poolId,
      wallet: wallet.toBase58(),
      exists: investor !== null,
      eligible: investor?.eligible ?? false,
      tier,
      tierName: investor === null ? null : investorTierName(tier),
      capApplies,
      subscribedKrw,
      units,
      holdingKrw,
      remainingCapKrw: capApplies ? Math.min(capRoomKrw, poolRoomKrw) : poolRoomKrw,
      claimableKrw: Number(accrued) + (investor?.claimableKrw.toNumber() ?? 0),
      claimedKrw: investor?.claimedKrw.toNumber() ?? 0,
      tkrwBalance: tokenAmount(tkrwInfo),
      tokenAccount: securityInfo === null ? null : securityToken.toBase58(),
      tokenAccountFrozen: securityInfo === null ? null : securityInfo.data[TOKEN_STATE_OFFSET] === TOKEN_STATE_FROZEN,
    };
  }

  // Transaction bodies are the scarce resource on a public endpoint (10
  // getTransaction per 10 seconds, and a batch counts once per entry). A
  // listing asks only for bodies never seen before, a few per call and one
  // request each, and does not wait long for them: a body that arrives late
  // still lands in the cache and completes the record on a later call.
  const bodyRequests = new Map<string, Promise<void>>();
  function requestBody(signature: string, cap: number): Promise<void> {
    let request = bodyRequests.get(signature);
    if (request === undefined) {
      request = rpc
        .call((connection) =>
          connection.getTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }),
        )
        .then(
          (response) => {
            if (response !== null) remember(signature, response, describeTx(response, cap));
          },
          () => undefined,
        )
        .finally(() => bodyRequests.delete(signature));
      bodyRequests.set(signature, request);
    }
    return request;
  }

  async function listTransactions(poolId: string, requested: number = DEFAULT_TX_LIMIT): Promise<TxRecord[]> {
    if (!Number.isSafeInteger(requested) || requested < 1) {
      throw new ChainError("invalid_request", `조회 건수는 1 이상의 정수여야 함: ${requested}`);
    }
    const limit = Math.min(requested, MAX_TX_LIMIT);
    const pool = poolAddresses(parsePoolId(poolId)).pool;
    const [cap, signatures] = await Promise.all([
      investorCap(pool.toBase58()),
      rpc.call((connection) => connection.getSignaturesForAddress(pool, { limit }, "confirmed")),
    ]);
    if (cap === null) throw new ChainError("not_found", `없는 풀: ${poolId}`);
    const requests = signatures
      .filter((entry) => !recordCache.has(entry.signature))
      .slice(0, TX_FETCH_PER_CALL)
      .map((entry) => requestBody(entry.signature, cap));
    if (requests.length > 0) {
      await Promise.race([Promise.all(requests), new Promise((resolve) => setTimeout(resolve, TX_FETCH_BUDGET_MS))]);
    }

    return signatures.map((entry) => {
      const cached = recordCache.get(entry.signature);
      // Bundled records predate the slot field; the signature list has it.
      if (cached !== undefined) return cached.slot === entry.slot ? cached : { ...cached, slot: entry.slot };
      // No body yet: report what the signature list itself says and do not cache.
      return {
        signature: entry.signature,
        explorerUrl: explorerTx(entry.signature),
        blockTime: entry.blockTime ?? 0,
        slot: entry.slot,
        instruction: "unknown",
        label: "기타 트랜잭션",
        summary: null,
        args: {},
        ok: entry.err === null,
        error: entry.err === null ? null : { code: null, name: "Unknown", reason: "트랜잭션 실행 실패" },
        feeLamports: null,
        computeUnits: null,
      };
    });
  }

  // State of a voyage account as the lower-case variant name, or null while it does not exist.
  async function voyageState(voyage: PublicKey): Promise<string | null> {
    const info = await rpc.call((connection) => connection.getAccountInfo(voyage));
    return info === null ? null : Object.keys(decode<VoyageAccount>("voyage", info).status)[0];
  }

  // The role actions below refuse a call that could change nothing (already
  // submitted, verified, settled or active) before sending, so that repeats
  // cannot drain the relayer. Every other rejection is left to the program
  // and lands on chain.
  async function submitVoyage(poolId: string, imo: number, voyageNo: number): Promise<TxResult> {
    const input = requireVoyageFixture(imo, voyageNo).program_input;
    const pool = poolAddresses(parsePoolId(poolId)).pool;
    const vessel = vesselAddress(pool, imo);
    if ((await voyageState(voyageAddress(vessel, voyageNo))) !== null) {
      throw new ChainError("refused", "이미 제출된 항차");
    }
    const instruction = await program.methods
      .submitVoyage(submitVoyageArgs(input))
      .accountsStrict({
        dataProvider: keys.dataProvider.publicKey,
        payer: relayer,
        vessel,
        voyage: voyageAddress(vessel, voyageNo),
        systemProgram: SystemProgram.programId,
      })
      .instruction();
    return sendServerTx([tagWithPool(instruction, pool)], ["dataProvider"]);
  }

  async function verifyVoyage(
    poolId: string,
    imo: number,
    voyageNo: number,
    approve: boolean,
    reasonCode: number = 0,
  ): Promise<TxResult> {
    const grade = requireVoyageFixture(imo, voyageNo).program_input.fuel_grade;
    // A scrubber vessel takes the low-sulphur price as the fuel price and the
    // high-sulphur price in the allowance price argument.
    const scrubber = isScrubber(findVesselFixture(imo));
    const fuelPrice = PRICES.fuel_price_krw_per_tonne[scrubber ? "LFO" : grade];
    const secondPrice = scrubber ? PRICES.fuel_price_krw_per_tonne.HFO : PRICES.eua_price_krw_per_tonne;
    if (fuelPrice === undefined || secondPrice === undefined) throw new Error(`가격 자료에 없는 연료 등급: ${grade}`);
    const pool = poolAddresses(parsePoolId(poolId)).pool;
    const vessel = vesselAddress(pool, imo);
    const state = await voyageState(voyageAddress(vessel, voyageNo));
    if (state === "rejected") throw new ChainError("refused", "이미 반려된 항차");
    if (state !== null && state !== "submitted") throw new ChainError("refused", "이미 검증된 항차");
    const instruction = await program.methods
      .verifyVoyage(approve, reasonCode, new BN(fuelPrice), new BN(secondPrice), PRICES.price_date)
      .accountsStrict({
        verifier: keys.verifier.publicKey,
        vessel,
        voyage: voyageAddress(vessel, voyageNo),
      })
      .instruction();
    return sendServerTx([tagWithPool(instruction, pool)], ["verifier"]);
  }

  async function settleVoyage(poolId: string, imo: number, voyageNo: number): Promise<TxResult> {
    const addresses = poolAddresses(parsePoolId(poolId));
    const { tokenProgram, feeVault } = await boot();
    const vessel = vesselAddress(addresses.pool, imo);
    if ((await voyageState(voyageAddress(vessel, voyageNo))) === "settled") {
      throw new ChainError("refused", "이미 정산된 항차");
    }
    const owner = keys.owner.publicKey;
    const ownerToken = ataAddress(owner, settlementMint, tokenProgram);
    const instruction = await program.methods
      .settleVoyage()
      .accountsStrict({
        charterer: keys.charterer.publicKey,
        config: CONFIG_ADDRESS,
        pool: addresses.pool,
        vessel,
        voyage: voyageAddress(vessel, voyageNo),
        settlementMint,
        chartererToken: ataAddress(keys.charterer.publicKey, settlementMint, tokenProgram),
        feeVault,
        reserveVault: addresses.reserveVault,
        vault: addresses.vault,
        ownerToken,
        tokenProgram,
      })
      .instruction();
    return sendServerTx(
      [createAssociatedTokenAccountIdempotentInstruction(relayer, ownerToken, owner, settlementMint, tokenProgram), instruction],
      ["charterer"],
    );
  }

  async function activatePool(poolId: string): Promise<TxResult> {
    const addresses = poolAddresses(parsePoolId(poolId));
    const { tokenProgram } = await boot();
    const info = await rpc.call((connection) => connection.getAccountInfo(addresses.pool));
    if (info === null) throw new ChainError("not_found", `없는 풀: ${poolId}`);
    if (poolStatus(decode<PoolAccount>("pool", info).status) !== "Subscribing") {
      throw new ChainError("refused", "이미 활성화된 풀");
    }
    const instruction = await program.methods
      .activatePool()
      .accountsStrict({
        admin: keys.admin.publicKey,
        config: CONFIG_ADDRESS,
        pool: addresses.pool,
        settlementMint,
        subscriptionVault: addresses.subscriptionVault,
        // Every pool this service creates pays its proceeds to the owner's tKRW account.
        proceedsRecipient: ataAddress(keys.owner.publicKey, settlementMint, tokenProgram),
        tokenProgram,
      })
      .instruction();
    return sendServerTx([instruction], ["admin"]);
  }

  async function reconcileSupply(poolId: string, registrySupply: number): Promise<TxResult> {
    const addresses = poolAddresses(parsePoolId(poolId));
    const instruction = await program.methods
      .reconcileSupply(unitCount(registrySupply))
      .accountsStrict({
        accountManager: keys.accountManager.publicKey,
        config: CONFIG_ADDRESS,
        pool: addresses.pool,
        securityMint: addresses.securityMint,
      })
      .instruction();
    return sendServerTx([instruction], ["accountManager"]);
  }

  async function setEligibility(poolId: string, walletText: string, eligible: boolean): Promise<TxResult> {
    const addresses = poolAddresses(parsePoolId(poolId));
    const wallet = pubkey(walletText, "지갑");
    // A call that would change nothing is refused before sending, so that
    // repeated requests cannot drain the relayer through fees.
    const info = await rpc.call((connection) => connection.getAccountInfo(investorAddress(addresses.pool, wallet)));
    const current = info === null ? null : decode<InvestorAccount>("investor", info);
    if (current?.eligible === eligible) {
      throw new ChainError("refused", eligible ? "이미 적격 승인된 지갑" : "이미 적격 해제된 지갑");
    }
    if (current === null && !eligible) throw new ChainError("refused", "적격 승인을 받은 적이 없는 지갑");
    // The investor class is kept; a wallet approved for the first time is a retail investor.
    const instruction = await approveInstruction(addresses, wallet, eligible, current?.tier ?? TIER_RETAIL);
    return sendServerTx([instruction], ["accountManager"]);
  }

  async function buildSubscribe(poolId: string, investor: string, units: number): Promise<UnsignedTx> {
    const addresses = poolAddresses(parsePoolId(poolId));
    const { tokenProgram } = await boot();
    const instruction = await subscribeInstruction(addresses, pubkey(investor, "투자자"), unitCount(units), tokenProgram);
    return buildInvestorTx("subscribe", [instruction], ["accountManager"]);
  }

  async function buildClaim(poolId: string, investor: string): Promise<UnsignedTx> {
    const addresses = poolAddresses(parsePoolId(poolId));
    const wallet = pubkey(investor, "투자자");
    const { tokenProgram } = await boot();
    const recipientToken = ataAddress(wallet, settlementMint, tokenProgram);
    const instruction = await program.methods
      .claim()
      .accountsStrict({
        wallet,
        pool: addresses.pool,
        investor: investorAddress(addresses.pool, wallet),
        settlementMint,
        vault: addresses.vault,
        recipientToken,
        tokenProgram,
      })
      .instruction();
    return buildInvestorTx(
      "claim",
      [createAssociatedTokenAccountIdempotentInstruction(relayer, recipientToken, wallet, settlementMint, tokenProgram), instruction],
      [],
    );
  }

  async function buildTransfer(poolId: string, from: string, to: string, units: number): Promise<UnsignedTx> {
    const addresses = poolAddresses(parsePoolId(poolId));
    const wallet = pubkey(from, "보내는 지갑");
    const recipient = pubkey(to, "받는 지갑");
    // The recipient's Investor account and token account are passed as
    // derived, whether or not they exist; the program rejects a recipient
    // that was never approved.
    const instruction = await program.methods
      .transferUnits(unitCount(units))
      .accountsStrict({
        wallet,
        accountManager: keys.accountManager.publicKey,
        config: CONFIG_ADDRESS,
        pool: addresses.pool,
        fromInvestor: investorAddress(addresses.pool, wallet),
        toInvestor: investorAddress(addresses.pool, recipient),
        securityMint: addresses.securityMint,
        fromToken: ataAddress(wallet, addresses.securityMint, TOKEN_2022_PROGRAM_ID),
        toToken: ataAddress(recipient, addresses.securityMint, TOKEN_2022_PROGRAM_ID),
        token2022Program: TOKEN_2022_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      })
      .instruction();
    return buildInvestorTx("transfer_units", [instruction], ["accountManager"]);
  }

  async function buildDirectTokenTransfer(poolId: string, from: string, to: string, units: number): Promise<UnsignedTx> {
    const addresses = poolAddresses(parsePoolId(poolId));
    const wallet = pubkey(from, "보내는 지갑");
    const recipient = pubkey(to, "받는 지갑");
    unitCount(units);
    const destination = ataAddress(recipient, addresses.securityMint, TOKEN_2022_PROGRAM_ID);
    return buildInvestorTx(
      "transfer_checked",
      [
        // The destination must exist for Token-2022 to reach the frozen
        // check, whoever the recipient is.
        createAssociatedTokenAccountIdempotentInstruction(relayer, destination, recipient, addresses.securityMint, TOKEN_2022_PROGRAM_ID),
        tagWithPool(
          createTransferCheckedInstruction(
            ataAddress(wallet, addresses.securityMint, TOKEN_2022_PROGRAM_ID),
            addresses.securityMint,
            destination,
            wallet,
            units,
            0,
            [],
            TOKEN_2022_PROGRAM_ID,
          ),
          addresses.pool,
        ),
      ],
      [],
    );
  }

  async function sendSigned(txBase64: string): Promise<TxResult> {
    let tx: Transaction;
    try {
      tx = Transaction.from(Buffer.from(txBase64, "base64"));
    } catch {
      throw new ChainError("invalid_request", "트랜잭션을 해석할 수 없음");
    }
    // Only transactions this service built carry the relayer as fee payer
    // with a valid relayer signature.
    if (tx.feePayer === undefined || !tx.feePayer.equals(relayer)) throw new ChainError("invalid_request", "이 서비스가 만든 트랜잭션이 아님");
    const blockhash = tx.recentBlockhash;
    if (tx.signature === null || blockhash === undefined || !tx.verifySignatures()) {
      throw new ChainError("invalid_request", "서명이 모두 채워지지 않았거나 유효하지 않은 트랜잭션");
    }
    // An expired transaction can never land; fail now instead of waiting for the confirmation timeout.
    const valid = await rpc.call((connection) => connection.isBlockhashValid(blockhash, { commitment: "processed" }));
    if (!valid.value) throw new ChainError("refused", "만료된 트랜잭션(블록해시 만료): 다시 만들어 서명해야 함");
    return submit(tx);
  }

  return {
    status,
    explorerTx,
    explorerAddress,
    createSession,
    getPool,
    getVoyage,
    getInvestor,
    listTransactions,
    submitVoyage,
    verifyVoyage,
    settleVoyage,
    activatePool,
    reconcileSupply,
    setEligibility,
    buildSubscribe,
    buildClaim,
    buildTransfer,
    buildDirectTokenTransfer,
    sendSigned,
  };
}

const FUEL_GRADE_ARG = {
  HFO: { hfo: {} },
  LFO: { lfo: {} },
  MDO_MGO: { mdoMgo: {} },
  LNG: { lng: {} },
} as const;

function assertSetup(results: TxResult[]): void {
  const failed = results.find((result) => !result.ok);
  if (failed !== undefined) {
    throw new Error(`세션 준비 트랜잭션 실패(${failed.instruction}): ${failed.error?.reason ?? "알 수 없는 오류"} ${failed.signature}`);
  }
}
