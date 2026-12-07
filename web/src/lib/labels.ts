import type { FuelGrade, LoadingCondition, NoonReportRow, RoleName } from "@/chain/contract";

// Program instruction name -> the one Korean action word used on every screen.
const INSTRUCTION_LABELS: Record<string, string> = {
  initialize: "설정 초기화",
  create_pool: "풀 생성",
  register_vessel: "선박 등록",
  approve_investor: "적격 승인",
  set_eligibility: "적격 변경",
  subscribe: "청약 반영",
  activate_pool: "풀 활성화",
  submit_voyage: "운항보고 제출",
  verify_voyage: "검증",
  settle_voyage: "정산",
  claim: "청구",
  transfer_units: "명의 변경 반영",
  transfer: "명의 변경 반영",
  transfer_checked: "지갑 직접 전송",
  reconcile_supply: "총량 대사",
};

const INSTRUCTION_ROLES: Record<string, string> = {
  create_pool: "관리자",
  register_vessel: "관리자",
  approve_investor: "계좌관리기관",
  set_eligibility: "계좌관리기관",
  reconcile_supply: "계좌관리기관",
  activate_pool: "계좌관리기관",
  subscribe: "투자자",
  claim: "투자자",
  transfer_units: "투자자",
  transfer: "투자자",
  transfer_checked: "투자자",
  submit_voyage: "데이터 제공자",
  verify_voyage: "검증기관",
  settle_voyage: "용선자",
};

function snake(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

export function instructionLabel(name: string): string {
  return INSTRUCTION_LABELS[snake(name)] ?? name;
}

export function instructionRole(name: string): string {
  return INSTRUCTION_ROLES[snake(name)] ?? "—";
}

export const ROLE_LABELS: Record<RoleName | "investor", string> = {
  admin: "관리자",
  accountManager: "계좌관리기관",
  dataProvider: "데이터 제공자",
  verifier: "검증기관",
  charterer: "용선자",
  owner: "선주",
  relayer: "릴레이어",
  investor: "투자자",
};

export const LOADING_LABELS: Record<LoadingCondition, string> = {
  Laden: "만선",
  Ballast: "공선",
};

export const FUEL_LABELS: Record<FuelGrade, string> = {
  Hfo: "HFO",
  Lfo: "LFO",
  MdoMgo: "MDO/MGO",
  Lng: "LNG",
};

export const EXCLUSION_LABELS: Record<NonNullable<NoonReportRow["excluded"]>, string> = {
  Beaufort: "보퍼트 6 초과",
  Hours: "항해 23시간 미만",
  SpeedRange: "유효 속력 범위 밖",
};

export const NAV_ITEMS = [
  { href: "/", label: "개요" },
  { href: "/invest", label: "투자자" },
  { href: "/report", label: "데이터 제공자" },
  { href: "/verify", label: "검증기관" },
  { href: "/settle", label: "용선자" },
  { href: "/registry", label: "계좌관리기관" },
  { href: "/tx", label: "기록" },
] as const;
