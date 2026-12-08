// RPC access, confirmation polling shared by concurrent sends, and decoding
// of confirmed transactions.

import { BorshInstructionCoder, convertIdlToCamelCase, type Idl } from "@anchor-lang/core";
import { Connection, type AccountInfo, type PublicKey, type VersionedTransactionResponse } from "@solana/web3.js";

import type { Cluster, TxArgs, TxError } from "./contract.ts";
import { decodeTxError } from "./errors.ts";
import { ChainError, rpcFailure } from "./failures.ts";
import idl from "./idl/alpha.json" with { type: "json" };
import { PROGRAM_ID, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "./program.ts";
import { TRANSPORT_LIMITS, createTransport } from "./transport.ts";

const CONFIRM_TIMEOUT_MS = 25_000;
const BLOCKHASH_TTL_MS = 5_000;
const BLOCKHASH_MEMORY = 64;
const HEIGHT_CHECK_MS = 2_000;
const RESEND_MS = 4_000;
const FETCH_ATTEMPTS = 20;
const MIN_SLOT_WAIT_MS = 4_000;
const MIN_SLOT_RETRY_MS = 500;
const MIN_CONTEXT_SLOT_NOT_REACHED = -32016;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** The transaction's blockhash expired before it landed; it can never land now. */
export class ExpiredError extends ChainError {
  constructor(signature: string) {
    super("refused", `만료된 트랜잭션(블록해시 만료): ${signature}`);
    this.name = "ExpiredError";
  }
}

export interface Confirmation {
  succeeded: boolean;
  /** Slot the transaction landed in. */
  slot: number;
}

/** Accounts read in one request, with the slot the node answered at. */
export interface AccountsRead {
  infos: (AccountInfo<Buffer> | null)[];
  slot: number;
  /** True when `minSlot` was asked for and the node had not reached it in time. */
  stale: boolean;
}

interface PendingSignature {
  promise: Promise<Confirmation>;
  resolve: (confirmation: Confirmation) => void;
  reject: (error: Error) => void;
  deadline: number;
  /** Last block height at which the transaction's blockhash is valid, when known. */
  lastValidBlockHeight: number | null;
  raw: Uint8Array;
  resendAt: number;
}

export class Rpc {
  /** The only connection: its transport throttles, retries and fails over (transport.ts). */
  readonly connection: Connection;
  private readonly pollMs: number;
  private readonly pending = new Map<string, PendingSignature>();
  private polling = false;
  private blockhash: { value: string; fetchedAt: number } | null = null;
  // Expiry height of every blockhash this instance handed out recently, so
  // that a transaction signed in the browser can be expired precisely too.
  private readonly lastValidHeights = new Map<string, number>();

  /** `urls` are the endpoints in order of preference: the primary, then the fallbacks. */
  constructor(cluster: Cluster, urls: readonly string[]) {
    this.connection = new Connection(urls[0], {
      commitment: "confirmed",
      // Rate limits are handled by the transport, across endpoints.
      disableRetryOnRateLimit: true,
      fetch: createTransport(urls, TRANSPORT_LIMITS[cluster]),
    });
    // devnet allows 10 getSignatureStatuses per 10 seconds.
    this.pollMs = cluster === "localnet" ? 200 : 1600;
  }

  /** Runs one RPC request and words its failure for display. */
  async call<T>(request: (connection: Connection) => Promise<T>): Promise<T> {
    try {
      return await request(this.connection);
    } catch (error) {
      throw rpcFailure(error);
    }
  }

  /**
   * Reads accounts in one request. With `minSlot` the node must answer from
   * that slot or later: a node that is behind (JSON-RPC error -32016) is
   * asked again for a few seconds, after which whatever it has is returned
   * and marked stale.
   */
  async accounts(keys: PublicKey[], minSlot: number | null): Promise<AccountsRead> {
    const read = (minContextSlot: number | undefined) =>
      this.call((connection) =>
        connection.getMultipleAccountsInfoAndContext(keys, { commitment: "confirmed", minContextSlot }),
      ).then((response) => ({ infos: response.value, slot: response.context.slot }));
    if (minSlot === null) return { ...(await read(undefined)), stale: false };
    const deadline = Date.now() + MIN_SLOT_WAIT_MS;
    for (;;) {
      try {
        return { ...(await read(minSlot)), stale: false };
      } catch (error) {
        const cause = error instanceof Error ? error.cause : null;
        const behind =
          typeof cause === "object" && cause !== null && "code" in cause && cause.code === MIN_CONTEXT_SLOT_NOT_REACHED;
        if (!behind) throw error;
        if (Date.now() + MIN_SLOT_RETRY_MS > deadline) break;
        await sleep(MIN_SLOT_RETRY_MS);
      }
    }
    const latest = await read(undefined);
    return { ...latest, stale: latest.slot < minSlot };
  }

  async latestBlockhash(): Promise<string> {
    const now = Date.now();
    if (this.blockhash === null || now - this.blockhash.fetchedAt > BLOCKHASH_TTL_MS) {
      const latest = await this.call((connection) => connection.getLatestBlockhash("confirmed"));
      this.blockhash = { value: latest.blockhash, fetchedAt: now };
      if (this.lastValidHeights.size >= BLOCKHASH_MEMORY) {
        const oldest = this.lastValidHeights.keys().next().value;
        if (oldest !== undefined) this.lastValidHeights.delete(oldest);
      }
      this.lastValidHeights.set(latest.blockhash, latest.lastValidBlockHeight);
    }
    return this.blockhash.value;
  }

  /**
   * Sends without preflight so that a transaction the program rejects still
   * lands and keeps its signature, and waits until it is confirmed. Resolves
   * to whether it succeeded and the slot it landed in. `blockhash` is the transaction's recent
   * blockhash; waiting ends with ExpiredError as soon as it has expired
   * without the transaction landing. Every retry re-sends the same signed
   * bytes, so nothing can run twice.
   */
  async sendAndWait(raw: Uint8Array, signature: string, blockhash: string): Promise<Confirmation> {
    await this.send(raw);
    return this.waitConfirmed(signature, raw, this.lastValidHeights.get(blockhash) ?? null);
  }

  /** The confirmed transaction with its fee, compute units and logs. */
  async receipt(signature: string): Promise<VersionedTransactionResponse> {
    for (let attempt = 0; attempt < FETCH_ATTEMPTS; attempt++) {
      const response = await this.call((connection) =>
        connection.getTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }),
      );
      if (response !== null) return response;
      await sleep(this.pollMs);
    }
    throw new ChainError("rpc_failed", `확정된 트랜잭션을 조회하지 못함: ${signature}`);
  }

  private send(raw: Uint8Array): Promise<string> {
    // The node's own rebroadcast is switched off; pollPending re-sends instead.
    return this.call((connection) => connection.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }));
  }

  private waitConfirmed(signature: string, raw: Uint8Array, lastValidBlockHeight: number | null): Promise<Confirmation> {
    // The same transaction sent twice is one transaction on chain: both callers wait on one promise.
    const waiting = this.pending.get(signature);
    if (waiting !== undefined) return waiting.promise;
    let resolve!: (confirmation: Confirmation) => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<Confirmation>((onResolve, onReject) => {
      resolve = onResolve;
      reject = onReject;
    });
    const now = Date.now();
    this.pending.set(signature, {
      promise,
      resolve,
      reject,
      deadline: now + CONFIRM_TIMEOUT_MS,
      lastValidBlockHeight,
      raw,
      resendAt: now + RESEND_MS,
    });
    if (!this.polling) {
      this.polling = true;
      void this.pollPending();
    }
    return promise;
  }

  // One status request per tick covers every pending signature, which keeps
  // parallel sends within public RPC rate limits.
  private async pollPending(): Promise<void> {
    let heightCheckedAt = 0;
    while (this.pending.size > 0) {
      await sleep(this.pollMs);
      const signatures = [...this.pending.keys()];
      // The height is read before the statuses: a transaction can only be
      // declared expired if it was still unseen after its last valid block.
      let blockHeight: number | null = null;
      if (Date.now() - heightCheckedAt >= HEIGHT_CHECK_MS) {
        heightCheckedAt = Date.now();
        blockHeight = await this.call((connection) => connection.getBlockHeight("confirmed")).catch(() => null);
      }
      let statuses: ({ confirmationStatus?: string; err: unknown; slot: number } | null)[] | null;
      try {
        statuses = (await this.call((connection) => connection.getSignatureStatuses(signatures))).value;
      } catch {
        statuses = null;
      }
      const now = Date.now();
      signatures.forEach((signature, index) => {
        const waiter = this.pending.get(signature);
        if (waiter === undefined) return;
        const status = statuses?.[index]?.confirmationStatus;
        if (status === "confirmed" || status === "finalized") {
          this.pending.delete(signature);
          waiter.resolve({ succeeded: statuses?.[index]?.err === null, slot: statuses?.[index]?.slot ?? 0 });
          return;
        }
        let failure: ChainError | null = null;
        if (
          statuses !== null &&
          statuses[index] === null &&
          blockHeight !== null &&
          waiter.lastValidBlockHeight !== null &&
          blockHeight > waiter.lastValidBlockHeight
        ) {
          failure = new ExpiredError(signature);
        } else if (now > waiter.deadline) {
          failure = new ChainError("rpc_failed", `트랜잭션 확정 시간 초과: ${signature}`);
        }
        if (failure !== null) {
          this.pending.delete(signature);
          waiter.reject(failure);
        } else if (statuses !== null && statuses[index] === null && now >= waiter.resendAt) {
          // Still unseen by the cluster: the leader may have dropped it.
          waiter.resendAt = now + RESEND_MS;
          void this.send(waiter.raw).catch(() => undefined);
        }
      });
    }
    this.polling = false;
  }
}

