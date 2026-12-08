// Pitch scenes as HTML (1920x1080). One claim line plus one big figure or one
// diagram per scene. Values come from the deck figures and research/mrv-public.md.
import { readFileSync } from "node:fs";
import { escapeHtml as esc, HEIGHT, WIDTH } from "../lib/common.mjs";

const EVENT = "Tidemark · 팀 ALPHA · 부산 블록체인 해커톤 2026 · TRACK 01 Busan RWA";
const LIMITS = "법률 검토 전 · 항차별 운항 데이터는 모의 · 현업 검증 전";

export const PITCH_CSS = `
.scene { position: relative; width: ${WIDTH}px; height: ${HEIGHT}px; padding: 88px 128px 72px; display: flex;
  flex-direction: column; background: var(--background); color: var(--text-primary); }
.kicker { font-size: 28px; line-height: 36px; font-weight: 600; }
.claim { margin-top: 16px; font-size: 60px; line-height: 72px; font-weight: 300; max-width: 1664px; }
.display { font-size: 76px; line-height: 92px; font-weight: 300; }
.big { font-size: 200px; line-height: 208px; font-weight: 300; letter-spacing: -2px; }
.label { font-size: 36px; line-height: 48px; font-weight: 300; }
.body { font-size: 28px; line-height: 40px; }
.strong { font-weight: 600; }
.note { margin-top: auto; padding-top: 16px; border-top: 1px solid var(--border-strong); font-size: 22px; line-height: 32px; }
.fill { flex: 1; display: flex; flex-direction: column; justify-content: center; }
.rows { margin: auto 0; display: grid; grid-template-columns: 420px 1fr; border-top: 1px solid var(--border-strong); }
.rows > div { padding: 24px 0; border-bottom: 1px solid var(--border-subtle); font-size: 36px; line-height: 48px; }
.rows > div:nth-child(odd) { font-weight: 600; }
.tiles { margin: auto 0; display: grid; gap: 32px; }
.tile { background: var(--layer); padding: 40px; min-height: 280px; }
.tile .head { font-size: 28px; line-height: 36px; font-weight: 600; }
.tile .text { margin-top: 16px; font-size: 40px; line-height: 52px; font-weight: 300; }
.tile.off .text { visibility: hidden; }
.tile.mark { border-left: 8px solid var(--blue-60); }
.bars { margin: auto 0; display: grid; grid-template-columns: 240px 1fr; row-gap: 64px; align-items: center; }
.bars .name { font-size: 32px; line-height: 44px; font-weight: 600; }
.bars .track { display: flex; align-items: center; gap: 24px; }
.bars .bar { height: 128px; background: var(--blue-60); }
.bars .value { font-size: 76px; line-height: 92px; font-weight: 300; white-space: nowrap; }
.band { position: absolute; left: 0; bottom: 0; width: ${WIDTH}px; height: 120px; padding: 0 64px; display: flex;
  align-items: center; gap: 48px; background: var(--background); color: var(--text-primary); }
.band .tag { font-size: 24px; line-height: 32px; font-weight: 600; }
.band .text { font-size: 28px; line-height: 38px; }
dl.facts { margin: 64px 0 0; display: grid; grid-template-columns: 200px 1fr; row-gap: 16px;
  border-top: 1px solid var(--border-subtle); padding-top: 32px; font-size: 24px; line-height: 32px; }
dl.facts dt { font-weight: 600; } dl.facts dd { margin: 0; }
svg text { font-family: "IBM Plex Sans KR", sans-serif; fill: var(--text-primary); }
`;

const scene = (theme, inner) => `<div class="scene ${theme}">${inner}</div>`;

