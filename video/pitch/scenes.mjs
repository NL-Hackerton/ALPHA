// Pitch scenes as HTML (1920x1080). One claim line plus one big figure or one
// diagram per scene. Values come from the deck figures and research/mrv-public.md.
import { escapeHtml as esc, HEIGHT, WIDTH } from "../lib/common.mjs";

const EVENT = "ALPHA · 부산 블록체인 해커톤 2026 · TRACK 01 Busan RWA";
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
  ship: { x: 800, y: 470, title: "선박 + 절감 설비", sub: "항차 운항" },
  split: { x: 128, y: 720, title: "분배", sub: "투자자 · 선주" },
  verify: { x: 800, y: 720, title: "절감량 검증", sub: "운항 데이터 · 검증기관 승인" },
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
  flow([[960, 574], [960, 708]], DATA, { x: 984, y: 650, text: "2  항차 운항 데이터" }),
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
  <text x="496" y="694" font-size="24" font-weight="600">ALPHA on Solana</text>
  ${Object.values(nodes).map(node).join("")}
  ${FLOW_STEPS.slice(0, Math.min(step, 4)).join("")}
</svg>
${closing ? `<div class="band g100"><div class="tag">전제</div><div class="text">검증되지 않은 항차는 정산되지 않는다</div></div>` : ""}`,
  );
}

// ---------- 12-month path ----------
const PATH = [
  ["0~3개월", "실증 과제에 검증·분배 모듈 제안. 요청: 설비 1종의 석 달 치 운항보고로 기준선 검증"],
  ["3~9개월", "선사 1곳·설비 1종 시범 정산. 원화는 모의"],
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
  const rows =
    step === 2
      ? `<div>수수료</div><div>항차 1건의 검증과 정산 합계 0.00002 SOL</div>
  <div>실측</div><div>verify_voyage와 settle_voyage, 20,000 lamports</div>`
      : `<div>투자자</div><div>분배금이 어느 항차의 어떤 절감에서 나왔는지 직접 확인</div>
  <div>공개 원장</div><div>항차별 입력, 계수, 결과, 분배</div>`;
  return scene(
    "g10",
    `<div class="kicker">부산 탄소감축 STO 실증과의 관계</div>
<div class="claim">증권은 증권사가, 사후 검증과 분배는 ALPHA가</div>
<div class="tiles" style="grid-template-columns:1fr;gap:16px;margin:auto 0 0">
  <div class="tile" style="min-height:0"><div class="head">허가형 원장 · 증권사</div><div class="text">증권의 발행, 유통, 계좌관리</div></div>
  <div class="tile mark" style="${hide(1)}min-height:0;background:var(--layer-accent)"><div class="head">Solana · ALPHA</div><div class="text">항차별 절감 검증, 분배 실행, 공시</div></div>
</div>
<div class="rows" style="${hide(2)}margin:32px 0 auto;grid-template-columns:200px 1fr">
  ${rows}
</div>
<div class="note">기관은 구조 설명용 후보이며 협의된 바 없음. 수수료는 docs/TX-LINKS.md의 실측</div>`,
  );
}

// ---------- expected return (not a promise) ----------
function returnsScene() {
  return scene(
    "g10",
    `<div class="kicker">투자자 수익과 위험</div>
<div class="claim">예상 수익률은 편입 기준이 정한다. 확정 수익이 아니다</div>
<div class="tiles" style="grid-template-columns:1fr 1fr">
  <div class="tile mark"><div class="head">편입 대상 선박 기준 10년 IRR</div><div class="big" style="font-size:144px;line-height:160px">9.3%</div></div>
  <div class="tile"><div class="head">기준 밖 규모</div><div class="big" style="font-size:144px;line-height:160px">−0.4%</div></div>
</div>
<div class="note">[계산, 전제는 가정] 실제 절감률 8%, 척당 설비 200만 달러, 5척 풀, 만기 10년. 편입 대상은 일 40.7t × 연 300 해상일, 기준 밖은 일 30t × 연 250 해상일. 절감이 없으면 분배도 없다</div>`,
  );
}

// ---------- issuance chart ----------
function issuanceChart() {
  // Net result of one issuance by pool size, in 0.01 billion KRW.
  const rows = [["1척", -0.47], ["5척", 1.25], ["12척", 4.27]];
  const zero = 520;
  const unit = 96;
  const bars = rows
    .map(([name, value], i) => {
      const x = 360 + i * 440;
      const h = Math.abs(value) * unit;
      const y = value >= 0 ? zero - h : zero;
      const text = `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(2)}억 원`;
      return `<rect x="${x}" y="${y}" width="200" height="${h}" fill="${value >= 0 ? "var(--blue-60)" : "var(--border-strong)"}"/>
<text x="${x + 100}" y="${value >= 0 ? y - 20 : y + h + 52}" font-size="40" font-weight="300" text-anchor="middle">${text}</text>
<text x="${x + 100}" y="${value >= 0 ? zero + 48 : zero - 20}" font-size="28" font-weight="600" text-anchor="middle">${name}</text>`;
    })
    .join("");
  return `<svg width="1664" height="640" viewBox="0 0 1664 640" style="margin:auto 0">
<line x1="200" y1="${zero}" x2="1464" y2="${zero}" stroke="var(--text-primary)" stroke-width="1"/>
<text x="200" y="${zero - 16}" font-size="22">발행 1건의 손익 0</text>
${bars}</svg>`;
}

// ---------- scene table ----------
export function buildScenes(config) {
  const live = config.liveUrl || "제출 전 입력";
  const repo = config.repoUrl || "제출 전 입력";
  const scenes = {
    problem: scene(
      "g100",
      `<div class="kicker" style="font-weight:400">${esc(EVENT)}</div>
