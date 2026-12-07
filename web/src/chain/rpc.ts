// RPC access with one retry on a fallback endpoint, confirmation polling
// shared by concurrent sends, and decoding of confirmed transactions.

import { BorshInstructionCoder, convertIdlToCamelCase, type Idl } from "@anchor-lang/core";
import { Connection, type VersionedTransactionResponse } from "@solana/web3.js";

import type { Cluster, TxArgs, TxError } from "./contract.ts";
import { decodeTxError } from "./errors.ts";
import { ChainError, rpcFailure } from "./failures.ts";
import idl from "./idl/alpha.json" with { type: "json" };
import { PROGRAM_ID, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "./program.ts";

const CONFIRM_TIMEOUT_MS = 60_000;
const BLOCKHASH_TTL_MS = 5_000;
const FETCH_ATTEMPTS = 20;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface PendingSignature {
  resolve: () => void;
  reject: (error: Error) => void;
  deadline: number;
}

export class Rpc {
  readonly primary: Connection;
  private readonly fallback: Connection | null;
  private readonly pollMs: number;
  private readonly pending = new Map<string, PendingSignature>();
  private polling = false;
  private blockhash: { value: string; fetchedAt: number } | null = null;

  constructor(cluster: Cluster, rpcUrl: string, fallbackUrl: string | null) {
    // With a fallback endpoint a rate-limited call should fail over at once
    // instead of backing off on the primary.
    const options = { commitment: "confirmed" as const, disableRetryOnRateLimit: fallbackUrl !== null };
    this.primary = new Connection(rpcUrl, options);
    this.fallback = fallbackUrl === null ? null : new Connection(fallbackUrl, options);
    this.pollMs = cluster === "localnet" ? 200 : 500;
  }

  /** Runs `request` on the primary endpoint and, if it throws, once on the fallback. */
  async call<T>(request: (connection: Connection) => Promise<T>): Promise<T> {
    try {
      return await request(this.primary);
    } catch (error) {
      if (this.fallback === null) throw rpcFailure(error);
      try {
        return await request(this.fallback);
      } catch (fallbackError) {
        throw rpcFailure(fallbackError);
      }
    }
  }

  async latestBlockhash(): Promise<string> {
    const now = Date.now();
    if (this.blockhash === null || now - this.blockhash.fetchedAt > BLOCKHASH_TTL_MS) {
      const { blockhash } = await this.call((connection) => connection.getLatestBlockhash("confirmed"));
      this.blockhash = { value: blockhash, fetchedAt: now };
    }
    return this.blockhash.value;
  }

  /**
   * Sends without preflight so that a transaction the program rejects still
   * lands and keeps its signature, then returns the confirmed transaction.
   */
  async sendAndConfirm(raw: Uint8Array, signature: string): Promise<VersionedTransactionResponse> {
    await this.call((connection) => connection.sendRawTransaction(raw, { skipPreflight: true }));
    await this.waitConfirmed(signature);
    for (let attempt = 0; attempt < FETCH_ATTEMPTS; attempt++) {
      const response = await this.call((connection) =>
        connection.getTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }),
      );
      if (response !== null) return response;
      await sleep(this.pollMs);
    }
    throw new ChainError("rpc_failed", `확정된 트랜잭션을 조회하지 못함: ${signature}`);
  }

  private waitConfirmed(signature: string): Promise<void> {
    const confirmed = new Promise<void>((resolve, reject) => {
      this.pending.set(signature, { resolve, reject, deadline: Date.now() + CONFIRM_TIMEOUT_MS });
    });
    if (!this.polling) {
      this.polling = true;
      void this.pollPending();
    }
    return confirmed;
  }

  // One status request per tick covers every pending signature, which keeps
  // parallel sends within public RPC rate limits.
  private async pollPending(): Promise<void> {
    while (this.pending.size > 0) {
      await sleep(this.pollMs);
      const signatures = [...this.pending.keys()];
      let statuses: ({ confirmationStatus?: string } | null)[];
      try {
        statuses = (await this.call((connection) => connection.getSignatureStatuses(signatures))).value;
      } catch {
        statuses = signatures.map(() => null);
      }
      const now = Date.now();
      signatures.forEach((signature, index) => {
        const waiter = this.pending.get(signature);
        if (waiter === undefined) return;
        const status = statuses[index]?.confirmationStatus;
        if (status === "confirmed" || status === "finalized") {
          this.pending.delete(signature);
          waiter.resolve();
        } else if (now > waiter.deadline) {
          this.pending.delete(signature);
          waiter.reject(new ChainError("rpc_failed", `트랜잭션 확정 시간 초과: ${signature}`));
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
  };
}
