// Turns the error of a confirmed transaction into a code, a declared error
// name and one Korean line for display (docs/PROGRAM.md section 7).

import type { TxError } from "./contract.ts";
import idl from "./idl/alpha.json" with { type: "json" };
import { PROGRAM_ID, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "./program.ts";

const SYSTEM_PROGRAM = "11111111111111111111111111111111";

export interface ErrorContext {
  /** Snake-case name of the alpha instruction the transaction carried, if any. */
  instruction: string;
  /** Per-investor cap of the pool, when known; shown in the cap-exceeded reason. */
  investorCapKrw: number | null;
}

const PROGRAM_ERROR_NAMES = new Map<number, string>(idl.errors.map((error) => [error.code, error.name]));

function won(amount: number): string {
  return `${amount.toLocaleString("ko-KR")}원`;
}

const PROGRAM_REASONS: Record<string, (context: ErrorContext) => string> = {
  InvalidSplit: () => "분배 비율의 합이 100%가 아님",
  PoolNotOpen: () => "청약 중인 풀이 아님",
  NotEligible: ({ instruction }) =>
    instruction === "transfer_units" ? "받는 지갑이 적격 투자자가 아님" : "적격 투자자가 아님",
  InvestorCapExceeded: ({ instruction, investorCapKrw }) => {
    const cap = investorCapKrw === null ? "1인 한도" : `1인 한도 ${won(investorCapKrw)}`;
    return instruction === "transfer_units" ? `받는 지갑의 ${cap} 초과` : `${cap} 초과`;
  },
  PoolFull: () => "풀의 목표 수량 초과",
  UnauthorizedProvider: () => "등록된 데이터 제공자의 서명이 아님",
  ReportMismatch: () => "noon report 합계가 항차 요약과 1% 넘게 다름",
  UnauthorizedVerifier: () => "등록된 검증기관의 서명이 아님",
  VoyageNotVerified: () => "검증되지 않은 항차",
  AlreadySettled: () => "이미 정산된 항차",
  NothingToClaim: () => "청구할 분배금이 없음",
  PoolNotActive: () => "활성화되지 않은 풀",
  UnauthorizedCharterer: () => "등록된 용선자의 서명이 아님",
  UnauthorizedAdmin: ({ instruction }) =>
    instruction === "initialize_config" ? "프로그램 업그레이드 권한자의 서명이 아님" : "관리자의 서명이 아님",
  UnauthorizedAccountManager: () => "계좌관리기관의 서명이 아님",
  InvalidVoyageStatus: () => "제출 상태의 항차가 아님(이미 검증되었거나 반려됨)",
  InvalidReportCount: () => "noon report 개수가 1~40건이 아님",
  InvalidTimeRange: () => "도착 시각이 출발 시각보다 늦지 않음",
  InvalidCoverage: () => "EU 적용 비율이 0%, 50%, 100% 중 하나가 아님",
  InvalidBeaufort: () => "보퍼트 값이 범위 밖(12 초과, 또는 스크러버가 아닌 선박의 미가동 표시)",
  InvalidVoyageNumber: () => "항차 번호가 다음 순번이 아님(앞 항차를 먼저 제출해야 함)",
  InvalidAmount: () => "수량 또는 금액이 0",
  InvalidParameter: () => "허용 범위를 벗어난 인자",
  InvalidPrice: () => "연료 가격이 0",
  NameTooLong: () => "이름이 32바이트를 넘음",
  InsufficientUnits: () => "보유 수량 부족",
  NothingSold: () => "판매된 수량이 없음",
  InvalidBaselineCurve: () => "기준선 곡선의 간격이 0이거나 순증가가 아님",
  BaselineFitTooWeak: () => "기준선 회귀의 결정계수가 0.8 이하",
  MathOverflow: () => "산술 넘침",
  InvalidTier: () => "투자자 구분 값이 올바르지 않음",
  FuelExceedsDailyMax: () => "구간 소모량이 일 최대 소모량을 넘음",
  InvalidFuelGrade: () => "가격차 방식은 고유황유 항차만 인정",
  SelfTransfer: () => "보내는 지갑과 받는 지갑이 같음",
  UnsupportedSettlementMint: () => "정산 토큰 민트에 Token-2022 확장이 있음",
};

// Anchor reports a missing account by the name of the accounts-struct field.
const MISSING_ACCOUNT_REASONS: Record<string, string> = {
  to_investor: "적격 승인을 받지 않은 지갑",
  investor: "적격 승인을 받지 않은 지갑",
  from_investor: "적격 승인을 받지 않은 지갑",
  voyage: "제출되지 않은 항차",
  vessel: "등록되지 않은 선박",
  pool: "존재하지 않는 풀",
  config: "프로그램 설정이 초기화되지 않음",
  owner_token: "선주의 tKRW 계정이 없음",
  recipient_token: "투자자의 tKRW 계정이 없음",
  payer_token: "투자자의 tKRW 계정이 없음",
  charterer_token: "용선자의 tKRW 계정이 없음",
  to_token: "받는 지갑의 명부 단위 계정이 없음",
  from_token: "보내는 지갑의 명부 단위 계정이 없음",
  investor_token: "투자자의 명부 단위 계정이 없음",
};

const ANCHOR_ERROR_NAMES: Record<number, string> = {
  2001: "ConstraintHasOne",
  2003: "ConstraintRaw",
  2006: "ConstraintSeeds",
  2012: "ConstraintAddress",
  2014: "ConstraintTokenMint",
  2015: "ConstraintTokenOwner",
  2040: "ConstraintDuplicateMutableAccount",
  3007: "AccountOwnedByWrongProgram",
  3010: "AccountNotSigner",
  3012: "AccountNotInitialized",
};

const ANCHOR_REASONS: Record<string, string> = {
  ConstraintHasOne: "풀 또는 설정과 맞지 않는 계정",
  ConstraintRaw: "계정 제약 조건 위반",
  ConstraintSeeds: "PDA 주소 불일치",
  ConstraintAddress: "계정 주소 불일치",
  ConstraintTokenMint: "토큰 계정의 민트 불일치",
  ConstraintTokenOwner: "토큰 계정의 소유자 불일치",
  ConstraintDuplicateMutableAccount: "보내는 지갑과 받는 지갑이 같음",
  AccountOwnedByWrongProgram: "다른 프로그램이 소유한 계정",
  AccountNotSigner: "필요한 서명이 없음",
};

// SPL Token and Token-2022 share these codes.
const TOKEN_ERRORS: Record<number, [name: string, reason: string]> = {
  0: ["NotRentExempt", "토큰 계정의 임대료 잔액 부족"],
  1: ["InsufficientFunds", "tKRW 잔액 부족"],
  2: ["InvalidMint", "잘못된 민트"],
  3: ["MintMismatch", "토큰 계정과 민트 불일치"],
  4: ["OwnerMismatch", "토큰 계정의 소유자 또는 권한 불일치"],
  5: ["FixedSupply", "발행 권한이 없는 민트"],
  6: ["AlreadyInUse", "이미 초기화된 토큰 계정"],
  9: ["UninitializedState", "초기화되지 않은 토큰 계정"],
  12: ["InvalidInstruction", "잘못된 토큰 명령"],
  13: ["InvalidState", "토큰 계정 상태가 맞지 않음"],
  14: ["Overflow", "토큰 수량 넘침"],
  16: ["MintCannotFreeze", "동결 권한이 없는 민트"],
  17: ["AccountFrozen", "동결된 계정에서는 직접 이전할 수 없음"],
  18: ["MintDecimalsMismatch", "소수 자릿수 불일치"],
};

const ALREADY_IN_USE_REASONS: Record<string, string> = {
  submit_voyage: "이미 제출된 항차",
  create_pool: "이미 있는 풀 ID",
  register_vessel: "이미 등록된 선박",
  initialize_config: "이미 초기화된 설정",
};

// Runtime errors that are not program-defined codes.
const RUNTIME_REASONS: Record<string, string> = {
  MissingRequiredSignature: "필요한 서명이 없음",
  ComputationalBudgetExceeded: "연산량 한도 초과",
  ProgramFailedToComplete: "연산량 한도 초과",
  InvalidAccountData: "계정 데이터가 맞지 않음",
  InsufficientFundsForFee: "릴레이어의 SOL 잔액 부족",
  InsufficientFundsForRent: "릴레이어의 SOL 잔액 부족",
  BlockhashNotFound: "만료된 트랜잭션(블록해시 없음)",
  AccountNotFound: "수수료 지불 계정이 없음",
  IncorrectProgramId: "잘못된 프로그램 계정",
  InvalidArgument: "잘못된 인자",
  InvalidInstructionData: "명령 데이터를 해석할 수 없음",
  PrivilegeEscalation: "권한이 없는 계정에 쓰기 또는 서명을 요구함",
};

/**
 * `err` is the `meta.err` of a confirmed transaction (never null here),
 * `failedProgram` the program id the logs name as failing, or the program of
 * the failing top-level instruction when the logs do not say.
 */
export function decodeTxError(
  err: unknown,
  logs: readonly string[],
  failedProgram: string | null,
  context: ErrorContext,
): TxError {
  let instructionError: unknown = null;
  if (typeof err === "object" && err !== null && "InstructionError" in err && Array.isArray(err.InstructionError)) {
    instructionError = err.InstructionError[1];
  }

  if (
    typeof instructionError === "object" &&
    instructionError !== null &&
    "Custom" in instructionError &&
    typeof instructionError.Custom === "number"
  ) {
    const code = instructionError.Custom;
    if (failedProgram === PROGRAM_ID.toBase58()) return decodeAlphaError(code, logs, context);
    if (failedProgram === TOKEN_PROGRAM_ID.toBase58() || failedProgram === TOKEN_2022_PROGRAM_ID.toBase58()) {
      const known = TOKEN_ERRORS[code];
      return known === undefined
        ? { code, name: `TokenError${code}`, reason: `토큰 프로그램 오류 ${code}` }
        : { code, name: known[0], reason: known[1] };
    }
    if (failedProgram === SYSTEM_PROGRAM) {
      if (code === 0) {
        const reason = ALREADY_IN_USE_REASONS[context.instruction] ?? "이미 있는 계정을 다시 만들 수 없음";
        return { code, name: "AccountAlreadyInUse", reason };
      }
      if (code === 1) return { code, name: "ResultWithNegativeLamports", reason: "릴레이어의 SOL 잔액 부족" };
    }
    return { code, name: `Custom${code}`, reason: `프로그램 오류 ${code}` };
  }

  const name =
    typeof instructionError === "string"
      ? instructionError
      : typeof err === "string"
        ? err
        : typeof err === "object" && err !== null
          ? (Object.keys(err)[0] ?? "Unknown")
          : "Unknown";
  return { code: null, name, reason: RUNTIME_REASONS[name] ?? `트랜잭션 실행 실패(${name})` };
}

function decodeAlphaError(code: number, logs: readonly string[], context: ErrorContext): TxError {
  const programName = PROGRAM_ERROR_NAMES.get(code);
  if (programName !== undefined) {
    const reason = PROGRAM_REASONS[programName];
    return { code, name: programName, reason: reason === undefined ? `프로그램 오류 ${programName}` : reason(context) };
  }

  // Framework error: the log line carries the name and, for account
  // constraints, the accounts-struct field that failed.
  let name = ANCHOR_ERROR_NAMES[code];
  let account: string | null = null;
  for (const line of logs) {
    const match = /AnchorError (?:caused by account: (\w+)|thrown in [^.]+\.rs:\d+|occurred)\. Error Code: (\w+)\./.exec(line);
    if (match === null) continue;
    account = match[1] ?? null;
    name = match[2];
  }
  name ??= `AnchorError${code}`;

  if (name === "AccountNotInitialized") {
    const reason = account === null ? undefined : MISSING_ACCOUNT_REASONS[account];
    return { code, name, reason: reason ?? `필요한 계정이 없음(${account ?? "알 수 없음"})` };
  }
  const reason = ANCHOR_REASONS[name] ?? `계정 검증 실패(${name})`;
  return { code, name, reason: account === null || name === "ConstraintDuplicateMutableAccount" ? reason : `${reason}(${account})` };
}
