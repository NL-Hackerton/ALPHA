// SVG figures. Geometry sits on the 8px mini unit where the data allows; colours and type come from CSS classes.
import { dec, eok, int, man, pct } from "./format.mjs";

const defs = `<defs>
  <marker id="m-money" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" style="fill:var(--cds-interactive)"/></marker>
  <marker id="m-data" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" style="fill:var(--cds-text-secondary)"/></marker>
  <marker id="m-right" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="10" markerHeight="10" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" style="fill:var(--cds-text-primary)"/></marker>
</defs>`;

// ---------- page 2: structure ----------
export function structureDiagram(f) {
  const p = f.live_pool;
  const W = 1792;
  const H = 640;
  const bw = 184;
  const bh = 72;
  const cx = (i) => 132 + (i - 1) * 260;
  const R1 = 28;
  const R2 = 200;
  const BAND = 336;
  const RB = 400; // band boxes top
  const bbh = 80;

  const node = (i, y, title, sub, h = bh, mono = false) => {
    const x = cx(i) - bw / 2;
    return `<rect class="node" x="${x}" y="${y}" width="${bw}" height="${h}"/>
<text class="s-node" x="${cx(i)}" y="${y + (sub ? h / 2 - 6 : h / 2 + 7)}" text-anchor="middle">${title}</text>
${sub ? `<text class="${mono ? "s-mono" : "s-sub"}" x="${cx(i)}" y="${y + h / 2 + 20}" text-anchor="middle">${sub}</text>` : ""}`;
  };
  const line = (cls, d, both = false) => {
    const m = cls === "l-money" ? "m-money" : cls === "l-data" ? "m-data" : "m-right";
    return `<path class="${cls}" d="${d}" marker-end="url(#${m})"${both ? ` marker-start="url(#${m})"` : ""}/>`;
  };
  const lab = (x, y, text, anchor = "middle", money = false) => `<text class="s-lab${money ? " money" : ""}" x="${x}" y="${y}" text-anchor="${anchor}">${text}</text>`;

  const L = (i) => cx(i) - bw / 2;
  const Rr = (i) => cx(i) + bw / 2;
  const share = pct(p.charterer_share_bps / 10000, 0);
  const inv = Math.round(p.investor_share_of_rest * 100);
  const own = 100 - inv;

  const parts = [
    defs,
    // band
    `<rect class="band" x="0" y="${BAND}" width="${W}" height="${H - BAND - 40}"/>`,
    `<text class="s-node" x="${cx(1) + 24}" y="${BAND + 36}">Tidemark on Solana</text>`,
    `<text class="s-sub" x="${cx(1) + 236}" y="${BAND + 36}">검증·분배·공시 계층. 증권은 두지 않는다</text>`,

    // row 1: owner → trustee → broker → KSD
    node(1, R1, "선주", "자산보유자"),
    node(3, R1, "신탁업자"),
    node(5, R1, "증권사", "발행 주관·계좌관리기관"),
    node(7, R1, "예탁결제원", "총량 관리"),
    line("l-right", `M${Rr(1)} ${R1 + 24}H${L(3) - 2}`),
    lab((Rr(1) + L(3)) / 2, R1 + 14, "절감수익 지급청구권 신탁"),
    line("l-money", `M${L(3)} ${R1 + 52}H${Rr(1) + 3}`),
    lab((Rr(1) + L(3)) / 2, R1 + 76, "발행 대금(설비 자금)", "middle", true),
    line("l-right", `M${Rr(3)} ${R1 + 24}H${L(5) - 2}`),
    lab((Rr(3) + L(5)) / 2, R1 + 14, "수익증권 발행"),
    line("l-money", `M${L(5)} ${R1 + 52}H${Rr(3) + 3}`),
    lab((Rr(3) + L(5)) / 2, R1 + 76, "발행 대금", "middle", true),
    line("l-right", `M${Rr(5)} ${R1 + 36}H${L(7) - 2}`),
    lab((Rr(5) + L(7)) / 2, R1 + 26, "전자등록"),

    // row 2
    node(1, R2, "선박 + 설비"),
    node(3, R2, "용선자", "지급 의무자"),
    node(4, R2, "장외거래소", "예비인가 단계"),
    node(5, R2, "투자자", "적격 확인"),
    line("l-right", `M${cx(1)} ${R1 + bh}V${R2 - 2}`),
    lab(cx(1) + 12, 156, "설비 설치", "start"),
    line("l-right", `M${L(3)} ${R2 + 36}H${Rr(1) + 2}`),
    lab((Rr(1) + L(3)) / 2, R2 + 26, "연료·배출권 부담"),
    line("l-right", `M${Rr(4) + 2} ${R2 + 36}H${L(5) - 2}`, true),
    lab((Rr(4) + L(5)) / 2, R2 + 26, "유통"),
    line("l-right", `M${cx(5) - 32} ${R1 + bh}V${R2 - 2}`),
    lab(cx(5) - 44, 160, "청약·배정", "end"),
    line("l-money", `M${cx(5) + 32} ${R2}V${R1 + bh + 3}`),
    lab(cx(5) + 44, 160, "청약 대금", "start", true),

    // band boxes
    node(1, RB, "데이터 제공자 서명", "submit_voyage", bbh, true),
    node(2, RB, "검증기관 승인", "verify_voyage", bbh, true),
    node(3, RB, "절감액 산정", "가격차 · 기준선", bbh),
    node(4, RB, "정산 에스크로", "settle_voyage", bbh, true),
    node(5, RB, "분배 명세", "claim", bbh, true),
    node(6, RB, "분배 명부", "법적 장부 수량의 반영", bbh),
    node(7, RB, "총량 대사", "reconcile_supply", bbh, true),
    line("l-data", `M${Rr(1)} ${RB + 40}H${L(2) - 3}`),
    line("l-data", `M${Rr(2)} ${RB + 40}H${L(3) - 3}`),
    line("l-data", `M${Rr(3)} ${RB + 40}H${L(4) - 3}`),
    line("l-money", `M${Rr(4)} ${RB + 40}H${L(5) - 3}`),

    // links between the real world and the band
    line("l-data", `M${cx(1)} ${R2 + bh}V${RB - 3}`),
    lab(cx(1) + 12, R2 + bh + 30, "noon report, EU MRV 항차 값", "start"),
    line("l-money", `M${cx(3)} ${R2 + bh}V${R2 + bh + 40}H${cx(4)}V${RB - 3}`),
    lab(cx(3) + 12, R2 + bh + 30, `검증된 절감액의 약정 비율`, "start", true),
    line("l-money", `M${cx(5)} ${RB}V${R2 + bh + 3}`),
    lab(cx(5) + 12, R2 + bh + 24, `투자자 몫 ${inv}%`, "start", true),
    lab(cx(5) + 12, R2 + bh + 46, "현행: 증권사 계좌 지급 뒤 대사", "start"),
    line("l-data", `M${cx(5) + 76} ${R1 + bh}V${R1 + bh + 20}H${cx(6)}V${RB - 3}`),
    lab(cx(6) + 12, R2 + 42, "청약·명의 변경 반영", "start"),
    line("l-data", `M${cx(7)} ${R1 + bh}V${RB - 3}`),
    lab(cx(7) - 12, R2 + 14, "발행 수량", "end"),

    // owner share: back along the bottom and the left margin
    line("l-money", `M${cx(5)} ${RB + bbh}V${RB + bbh + 32}H16V${R1 + 36}H${L(1) - 3}`),
    lab(cx(4), RB + bbh + 22, `선주 몫 ${own}%, 투자자 몫 뒤`, "middle", true),

    // waterfall line
    `<text class="s-sub" x="40" y="${RB + bbh + 64}"><tspan style="font-weight:600">정산액 분배 순서</tspan>  수수료 ${pct(p.fee_bps / 10000, 0)} → 준비금 ${pct(p.reserve_bps / 10000, 0)}(목표 ${man(p.reserve_target_krw)}만 원까지) → 투자자 ${inv} : 선주 ${own}   ·   1인 한도 ${man(p.investor_cap_krw)}만 원   ·   검증되지 않은 항차는 정산되지 않는다</text>`,

    // legend
    `<path class="l-money" d="M0 ${H - 12}H56" marker-end="url(#m-money)"/>`,
    lab(68, H - 7, "원화 흐름", "start", true),
    `<path class="l-data" d="M180 ${H - 12}H236" marker-end="url(#m-data)"/>`,
    lab(248, H - 7, "데이터 흐름", "start"),
    `<path class="l-right" d="M372 ${H - 12}H428" marker-end="url(#m-right)"/>`,
    lab(440, H - 7, "계약·권리 관계", "start"),
  ];
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="금융 구조도">${parts.join("\n")}</svg>`;
}

// ---------- page 3: ships by type ----------
const SHIP_TYPE_KO = {
  "General cargo ship": "일반화물선",
  "Bulk carrier": "벌크선",
  "Container ship": "컨테이너선",
  "Vehicle carrier": "자동차운반선",
  "Chemical tanker": "케미컬 탱커",
  "Oil tanker": "유조선",
  "LNG carrier": "LNG 운반선",
  "Gas carrier": "가스 운반선",
  "Other ship types": "기타",
  "Ro-ro ship": "로로선",
  "Refrigerated cargo carrier": "냉동화물선",
};
export function shipTypeBars(f, width) {
  const rows = [...f.candidates.by_ship_type].sort((a, b) => b.ships - a.ships);
  const rowH = 40;
  const labelW = 136;
  const max = Math.max(...rows.map((r) => r.ships));
  const barMax = width - labelW - 232;
  const top = 32;
  const H = top + rows.length * rowH;
  const out = rows.map((r, i) => {
    const y = top + i * rowH;
    const w = Math.round((r.ships / max) * barMax);
    const wc = Math.round((r.c300 / max) * barMax);
    return `<text class="s-lab" x="${labelW - 12}" y="${y + 26}" text-anchor="end">${SHIP_TYPE_KO[r.type] ?? r.type}</text>
<rect class="bar" x="${labelW}" y="${y + 8}" width="${w}" height="24"/>
${wc ? `<rect class="bar hl" x="${labelW}" y="${y + 8}" width="${wc}" height="24"/>` : ""}
<text class="s-lab" x="${labelW + w + 8}" y="${y + 26}">${int(r.ships)}척 · 후보 ${r.c250 === r.c300 ? r.c300 : `${r.c250}~${r.c300}`}</text>`;
  });
  return `<svg width="${width}" height="${H}" viewBox="0 0 ${width} ${H}" role="img" aria-label="선종별 척수와 편입 후보">
<rect class="bar" x="${labelW}" y="4" width="16" height="16"/><text class="s-lab" x="${labelW + 24}" y="18">척수</text>
<rect class="bar hl" x="${labelW + 80}" y="4" width="16" height="16"/><text class="s-lab" x="${labelW + 104}" y="18">후보(연 300 해상일 가정). 숫자는 250일~300일 가정</text>
<line class="axis" x1="${labelW}" y1="${top}" x2="${labelW}" y2="${H}"/>
${out.join("\n")}</svg>`;
}

// ---------- page 5: baseline curves and voyage days ----------
export function baselineChart(f, width, height) {
  const b = f.baseline_chart;
  const compact = width < 800;
  const m = { l: 72, r: 24, t: compact ? 72 : 40, b: 64 };
  const all = [...b.laden.curve, ...b.ballast.curve, ...b.normal_points, ...b.fault_points];
  const x0 = Math.floor(Math.min(...all.map((p) => p.speed_kn)) * 2) / 2;
  const x1 = Math.ceil(Math.max(...all.map((p) => p.speed_kn)) * 2) / 2;
  const y0 = Math.floor(Math.min(...all.map((p) => p.fuel_t_per_day)) / 5) * 5;
  const y1 = Math.ceil(Math.max(...all.map((p) => p.fuel_t_per_day)) / 5) * 5;
  const X = (v) => m.l + ((v - x0) / (x1 - x0)) * (width - m.l - m.r);
  const Y = (v) => height - m.b - ((v - y0) / (y1 - y0)) * (height - m.t - m.b);
  const path = (c) => c.map((p, i) => `${i ? "L" : "M"}${X(p.speed_kn).toFixed(1)} ${Y(p.fuel_t_per_day).toFixed(1)}`).join("");
  const parts = [];
  const yStep = height < 260 ? 10 : 5;
  for (let v = Math.ceil(y0 / yStep) * yStep; v <= y1; v += yStep) {
    parts.push(`<line class="gridline" x1="${m.l}" y1="${Y(v)}" x2="${width - m.r}" y2="${Y(v)}"/>`);
    parts.push(`<text class="s-axis" x="${m.l - 12}" y="${Y(v) + 6}" text-anchor="end">${v}</text>`);
  }
  for (let v = Math.ceil(x0); v <= x1; v += 1) {
    parts.push(`<line class="axis" x1="${X(v)}" y1="${height - m.b}" x2="${X(v)}" y2="${height - m.b + 6}"/>`);
    parts.push(`<text class="s-axis" x="${X(v)}" y="${height - m.b + 26}" text-anchor="middle">${v}</text>`);
  }
  parts.push(`<line class="axis" x1="${m.l}" y1="${height - m.b}" x2="${width - m.r}" y2="${height - m.b}"/>`);
  parts.push(`<text class="s-axis" x="${width - m.r}" y="${height - 12}" text-anchor="end">대지속력 (노트)</text>`);
  parts.push(`<text class="s-axis" x="0" y="18">24시간 환산 소모량 (t/일), 축은 ${y0}부터</text>`);
  parts.push(`<path class="curve" d="${path(b.laden.curve)}"/>`);
  parts.push(`<path class="curve" d="${path(b.ballast.curve)}"/>`);
  const dot = (p, shape) => {
    const cls = p.status === "valid" ? (shape === "circle" ? "pt" : "pt-fault") : "pt-x";
    const x = X(p.speed_kn);
    const y = Y(p.fuel_t_per_day);
    return shape === "circle" || p.status !== "valid"
      ? `<circle class="${cls}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"/>`
      : `<rect class="${cls}" x="${(x - 4.5).toFixed(1)}" y="${(y - 4.5).toFixed(1)}" width="9" height="9" transform="rotate(45 ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  };
  for (const p of b.fault_points) parts.push(dot(p, "diamond"));
  for (const p of b.normal_points) parts.push(dot(p, "circle"));
  const ld = b.laden.curve[13];
  const bl = b.ballast.curve[10];
  parts.push(`<text class="s-lab" x="${X(ld.speed_kn) - 16}" y="${Y(ld.fuel_t_per_day) - 30}" text-anchor="end" style="font-weight:600">만선 기준선</text>`);
  parts.push(`<text class="s-lab" x="${X(ld.speed_kn) - 16}" y="${Y(ld.fuel_t_per_day) - 8}" text-anchor="end">R² ${dec(b.laden.r2, 3)} · ${b.laden.fit_days}일</text>`);
  parts.push(`<text class="s-lab" x="${X(bl.speed_kn) + 24}" y="${Y(bl.fuel_t_per_day) + 40}" style="font-weight:600">공선 기준선</text>`);
  parts.push(`<text class="s-lab" x="${X(bl.speed_kn) + 24}" y="${Y(bl.fuel_t_per_day) + 62}">R² ${dec(b.ballast.r2, 3)} · ${b.ballast.fit_days}일</text>`);
  const valid = (pts) => pts.filter((p) => p.status === "valid").length;
  if (compact) {
    const ky = 46;
    parts.push(`<circle class="pt" cx="6" cy="${ky - 5}" r="5"/><text class="s-lab" x="20" y="${ky}">1항차 정상, 유효 ${valid(b.normal_points)}일</text>`);
    parts.push(`<rect class="pt-fault" x="225.5" y="${ky - 9.5}" width="9" height="9" transform="rotate(45 230 ${ky - 5})"/><text class="s-lab" x="244" y="${ky}">3항차 압축기 고장, 유효 ${valid(b.fault_points)}일</text>`);
    parts.push(`<circle class="pt-x" cx="508" cy="${ky - 5}" r="5"/><text class="s-lab" x="522" y="${ky}">제외일</text>`);
  } else {
    const kx = m.l + 24;
    const ky = m.t + 28;
    parts.push(`<circle class="pt" cx="${kx}" cy="${ky - 5}" r="5"/><text class="s-lab" x="${kx + 16}" y="${ky}">1항차 만선(정상), 유효일 ${valid(b.normal_points)}</text>`);
    parts.push(`<rect class="pt-fault" x="${kx - 4.5}" y="${ky + 14.5}" width="9" height="9" transform="rotate(45 ${kx} ${ky + 19})"/><text class="s-lab" x="${kx + 16}" y="${ky + 24}">3항차 만선(압축기 고장), 유효일 ${valid(b.fault_points)}</text>`);
    parts.push(`<circle class="pt-x" cx="${kx}" cy="${ky + 43}" r="5"/><text class="s-lab" x="${kx + 16}" y="${ky + 48}">제외일(양쪽에서 뺀다)</text>`);
  }
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="기준선 곡선과 항차 실제 소모량">${parts.join("\n")}</svg>`;
}

export { eok };