// ---------- flow diagram ----------
// Nodes are always visible; flows appear step by step in narration order.
const NODE_W = 320;
const NODE_H = 104;
const nodes = {
  investor: { x: 128, y: 250, title: "투자자", sub: "설비 자금" },
  owner: { x: 800, y: 250, title: "선주", sub: "설비 설치" },
  charterer: { x: 1472, y: 250, title: "용선자", sub: "연료·배출권 부담" },
  ship: { x: 800, y: 470, title: "선박 + 설비", sub: "항차 운항" },
  split: { x: 128, y: 720, title: "분배", sub: "투자자 · 선주" },
  verify: { x: 800, y: 720, title: "절감액 검증", sub: "운항 기록 · 검증기관 승인" },
  escrow: { x: 1472, y: 720, title: "정산 에스크로", sub: "검증된 절감액의 약정분" },
};

function node({ x, y, title, sub }) {
  return `<rect x="${x}" y="${y}" width="${NODE_W}" height="${NODE_H}" fill="var(--layer)" stroke="var(--text-primary)" stroke-width="1"/>
<text x="${x + 24}" y="${y + 44}" font-size="28" font-weight="600">${esc(title)}</text>
<text x="${x + 24}" y="${y + 80}" font-size="22">${esc(sub)}</text>`;
}

const MONEY = { stroke: "var(--blue-60)", width: 4, dash: "", marker: "m-money" };
const DATA = { stroke: "var(--text-secondary)", width: 3, dash: "10 8", marker: "m-data" };

function flow(points, style, label) {
  const d = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ");
  const text = label
    ? `<text x="${label.x}" y="${label.y}" font-size="24" font-weight="600" text-anchor="${label.anchor ?? "start"}" style="fill:${style === MONEY ? "var(--blue-60)" : "var(--text-primary)"}">${esc(label.text)}</text>`
    : "";
  return `<path d="${d}" fill="none" stroke="${style.stroke}" stroke-width="${style.width}" ${style.dash ? `stroke-dasharray="${style.dash}"` : ""} marker-end="url(#${style.marker})"/>${text}`;
}

const FLOW_STEPS = [
  // 1. investor funds the device, owner installs it
  flow([[448, 302], [788, 302]], MONEY, { x: 618, y: 284, text: "1  설비 자금", anchor: "middle" }) +
    flow([[960, 354], [960, 458]], { stroke: "var(--text-primary)", width: 2, dash: "", marker: "m-line" }, { x: 984, y: 416, text: "설비 설치" }),
  // 2. voyage data is verified
  flow([[960, 574], [960, 708]], DATA, { x: 984, y: 650, text: "2  항차 운항 기록" }),
  // 3. charterer pays the agreed share of verified savings
  flow([[1632, 354], [1632, 708]], MONEY, { x: 1608, y: 540, text: "3  검증된 절감액의 약정분", anchor: "end" }) +
    flow([[1120, 772], [1460, 772]], DATA, { x: 1290, y: 754, text: "인정 절감량", anchor: "middle" }),
  // 4. escrow pays investors and the owner
  flow([[1632, 824], [1632, 900], [288, 900], [288, 836]], MONEY, { x: 960, y: 940, text: "4  분배 명세대로 지급", anchor: "middle" }) +
    flow([[240, 720], [240, 366]], MONEY, { x: 264, y: 560, text: "투자자 몫" }) +
    flow([[400, 720], [400, 410], [880, 410], [880, 366]], MONEY, { x: 424, y: 440, text: "선주 몫" }),
];

function flowScene(step) {
  const closing = step >= 5;
  return scene(
    "g10",
    `<div class="kicker">구조</div>
<div class="claim" style="font-size:48px;line-height:56px">검증된 절감액만 투자자와 선주에게 분배한다</div>
<svg width="${WIDTH}" height="800" viewBox="0 200 ${WIDTH} 800" style="position:absolute;left:0;top:200px">
  <defs>
    <marker id="m-money" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--blue-60)"/></marker>
    <marker id="m-data" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--text-secondary)"/></marker>
    <marker id="m-line" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--text-primary)"/></marker>
  </defs>
  <rect x="64" y="650" width="1792" height="300" fill="var(--layer-accent)"/>
  <text x="496" y="694" font-size="24" font-weight="600">Tidemark on Solana</text>
  ${Object.values(nodes).map(node).join("")}
  ${FLOW_STEPS.slice(0, Math.min(step, 4)).join("")}
</svg>
${closing ? `<div class="band g100"><div class="tag">전제</div><div class="text">검증되지 않은 항차는 정산되지 않는다</div></div>` : ""}`,
  );
}