<div class="fill"><div class="display">배를 고치는 돈은 선주가 내고,<br>아낀 연료비는 용선자가 가져간다</div></div>
<div class="label">정기용선 · 설비비는 선주 부담, 연료와 배출권은 용선자 부담</div>`,
    ),
    "team-standards": scene(
      "g10",
      `<div class="kicker">팀</div>
<div class="claim">실무자가 아니어서, 공개 표준만으로 설계하고<br>확인하지 못한 것은 목록으로 밝혔다</div>
<div class="rows">
  <div>계약</div><div>BIMCO Energy Saving Device Retrofit Addendum 2026</div>
  <div>절감량 산정</div><div>Gold Standard 선박 개조 에너지 효율 방법론 v2.0</div>
  <div>항차 보고 항목</div><div>EU MRV 규정 (EU) 2015/757</div>
  <div>규모 자료</div><div>EMSA THETIS-MRV 공개본</div>
</div>
<div class="note" style="font-size:28px;line-height:40px">이 문제를 고른 이유 · 부산에서 이미 실증이 진행 중인 자산</div>`,
    ),
    "team-work": scene(
      "g10",
      `<div class="kicker">한 일</div>
<div style="margin:auto 0 0"><div class="big" style="font-size:168px;line-height:184px">17,528척 → 369척</div>
<div class="label">EU 공개 자료(EMSA THETIS-MRV 2025년 보고분)에서 한국선급 검증 선박을 직접 집계</div></div>
<div class="rows" style="grid-template-columns:repeat(3,1fr);margin:56px 0 0">
  <div>프로그램 명령 12개</div><div style="font-weight:600">테스트 52건 통과</div><div>4인 팀</div>
</div>
<div class="rows" style="grid-template-columns:repeat(4,1fr);margin:0 0 auto;font-size:26px;line-height:36px;font-weight:400">
  <div style="font-weight:400">PM·기획·개발</div><div style="font-weight:400">보안·블록체인 도메인</div><div style="font-weight:400">백엔드·인프라</div><div style="font-weight:400">프론트엔드·기획</div>
</div>
<div class="note">EMSA THETIS-MRV 2025년 보고분 공개본 v106. 테스트는 cargo test -p alpha 통과 기준</div>`,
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
    "scale-split": scene(
      "g10",
      `<div class="kicker">정기용선</div>
<div class="claim">설비비는 선주가 내고, 절감은 용선자에게 간다</div>
<div class="tiles" style="grid-template-columns:1fr 1fr">
  <div class="tile"><div class="head">선주</div><div class="text">절감 설비 설치비 부담</div></div>
  <div class="tile mark"><div class="head">용선자</div><div class="text">연료비와 배출권 비용 부담.<br>설비가 줄인 비용의 수혜</div></div>
</div>
<div class="note">BIMCO ETSA 2022 (c)(i)(발췌 확인), EU ETS 지침 3gc조</div>`,
    ),
    "scale-gap": scene(
      "g10",
      `<div class="kicker">빈자리</div>
<div class="claim">계약의 틀은 생겼고, 실행 도구가 비어 있다</div>
<div class="tiles" style="grid-template-columns:1fr 1fr">
  <div class="tile"><div class="head">생긴 것 · 2026-10-21</div><div class="text">BIMCO Energy Saving Device Retrofit Addendum 2026.<br>성능 평가는 당사자가 Schedule II에 합의</div></div>
  <div class="tile mark"><div class="head">비어 있는 것</div><div class="text">합의한 방법대로 절감을 평가하고<br>그 결과대로 돈을 나누는 공용 도구</div></div>
</div>
<div class="note">BIMCO 공지와 계약 소개문 확인. 조항 본문은 회원 전용이라 확인하지 못함</div>`,
    ),
    "pilot-cost": scene(
      "g10",
      `<div class="kicker">건당 발행 비용</div>
<div class="claim">여러 척을 한 풀로 묶어 고정비를 나눈다</div>
${issuanceChart()}
<div class="note">[계산, 전제는 가정] 수수료 2%, 고정비는 풀당 1억 원에 선박 1척 추가마다 1,000만 원, 척당 설비 200만 달러</div>`,
    ),
    close: scene(
      "g100",
      `<div class="kicker" style="font-weight:400">${esc(EVENT)}</div>
<div class="fill"><div class="display">ALPHA</div>
<div class="label" style="margin-top:16px">검증된 절감만 분배한다</div>
<dl class="facts"><dt>라이브</dt><dd class="mono">${esc(live)}</dd><dt>저장소</dt><dd class="mono">${esc(repo)}</dd><dt>한계</dt><dd>${LIMITS}</dd></dl></div>`,
    ),
    // Transparent band laid over the product clip.
    "close-limits": `<div class="band g100" style="height:120px"><div class="tag">제품 화면 · 실제 트랜잭션</div><div class="text">${LIMITS}</div></div>`,
  };
  for (let step = 0; step <= 5; step += 1) scenes[`flow-${step}`] = flowScene(step);
  for (let step = 0; step <= 4; step += 1) scenes[`path-${step}`] = pathScene(step);
  for (let step = 0; step <= 3; step += 1) scenes[`pilot-${step}`] = pilotScene(step);
  scenes.returns = returnsScene();
  return scenes;
}

export const TRANSPARENT = new Set(["close-limits"]);