interface InstructionInfo {
  name: string;
  /** Positions of the `pool` and `wallet` accounts in the instruction's account list, or -1. */
  poolIndex: number;
  walletIndex: number;
}

const ALPHA_INSTRUCTIONS = new Map<string, InstructionInfo>(
  idl.instructions.map((instruction) => [
    Buffer.from(instruction.discriminator).toString("hex"),
    {
      name: instruction.name,
      poolIndex: instruction.accounts.findIndex((account) => account.name === "pool"),
      walletIndex: instruction.accounts.findIndex((account) => account.name === "wallet"),
    },
  ]),
);
const ARGUMENT_CODER = new BorshInstructionCoder(convertIdlToCamelCase(idl as Idl));

const TOKEN_INSTRUCTIONS: Record<number, string> = {
  3: "transfer",
  7: "mint_to",
  12: "transfer_checked",
  14: "mint_to_checked",
};

const INVESTOR_TIER_NAMES: Record<number, string> = { 1: "일반투자자", 2: "전문투자자" };

/** Korean name of an investor class as stored in Investor.tier. */
export function investorTierName(tier: number): string {
  return INVESTOR_TIER_NAMES[tier] ?? `투자자 구분 ${tier}`;
}

// The one Korean action word per instruction; the screens use the same words.
const LABELS: Record<string, string> = {
  initialize_config: "설정 초기화",
  create_pool: "풀 생성",
  register_vessel: "선박 등록",
  subscribe: "청약 반영",
  activate_pool: "풀 활성화",
  submit_voyage: "운항보고 제출",
  settle_voyage: "정산",
  claim: "청구",
  transfer_units: "명의 변경 반영",
  reconcile_supply: "총량 대사",
  set_legal_supply: "총량 대사",
  transfer: "지갑 직접 전송",
  transfer_checked: "지갑 직접 전송",
  mint_to: "모의 원화 지급",
  mint_to_checked: "모의 원화 지급",
};