// ---------- 12-month path ----------
const PATH = [
  ["0~3개월", "실증에 가격차 모듈 제안. 요청: 석 달 치 유종별 소모 기록과 가동 기록"],
  ["3~9개월", "선박 1척 시범 정산. 원화는 모의"],
  ["9~12개월", "장외거래소 상품의 사후 공시 연계"],
];

function pathScene(step) {
  const tiles = PATH.map(
    ([head, text], i) => `<div class="tile${i < Math.min(step, 3) ? "" : " off"}${i === step - 1 && step <= 3 ? " mark" : ""}"><div class="head">${esc(head)}</div><div class="text">${esc(text)}</div></div>`,
  ).join("");
  return scene(
    "g10",
    `<div class="kicker">경로</div>
<div class="claim">12개월: 제안, 시범 정산, 공시 연계</div>
<div class="tiles" style="grid-template-columns:repeat(3,1fr)">${tiles}</div>
<div class="note" style="font-size:28px;line-height:40px;${step >= 4 ? "" : "visibility:hidden"}">제안 단계이며 협의된 곳은 없음 · 수수료 매출은 제도 시행(2027-02-04) 뒤</div>`,
  );
}

// ---------- position next to the organizer's pilot ----------
function pilotScene(step) {
  const hide = (from) => (step >= from ? "" : "visibility:hidden;");
  return scene(
    "g10",
    `<div class="kicker">부산 STO 실증과의 관계</div>
<div class="claim">증권은 증권사가, 사후 검증과 분배는 Tidemark가</div>
<div class="tiles" style="grid-template-columns:1fr;gap:16px;margin:auto 0 0">
  <div class="tile" style="min-height:0"><div class="head">허가형 원장 · 증권사</div><div class="text">증권의 발행, 유통, 계좌관리</div></div>
  <div class="tile mark" style="${hide(1)}min-height:0;background:var(--layer-accent)"><div class="head">Solana · Tidemark</div><div class="text">항차별 검증, 분배 실행, 공시</div></div>
</div>
<div class="rows" style="${hide(2)}margin:32px 0 auto;grid-template-columns:200px 1fr">
  <div>투자자</div><div>분배금이 어느 항차에서 나왔는지 직접 확인</div>
  <div>공개 원장</div><div>항차별 입력, 계수, 결과, 분배</div>
</div>
<div class="note">기관은 구조 설명용 후보이며 협의된 바 없음</div>`,
  );
}

// ---------- issuance profit by pool size (values from the deck's figures) ----------
function issuanceScene() {
  const figures = JSON.parse(readFileSync(new URL("../../deck/data/figures.json", import.meta.url), "utf8"));
  const eok = (krw) => `${krw < 0 ? "−" : "+"}${(Math.abs(krw) / 1e8).toFixed(2)}억 원`;
  const tiles = figures.issuance.rows
    .map(
      (row) =>
        `<div class="tile${row.net_krw > 0 ? " mark" : ""}" style="min-height:0"><div class="head">${row.ships}척</div><div class="big" style="font-size:68px;line-height:104px;letter-spacing:-1px;white-space:nowrap">${eok(row.net_krw)}</div></div>`,
    )
    .join("");
  const capex = (figures.issuance.capex_krw / 1e8).toFixed(1);
  return scene(
    "g10",
    `<div class="kicker">건당 발행 비용 · 풀 규모별 발행 손익</div>
<div class="claim">여러 척을 한 풀로 묶어 고정비를 나눈다</div>
<div class="tiles" style="grid-template-columns:repeat(4,1fr);gap:24px">${tiles}</div>
<div class="note">[계산, 전제는 가정] 발행 규모 × 수수료 2% − 고정비(풀당 1억 원에 선박 1척 추가마다 1,000만 원). 척당 설비 ${capex}억 원. 신탁 보수, 평가, 공시, 계좌관리 비용과 용선자 신용 위험은 넣지 않음</div>`,
  );
}

