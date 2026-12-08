import type {
  FuelGrade,
  LoadingCondition,
  PoolTemplateName,
  RoleName,
  SavingMethod,
} from "@/chain/contract";

const INSTRUCTION_ROLES: Record<string, string> = {
  create_pool: "운영자",
  register_vessel: "운영자",
  approve_investor: "계좌관리기관",
  set_eligibility: "계좌관리기관",
  reconcile_supply: "계좌관리기관",
  // Placed on the account manager screen, signed by the operator key.
  activate_pool: "운영자",
  subscribe: "투자자",
  claim: "투자자",
  transfer_units: "투자자",
  transfer: "투자자",
  transfer_checked: "투자자",
  submit_voyage: "데이터 제공자",
  verify_voyage: "검증기관",
  settle_voyage: "용선자",
  mint_to: "운영자",
  mint_to_checked: "운영자",
};

function snake(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

export function instructionRole(name: string): string {
  return INSTRUCTION_ROLES[snake(name)] ?? "—";
}

export const ROLE_LABELS: Record<RoleName | "investor", string> = {
  admin: "운영자",
  accountManager: "계좌관리기관",
  dataProvider: "데이터 제공자",
  verifier: "검증기관",
  charterer: "용선자",
  owner: "선주",
  relayer: "릴레이어",
  investor: "투자자",
};

export const METHOD_LABELS: Record<SavingMethod, string> = {
  baseline: "기준선 방식",
  priceSpread: "가격차 방식",
};

// Names of the two pools a visitor session can be made from.
export const TEMPLATE_LABELS: Record<PoolTemplateName, string> = {
  baseline: "절감 설비 풀 · 기준선 방식",
  priceSpread: "스크러버 리스 풀 · 가격차 방식",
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

export const NAV_ITEMS = [
  { href: "/", label: "개요" },
  { href: "/invest", label: "투자자" },
  { href: "/report", label: "데이터 제공자" },
  { href: "/verify", label: "검증기관" },
  { href: "/settle", label: "용선자" },
  { href: "/registry", label: "계좌관리기관" },
  { href: "/tx", label: "기록" },
] as const;