function labelOf(instruction: string, args: TxArgs): string {
  if (instruction === "approve_investor") return args.eligible === false ? "적격 해제" : "적격 승인";
  if (instruction === "verify_voyage") return args.approve === false ? "검증 반려" : "검증 승인";
  return LABELS[instruction] ?? "기타 트랜잭션";
}

function summaryOf(args: TxArgs): string | null {
  if (args.tierName !== undefined) return args.tierName;
  if (args.units !== undefined) return `${args.units.toLocaleString("ko-KR")}좌`;
  if (args.registrySupply !== undefined) return `${args.registrySupply.toLocaleString("ko-KR")}좌`;
  if (args.amountKrw !== undefined) return `${args.amountKrw.toLocaleString("ko-KR")}원`;
  return null;
}

/** Number from a decoded u64 argument (a BN), or undefined when the argument is absent. */
function u64Arg(value: unknown): number | undefined {
  return typeof value === "object" && value !== null && "toNumber" in value && typeof value.toNumber === "function"
    ? Number(value.toNumber())
    : undefined;
}

function alphaArgs(data: Uint8Array): TxArgs {
  const decoded = ARGUMENT_CODER.decode(Buffer.from(data));
  if (decoded === null) return {};
  const fields: Record<string, unknown> = { ...decoded.data };
  const args: TxArgs = {};
  if (typeof fields.eligible === "boolean") args.eligible = fields.eligible;
  if (typeof fields.tier === "number") {
    args.tier = fields.tier;
    args.tierName = investorTierName(fields.tier);
  }
  if (typeof fields.approve === "boolean") args.approve = fields.approve;
  const units = u64Arg(fields.units);
  if (units !== undefined) args.units = units;
  const supply = u64Arg(fields.registrySupply) ?? u64Arg(fields.legalSupply);
  if (supply !== undefined) args.registrySupply = supply;
  return args;
}