// ---------- scrubber: the asset and the price-spread method ----------
function scrubberAsset() {
  return scene(
    "g10",
    `<div class="kicker">부산 STO 실증과의 연결</div>
<div class="claim">실증이 검토한 자산은 스크러버 금융리스 채권 [보도]</div>
<div class="tiles" style="grid-template-columns:1fr 1fr">
  <div class="tile"><div class="head">스크러버 · 황산화물 규제 대응 설비</div><div class="text">연료를 줄이지 않는다.<br>값싼 고유황유를 쓰게 한다</div></div>
  <div class="tile mark"><div class="head">돈이 나오는 곳</div><div class="text">저유황유와 고유황유의 가격차</div></div>
</div>
<div class="note">공개 보도(CEO스코어데일리 2026-10-22) 기준이며 선종과 방식은 보도에 없음. 스크러버는 탄소 감축 설비가 아님</div>`,
  );
}

const SCRUBBER_VOYAGES = [
  ["항차 1 · 전 구간 가동", "55,646,383원"],
  ["항차 2 · 일부 구간 미가동", "54,300,057원"],
  ["항차 3 · 스크러버 고장", "0원"],
];

function scrubberMethod() {
  return scene(
    "g10",
    `<div class="kicker">가격차 방식</div>
<div class="claim">켜진 구간의 고유황유 소모량 × 유종 가격차. 기준선이 필요 없다</div>
<div class="body mono" style="margin-top:40px;font-size:30px;line-height:48px">
  대상 소모량 Q = 스크러버 가동 구간의 고유황유 소모량(미가동 구간 제외)<br>
  절감액 = max(0, 대체 연료비 − 실제 연료비) × (1 − 0.01) · 지급액 = 절감액 × 50%
</div>
<div class="rows" style="grid-template-columns:1fr 480px;margin:auto 0">
  ${SCRUBBER_VOYAGES.map(([name, paid]) => `<div style="font-weight:400">${esc(name)}</div><div style="font-weight:600;text-align:right">${esc(paid)}</div>`).join("")}
</div>
<div class="note">모의 선박 알파 라온(Capesize 벌크선)의 항차 3건을 devnet에서 정산한 지급액. 가격 기준일 2026-12-04. 적용 비율 50%와 계량 오차 1%는 [가정]</div>`,
  );
}

// ---------- public sensor data check ----------
function realDataScene() {
  return scene(
    "g10",
    `<div class="kicker">공개 실선 자료 검증</div>
<div class="claim">회귀만으로는 잡음을 덮지 못했다</div>
<div class="tiles" style="grid-template-columns:1fr 1fr">
  <div class="tile"><div class="head">속력-연료 회귀의 R² (만선)</div><div class="big" style="font-size:136px;line-height:152px">0.016</div><div class="body">요건 0.8 초과</div></div>
  <div class="tile mark"><div class="head">설비 없는 배의 5일 구간 기대 대비 실제</div><div class="big" style="font-size:104px;line-height:152px">−6.0%~+15.2%</div><div class="body">모의의 보수 계수 1.66%로는 설비 없이 3.4%가 절감으로 인정</div></div>
</div>
<div class="note">Kamsarmax 벌크선 1척의 1분 센서 자료 81,342행(약 57일)에 기준선 방식의 규칙을 그대로 적용. Zenodo DOI 10.5281/zenodo.13846854(CC BY 4.0). 한 척, 57일, 일정 출력 운항 구간이라 실선 일반의 값으로 쓸 수 없음</div>`,
  );
}

function stagesScene() {
  return scene(
    "g10",
    `<div class="kicker">적용 순서</div>
<div class="claim">스크러버부터 적용하고, 절감 설비는 on/off 시험을 붙인 다음 단계로 둔다</div>
<div class="tiles" style="grid-template-columns:1fr 1fr">
  <div class="tile mark"><div class="head">1 · 가격차 방식 · 스크러버 리스</div><div class="text">기준선 없이 계량 기록으로 산정</div></div>
  <div class="tile"><div class="head">2 · 기준선 방식 · 연료 절감 설비</div><div class="text">on/off 시험과 흘수 변수가 전제</div></div>
</div>
<div class="note">두 방식 모두 프로그램에 구현되어 devnet에서 동작</div>`,
  );
}

