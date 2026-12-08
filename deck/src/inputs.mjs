// Inputs for page 6 (product screens) and page 7 (on-chain run). Format: deck/README.md.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// crop: the 16:9 region of the capture that is shown, in source pixels (x, y of the top-left corner and width).
export const SCREENS = [
  { file: "overview.png", role: "개요", does: "풀의 검증 절감 누계와 투자자 분배 누계, 최근 항차의 진행", crop: { x: 520, y: 150, w: 860 } },
  { file: "invest.png", role: "투자자", does: "적격 확인 뒤 청약 반영. 결과가 수수료·연산량과 함께 남음", crop: { x: 50, y: 335, w: 760 } },
  { file: "report.png", role: "데이터 제공자", does: "noon report와 EU MRV 항차 값을 서명해 제출", crop: { x: 760, y: 385, w: 760 } },
  { file: "verify.png", role: "검증기관", does: "운항보고 승인과 동시에 절감량과 지급액이 온체인에서 산정", crop: { x: 1180, y: 255, w: 700 } },
  { file: "settle.png", role: "용선자", does: "검증된 항차의 지급액 입금, 분배 순서대로 분배", crop: { x: 1190, y: 225, w: 720 } },
  { file: "registry.png", role: "계좌관리기관", does: "법적 장부 수량과 분배 명부 공급량의 총량 대사", crop: { x: 40, y: 236, w: 640 } },
];

// Shown on page 6 only when the file exists. Set crop once the captures arrive (same rule as SCREENS).
export const OPTIONAL_SCREENS = [
  { file: "scrubber-voyage.png", role: "검증기관(스크러버)", does: "가동 구간의 고유황유 소모량과 가격차로 절감액 산정", crop: { x: 0, y: 0, w: 1920 } },
  { file: "scrubber-failure.png", role: "스크러버 고장 항차", does: "전 구간 미가동이면 대상 소모량과 지급액이 0", crop: { x: 0, y: 0, w: 1920 } },
];

export const FLOW = ["submit_voyage", "verify_voyage", "settle_voyage", "claim"];
// the three rejections the deck must show: instruction + program error name
export const REQUIRED_REJECTIONS = [
  { label: "한도 초과 청약", instruction: "subscribe", errorName: "InvestorCapExceeded" },
  { label: "미검증 항차 정산", instruction: "settle_voyage", errorName: "VoyageNotVerified" },
  { label: "미적격 지갑 이전", instruction: "transfer_units", errorName: "NotEligible" },
];
export const CLUSTER_LABEL = { devnet: "devnet", localnet: "로컬 검증자", testnet: "testnet", "mainnet-beta": "mainnet-beta" };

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
  for (const s of [...SCREENS, ...OPTIONAL_SCREENS]) {
    const p = join(deckDir, "assets/screens", s.file);
    if (!existsSync(p)) {
      if (SCREENS.includes(s)) errors.push(`없는 파일: deck/assets/screens/${s.file} (${s.role} 화면)`);
      continue;
    }
    const size = pngSize(readFileSync(p));
    if (!size) errors.push(`PNG가 아님: deck/assets/screens/${s.file}`);
    else if (size.width !== 1920 || size.height !== 1080) errors.push(`1920×1080이 아님: deck/assets/screens/${s.file} (${size.width}×${size.height}). 크롭 좌표가 이 크기 기준이다`);
    else screens.push({ ...s, ...size, url: pathToFileURL(p).href });
  }

  let onchain = null;
  const op = join(deckDir, "data/onchain.json");
  if (!existsSync(op)) {
    errors.push("없는 파일: deck/data/onchain.json (scripts/tx-links.ts가 내는 실행 기록: 클러스터, 프로그램 ID, 단계별 서명·수수료·연산량)");
  } else {
    try {
      onchain = JSON.parse(readFileSync(op, "utf8"));
    } catch (e) {
      errors.push(`deck/data/onchain.json을 읽지 못함: ${e.message}`);
    }
  }
  if (onchain) {
    const need = (cond, msg) => cond || errors.push(`deck/data/onchain.json: ${msg}`);
    need(typeof onchain.cluster === "string" && CLUSTER_LABEL[onchain.cluster], `cluster가 ${Object.keys(CLUSTER_LABEL).join(", ")} 가운데 하나가 아니다`);
    need(KEY.test(onchain.programId ?? ""), "programId가 base58 공개키가 아니다");
    need(!Number.isNaN(Date.parse(onchain.generatedAt ?? "")), "generatedAt(ISO 시각)이 없다");
    need(Array.isArray(onchain.steps) && onchain.steps.length > 0, "steps가 비어 있다");
    for (const [i, st] of (onchain.steps ?? []).entries()) {
      const where = `steps[${i}](${st.step ?? "?"})`;
      need(typeof st.step === "string" && typeof st.instruction === "string" && typeof st.ok === "boolean", `${where}에 step, instruction, ok가 없다`);
      need(SIG.test(st.signature ?? ""), `${where}.signature가 base58 서명이 아니다`);
      need(Number.isInteger(st.feeLamports) && st.feeLamports > 0, `${where}.feeLamports(정수)가 없다`);
      need(Number.isInteger(st.computeUnits) && st.computeUnits > 0, `${where}.computeUnits(정수)가 없다`);
      if (st.ok === false) need(typeof st.errorName === "string" && st.errorName, `${where}는 거절인데 errorName이 없다`);
      if (onchain.cluster !== "localnet") need(/^https:\/\//.test(st.explorerUrl ?? ""), `${where}.explorerUrl이 없다`);
    }
    for (const k of FLOW) need((onchain.steps ?? []).some((s) => s.ok && s.instruction === k), `성공한 ${k} 단계가 없다`);
    for (const r of REQUIRED_REJECTIONS)
      need((onchain.steps ?? []).some((s) => s.ok === false && s.instruction === r.instruction && s.errorName === r.errorName), `거절 "${r.label}"(${r.instruction}, ${r.errorName})이 없다`);
    const ps = onchain.priceSpread;
    need(ps && Array.isArray(ps.steps) && ps.steps.length > 0 && Array.isArray(ps.voyages) && ps.voyages.length > 0, "priceSpread(스크러버 풀의 steps, voyages)가 없다");
    for (const v of ps?.voyages ?? []) {
      need(typeof v.key === "string" && Number.isInteger(v.eligibleFuelKg) && Number.isInteger(v.payableKrw), `priceSpread.voyages(${v.key ?? "?"})에 key, eligibleFuelKg, payableKrw가 없다`);
      for (const k of ["verify", "settle"]) need(v[k] && SIG.test(v[k].signature ?? "") && Number.isInteger(v[k].computeUnits), `priceSpread.voyages(${v.key ?? "?"}).${k}에 signature, computeUnits가 없다`);
    }
    need(onchain.voyageCost && Number.isInteger(onchain.voyageCost.feeLamports) && Number.isInteger(onchain.voyageCost.computeUnits), "voyageCost.feeLamports, voyageCost.computeUnits(검증과 정산의 합)가 없다");
  }
  return { errors, product: errors.length ? null : { screens, onchain } };
}