export interface DescribedTx {
  /** Last alpha instruction of the transaction, else its last token instruction. */
  instruction: string;
  label: string;
  summary: string | null;
  args: TxArgs;
  signers: string[];
  ok: boolean;
  feeLamports: number | null;
  computeUnits: number | null;
  error: TxError | null;
  /** Pool account of the alpha instruction, used to look up the investor cap. */
  pool: string | null;
  slot: number;
}

export function describeTx(response: VersionedTransactionResponse, investorCapKrw: number | null): DescribedTx {
  const message = response.transaction.message;
  const keys = message.staticAccountKeys;
  const programs = message.compiledInstructions.map((instruction) => keys[instruction.programIdIndex].toBase58());

  let alphaName: string | null = null;
  let tokenName: string | null = null;
  let alphaArguments: TxArgs = {};
  let tokenArguments: TxArgs = {};
  let pool: string | null = null;
  message.compiledInstructions.forEach((instruction, index) => {
    const program = programs[index];
    if (program === PROGRAM_ID.toBase58()) {
      const info = ALPHA_INSTRUCTIONS.get(Buffer.from(instruction.data.subarray(0, 8)).toString("hex"));
      if (info === undefined) return;
      alphaName = info.name;
      alphaArguments = alphaArgs(instruction.data);
      const walletKey = info.walletIndex < 0 ? undefined : keys[instruction.accountKeyIndexes[info.walletIndex]];
      if (info.name === "approve_investor" && walletKey !== undefined) alphaArguments.wallet = walletKey.toBase58();
      const poolKey = info.poolIndex < 0 ? undefined : keys[instruction.accountKeyIndexes[info.poolIndex]];
      if (poolKey !== undefined) pool = poolKey.toBase58();
    } else if (program === TOKEN_PROGRAM_ID.toBase58() || program === TOKEN_2022_PROGRAM_ID.toBase58()) {
      const name = TOKEN_INSTRUCTIONS[instruction.data[0]];
      if (name === undefined || instruction.data.length < 9) return;
      // Every listed token instruction carries its u64 amount right after the tag.
      const amount = Number(Buffer.from(instruction.data).readBigUInt64LE(1));
      tokenArguments = name.startsWith("mint_to")
        ? { amountKrw: (tokenName === name ? (tokenArguments.amountKrw ?? 0) : 0) + amount }
        : { units: amount };
      tokenName = name;
    }
  });
  const instruction = alphaName ?? tokenName ?? "unknown";
  const args = alphaName === null ? tokenArguments : alphaArguments;

  const meta = response.meta;
  const err = meta?.err ?? null;
  let error: TxError | null = null;
  if (err !== null) {
    const logs = meta?.logMessages ?? [];
    let failedProgram: string | null = null;
    for (const line of logs) {
      const match = /^Program (\w+) failed: /.exec(line);
      if (match !== null) {
        failedProgram = match[1];
        break;
      }
    }
    if (failedProgram === null && typeof err === "object" && "InstructionError" in err && Array.isArray(err.InstructionError)) {
      failedProgram = programs[Number(err.InstructionError[0])] ?? null;
    }
    error = decodeTxError(err, logs, failedProgram, { instruction, investorCapKrw });
  }

  return {
    instruction,
    label: labelOf(instruction, args),
    summary: summaryOf(args),
    args,
    signers: keys.slice(0, message.header.numRequiredSignatures).map((key) => key.toBase58()),
    ok: err === null,
    feeLamports: meta?.fee ?? null,
    computeUnits: meta?.computeUnitsConsumed ?? null,
    error,
    pool,
    slot: response.slot,
  };
}