// ---------- expected return (not a promise) ----------
const RETURNS = [
  ["가격차 82달러/t", "−10.8%", "싱가포르 2026-10 월평균"],
  ["가격차 195달러/t", "10.2%", "싱가포르 2026-12 월중 평균(현재)"],
  ["가격차 240달러/t", "16.3%", "2022년 평균"],
];

function returnsScene() {
  const tiles = RETURNS.map(
    ([head, value, basis], i) =>
      `<div class="tile${i === 1 ? " mark" : ""}"><div class="head">${esc(head)}</div><div class="big" style="font-size:120px;line-height:144px">${esc(value)}</div><div class="body">${esc(basis)}</div></div>`,
  ).join("");
  return scene(
    "g10",
    `<div class="kicker">투자자 수익과 위험 · 스크러버 리스 풀의 10년 IRR</div>
<div class="claim">가격차가 좁아지면 손실이다. 예상이며 확정 수익이 아니다</div>
<div class="tiles" style="grid-template-columns:repeat(3,1fr)">${tiles}</div>
<div class="note">[계산, 전제는 가정] 스크러버 5척 풀, 척당 설비 39.7억 원, 용선자 적용 비율 50%, 만기 10년, 잔존 가치 0. 편입 기준 6%는 가격차 168달러부터 넘는다</div>`,
  );
}

