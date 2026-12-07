// Inputs for page 6 (product screens) and page 7 (devnet run). Format: deck/README.md.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const SCREENS = [
  { file: "overview.png", role: "개요", path: "/", does: "풀, 선박, 항차 상태와 총량 대사 조회" },
  { file: "invest.png", role: "투자자", path: "/invest", does: "적격 확인 뒤 청약, 분배금 청구. 한도 초과 청약은 거절" },
  { file: "report.png", role: "데이터 제공자", path: "/report", does: "noon report와 EU MRV 항차 값을 서명해 제출" },
  { file: "verify.png", role: "검증기관", path: "/verify", does: "운항보고 승인, 온체인 절감량 산정 결과 확인" },
  { file: "settle.png", role: "용선자", path: "/settle", does: "검증된 항차의 지급액 입금과 분배. 미검증 항차는 거절" },
  { file: "registry.png", role: "계좌관리기관", path: "/registry", does: "명의 변경 반영과 총량 대사. 미적격 지갑 이전은 거절" },
];

export const FLOW_STEPS = ["submit_voyage", "verify_voyage", "settle_voyage", "claim"];
export const REJECTIONS = [
  { key: "investor_cap", label: "한도 초과 청약", instruction: "subscribe" },
  { key: "unverified_settle", label: "미검증 항차 정산", instruction: "settle_voyage" },
  { key: "ineligible_transfer", label: "미적격 지갑 이전", instruction: "transfer_units" },
];

const SIG = /^[1-9A-HJ-NP-Za-km-z]{80,90}$/;
const KEY = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function pngSize(buf) {
  const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 24 || magic.some((b, i) => buf[i] !== b)) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

export function loadProductInputs(deckDir) {
  const errors = [];
  const screens = [];
  for (const s of SCREENS) {
    const p = join(deckDir, "assets/screens", s.file);
    if (!existsSync(p)) {
      errors.push(`없는 파일: deck/assets/screens/${s.file} (${s.role} 화면)`);
      continue;
    }
    const size = pngSize(readFileSync(p));
    if (!size) errors.push(`PNG가 아님: deck/assets/screens/${s.file}`);
    else if (size.width < 1280) errors.push(`가로 1280px 미만: deck/assets/screens/${s.file} (${size.width}px)`);
    else if (Math.abs(size.width / size.height - 16 / 9) > 0.02) errors.push(`가로:세로가 16:9가 아님: deck/assets/screens/${s.file} (${size.width}×${size.height})`);
    screens.push({ ...s, url: pathToFileURL(p).href });
  }

  let onchain = null;
  const op = join(deckDir, "data/onchain.json");
  if (!existsSync(op)) {
    errors.push("없는 파일: deck/data/onchain.json (프로그램 ID, 단계별 서명·수수료·연산량, 거절 3종, 테스트 건수)");
  } else {
    try {
      onchain = JSON.parse(readFileSync(op, "utf8"));
    } catch (e) {
      errors.push(`deck/data/onchain.json을 읽지 못함: ${e.message}`);
    }
  }
  if (onchain) {
    const need = (cond, msg) => cond || errors.push(`deck/data/onchain.json: ${msg}`);
    need(onchain.cluster === "devnet", 'cluster는 "devnet"이어야 한다');
    need(KEY.test(onchain.program_id ?? ""), "program_id가 base58 공개키가 아니다");
    need(/^\d{4}-\d{2}-\d{2}$/.test(onchain.measured_on ?? ""), "measured_on(YYYY-MM-DD)이 없다");
    need(typeof onchain.voyage_key === "string", "voyage_key(단계별 값을 잰 항차, 예: 9900014-1)가 없다");
    const tx = (t, where) => {
      need(t && SIG.test(t.signature ?? ""), `${where}.signature가 base58 서명이 아니다`);
      need(t && /^https:\/\//.test(t.explorer_url ?? ""), `${where}.explorer_url이 없다`);
    };
    for (const k of FLOW_STEPS) {
      const st = (onchain.steps ?? []).find((s) => s.instruction === k);
      need(st, `steps에 ${k}가 없다`);
      if (!st) continue;
      tx(st, `steps[${k}]`);
      need(Number.isInteger(st.fee_lamports) && st.fee_lamports > 0, `steps[${k}].fee_lamports(정수)가 없다`);
      need(Number.isInteger(st.compute_units) && st.compute_units > 0, `steps[${k}].compute_units(정수)가 없다`);
    }
    for (const r of REJECTIONS) {
      const rj = (onchain.rejections ?? []).find((x) => x.key === r.key);
      need(rj, `rejections에 ${r.key}(${r.label})가 없다`);
      if (!rj) continue;
      tx(rj, `rejections[${r.key}]`);
      need(typeof rj.error_name === "string" && rj.error_name, `rejections[${r.key}].error_name(프로그램 오류 이름)이 없다`);
    }
    need(Array.isArray(onchain.crosscheck) && onchain.crosscheck.length > 0, "crosscheck(항차별 온체인 산정값)가 없다");
    for (const c of onchain.crosscheck ?? []) {
      need(typeof c.voyage_key === "string", "crosscheck[].voyage_key가 없다");
      need(Number.isInteger(c.creditable_saving_kg) && Number.isInteger(c.payable_krw), `crosscheck[${c.voyage_key}]의 creditable_saving_kg, payable_krw(정수)가 없다`);
    }
    need(onchain.tests && Number.isInteger(onchain.tests.program_passed), "tests.program_passed(통과한 프로그램 테스트 건수)가 없다");
    need(onchain.tests && typeof onchain.tests.command === "string", "tests.command(실행한 명령)이 없다");
  }
  return { errors, product: errors.length ? null : { screens, onchain } };
}