export function buildScenes(config) {
  const live = config.liveUrl || "제출 전 입력";
  const repo = config.repoUrl || "제출 전 입력";
  const scenes = {
    problem: scene(
      "g100",
      `<div class="kicker" style="font-weight:400">${esc(EVENT)}</div>
<div class="fill"><div class="display">배를 고치는 돈은 선주가 내고,<br>아낀 연료비는 용선자가 가져간다</div></div>
<div class="label">정기용선 · 설비비는 선주 부담, 연료와 배출권은 용선자 부담 · 선박 설비 투자가 막힌다</div>`,
    ),
    "team-standards": scene(
      "g10",
      `<div class="kicker">팀</div>
<div class="claim">실무자가 아니어서, 공개 표준으로 설계하고<br>공개된 실선 자료로 직접 검증했다</div>
<div class="rows">
  <div>계약</div><div>BIMCO Energy Saving Device Retrofit Addendum 2026</div>
  <div>절감량 산정</div><div>Gold Standard 선박 개조 에너지 효율 방법론 v2.0</div>
  <div>항차 보고 항목</div><div>EU MRV 규정 (EU) 2015/757</div>
  <div>실선 자료</div><div>Kamsarmax 벌크선 1척의 센서 자료 약 57일(공개, CC BY 4.0)</div>
</div>
<div class="note" style="font-size:28px;line-height:40px">확인하지 못한 것은 문서에 목록으로 밝힘</div>`,
    ),
    "team-work": scene(
      "g10",
      `<div class="kicker">한 일</div>
<div style="margin:auto 0 0"><div class="big" style="font-size:150px;line-height:176px">명령 12개 · 테스트 68건</div>
<div class="label">산정 방식 2종(기준선, 가격차)을 구현해 Solana devnet에 배포</div></div>
<div class="rows" style="grid-template-columns:repeat(4,1fr);margin:56px 0 auto">
  <div style="font-weight:600">4인 팀</div><div></div><div></div><div></div>
  <div style="font-weight:400">PM·기획·개발</div><div style="font-weight:400">보안·블록체인 도메인</div><div style="font-weight:400">백엔드·인프라</div><div style="font-weight:400">프론트엔드·기획</div>
</div>
<div class="note">테스트는 cargo test -p alpha 통과 건수 기준</div>`,
    ),
    "scale-ships": scene(
      "g10",
      `<div class="kicker">문제의 크기</div>
<div class="fill"><div class="big">369척</div>
<div class="label">한국선급(부산 본사)이 EU MRV 검증을 맡은 선박</div></div>
<div class="note">EMSA THETIS-MRV 2025년 보고분 공개본 v106에서 집계</div>`,
    ),
    "scale-cost": scene(
      "g10",
      `<div class="kicker">문제의 크기</div>
<div class="claim">369척이 EU 관련 항차에서 한 해에 내는 비용</div>
<div class="bars">
  <div class="name">연료비</div><div class="track"><div class="bar" style="width:960px"></div><div class="value">약 1조 원</div></div>
  <div class="name">배출권</div><div class="track"><div class="bar" style="width:181px"></div><div class="value">약 2,000억 원</div></div>
</div>
<div class="note">[계산] 2025년 보고 물량에 2026-12 가격과 환율을 곱한 규모 추정. 연료 1,012,030t × 801달러, EU ETS 대상 CO₂ 1,692,873t × 84.01유로. 연료는 전량 VLSFO 단가, 배출권은 100% 제출 기준(2026년 배출분부터 100%)</div>`,
    ),
    "scale-candidates": scene(
      "g10",
      `<div class="kicker">문제의 크기</div>
<div class="fill"><div class="big">83~120척</div>
<div class="label">연료 소모 기준으로 절감 설비 후보가 될 수 있는 선박</div></div>
<div class="note">[계산, 전제는 가정] 집계 대상 359척 가운데 일 41.96t 이상(연 250 해상일 가정) 83척, 일 34.97t 이상(연 300 해상일 가정) 120척. 컨테이너선, 자동차운반선, LNG 운반선에 몰려 있음</div>`,
    ),
    "scale-scrubber": scene(
      "g10",
      `<div class="kicker">문제의 크기</div>
<div class="fill"><div class="big">6,912척</div>
<div class="label">스크러버를 단 선박(세계). 선대 총톤수의 30.8%</div></div>
<div class="note">Clarksons Research Green Technology Tracker, 2026-01-01 기준(Hellenic Shipping News 2026-01-06 전재로 확인). 보고된 설비 기준이라 과소 집계일 수 있고 개조 대기 선박은 제외</div>`,
    ),
    fee: scene(
      "g10",
      `<div class="kicker">Solana를 고른 이유</div>
<div class="fill"><div class="big">0.00002 SOL</div>
<div class="label">항차 1건의 검증과 정산 수수료 합계</div></div>
<div class="note">verify_voyage와 settle_voyage, 20,000 lamports. docs/TX-LINKS.md의 devnet 실측</div>`,
    ),
    close: scene(
      "g100",
      `<div class="kicker" style="font-weight:400">${esc(EVENT)}</div>
<div class="fill"><div class="display">Tidemark</div>
<div class="label" style="margin-top:16px">검증된 절감만 분배한다</div>
<dl class="facts"><dt>라이브</dt><dd class="mono">${esc(live)}</dd><dt>저장소</dt><dd class="mono">${esc(repo)}</dd><dt>한계</dt><dd>${LIMITS}</dd></dl></div>`,
    ),
    // Transparent band laid over the product clip.
    "close-limits": `<div class="band g100" style="height:120px"><div class="tag">제품 화면 · 실제 트랜잭션</div><div class="text">${LIMITS}</div></div>`,
  };
  for (let step = 0; step <= 5; step += 1) scenes[`flow-${step}`] = flowScene(step);
  for (let step = 0; step <= 4; step += 1) scenes[`path-${step}`] = pathScene(step);
  for (let step = 0; step <= 2; step += 1) scenes[`pilot-${step}`] = pilotScene(step);
  scenes.issuance = issuanceScene();
  scenes["scrubber-asset"] = scrubberAsset();
  scenes["scrubber-method"] = scrubberMethod();
  scenes.realdata = realDataScene();
  scenes.stages = stagesScene();
  scenes.returns = returnsScene();
  return scenes;
}

export const TRANSPARENT = new Set(["close-limits"]);
