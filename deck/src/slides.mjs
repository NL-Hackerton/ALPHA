// The twelve pages. Every number is read from data/figures.json (f) or onchain.json (product.onchain).
import { baselineChart, shipTypeBars, structureDiagram } from "./charts.mjs";
import { dec, eok, esc, int, joEok, man, pct, shortSig, signedEok, tonnes, usdMan } from "./format.mjs";
import { FLOW_STEPS, REJECTIONS } from "./inputs.mjs";

const EVENT = "부산 블록체인 해커톤 2026 · TRACK 01 Busan RWA";
const sup = (n) => `<sup>${n}</sup>`;
const notes = (items) => `<div class="notes"><ol>${items.map((t, i) => `<li><span class="n">${i + 1}</span>${t}</li>`).join("")}</ol></div>`;
const foot = (page, total) => `<div class="foot"><span>ALPHA · ${EVENT}</span><span class="pn">${page} / ${total}</span></div>`;
const slide = ({ page, total, title, body, footnotes, cls = "g10" }) => ({
  page,
  title,
  html: `<section class="slide ${cls}" data-page="${page}">
<h1>${title}</h1>
<div class="body">${body}</div>
${footnotes?.length ? notes(footnotes) : ""}
${foot(page, total)}
</section>`,
});
const date8 = (n) => `${String(n).slice(0, 4)}-${String(n).slice(4, 6)}-${String(n).slice(6, 8)}`;

export function renderSlides({ f, team, product, total }) {
  const L = f.lit;
  const P = f.prices;
  const S = f.scale;
  const pool = f.live_pool;
  const C = f.cashflow;
  const prem = C.premises;
  const onchain = product?.onchain ?? null;
  const invPct = Math.round(pool.investor_share_of_rest * 100);
  const ownPct = 100 - invPct;
  const feePct = pct(pool.fee_bps / 10000, 0);
  const resPct = pct(pool.reserve_bps / 10000, 0);
  const sharePct = pct(pool.charterer_share_bps / 10000, 0);
  const priceSrc = `연료 ${int(P.vlsfo_usd)}달러/t(싱가포르 VLSFO 2026-12 월중 평균, ENGINE 2026-12-04), EUA ${dec(P.eua_eur, 2)}유로/t(${P.eua_as_of} 정산가, Purely Energy). 환율 ${dec(P.usd_krw, 2)}원/달러(${P.usd_krw_as_of}), ${dec(P.eur_krw, 2)}원/유로(${P.eur_krw_as_of})는 보도·발췌 확인`;
  const out = [];

  // ---------------- 1. cover ----------------
  out.push({
    page: 1,
    title: "배를 고치는 돈은 선주가 내고, 아낀 연료비는 용선자가 가져간다",
    html: `<section class="slide g100 cover" data-page="1">
<div class="brand"><span class="name">ALPHA</span><span>${EVENT}</span></div>
<div class="body hero">
  <div class="t-display">배를 고치는 돈은 선주가 내고,<br>아낀 연료비는 용선자가 가져간다${sup(1)}</div>
  <p class="t-lead">ALPHA는 선박 에너지 절감 설비가 실제로 아낀 연료비와 배출권 비용을 운항 데이터로 항차마다 검증하고, 검증된 절감액만 투자자와 선주에게 분배하는 Solana 검증·분배 계층이다.</p>
</div>
<div class="facts">
  <div><div class="k">자산</div><div class="v">선박 에너지 절감 설비의 절감수익 지급청구권</div><div class="d">용선계약과 BIMCO Energy Saving Device Retrofit Addendum 2026에 근거</div></div>
  <div><div class="k">지급 의무자</div><div class="v">정기용선자</div><div class="d">연료와 배출권을 부담하는 쪽이 검증된 절감액의 약정 비율을 지급</div></div>
  <div><div class="k">증권 유형</div><div class="v">비금전신탁 수익증권</div><div class="d">발행·인수·계좌관리는 증권사. 법률 검토 전</div></div>
  <div><div class="k">Solana의 역할</div><div class="v">증권은 허가형 원장에, 검증과 분배 증빙은 Solana에</div><div class="d">법적 계좌부가 아닌 검증·분배·공시 계층</div></div>
</div>
${notes(["정기용선에서 연료와 배출권은 용선자 부담: BIMCO ETS Allowances Clause for Time Charter Parties 2022 (c)(i)(발췌 확인), EU ETS 지침 2003/87/EC 3gc조(개정 2023/959)."])}
${foot(1, total)}
</section>`,
  });

  // ---------------- 2. structure ----------------
  out.push(
    slide({
      page: 2,
      total,
      title: "증권은 허가형 원장에서 발행되고, ALPHA는 검증된 절감액만 에스크로에서 분배한다",
      body: `${structureDiagram(f)}
<p class="t-body-l">ALPHA 단위는 증권이 아니라 법적 계좌부 수량을 비추는 분배 명부다. 청약과 이전 명령은 계좌관리기관 키의 공동 서명이 있어야 실행된다.</p>`,
      footnotes: [
        "기관 이름은 역할 설명용이며 협의된 바 없음. 비금전신탁 수익증권 경로와 성과 조건부 장래채권 신탁의 효력은 법률 검토 전.",
        `분배 비율, 준비금 목표액, 1인 한도는 라이브 데모 풀 "${esc(pool.name)}"(모의 선박 ${pool.ships}척, 발행 ${eok(pool.issue_krw)}억 원)의 설정값. 1인 한도는 ${man(pool.investor_cap_arg_krw)}만 원과 발행금액의 ${pool.investor_cap_pct_of_issue}% 중 적은 금액.`,
        `장외거래소: KDX·NXT 컨소시엄이 ${L.otc_prelim_license} 수익증권 장외거래중개업 예비인가(금융위원회), 본인가는 확인 못함.`,
        "원화 스테이블코인 미입법. 현행 운영은 산정과 분배 명세를 온체인에 확정하고 원화는 계좌관리기관 계좌에서 지급한 뒤 대사. 데모는 시험용 원화 토큰 사용.",
      ],
    }),
  );

  // ---------------- 3. scale ----------------
  out.push(
    slide({
      page: 3,
      total,
      title: `한국선급이 검증한 ${int(S.ships)}척의 EU 관련 항차 연료비는 약 ${joEok(S.fuel_cost_krw)} 원, 배출권 비용은 약 ${joEok(S.ets_cost_krw_100, 1)} 원이다`,
      body: `<div class="grid">
<div class="c5 stack-l">
  <div class="kpi"><div class="label">한국선급(부산 본사) EU MRV 검증 선박, 2025년 보고분${sup(1)}</div><div class="value">${int(S.ships)}<small>척</small></div><div class="formula">공개본 ${int(S.all_ships)}척에서 직접 집계. 연료 ${int(S.fuel_t)} t, EU ETS 대상 CO2 ${int(S.ets_co2_t)} t</div></div>
  <div class="kpi"><div class="label">EU 관련 항차 연료비${sup(2)}</div><div class="value">약 ${joEok(S.fuel_cost_krw)}<small>원</small></div><div class="formula">${int(S.fuel_t)} t × ${int(P.vlsfo_usd)}달러 × ${dec(P.usd_krw, 2)}원</div></div>
  <div class="kpi"><div class="label">배출권 비용, 100% 제출 기준${sup(3)}</div><div class="value">약 ${joEok(S.ets_cost_krw_100, 1)}<small>원</small></div><div class="formula">${int(S.ets_co2_t)} t × ${dec(P.eua_eur, 2)}유로 × ${dec(P.eur_krw, 2)}원</div></div>
</div>
<div class="c6 stack">
  <div><div class="block-title">${int(S.ships)}척의 선종별 척수${sup(1)}</div>${shipTypeBars(f, 652)}</div>
  <p class="t-small">정기용선으로 운항되는 선박이 1차 대상. 정기용선 비중은 공개 자료에 없어 실증에서 확인${sup(5)}</p>
</div>
<div class="c5 stack-l">
  <table class="dense">
    <caption>배출권 비용: 모집단과 제출 비율${sup(4)}</caption>
    <colgroup><col style="width:44%"><col style="width:22%"><col style="width:34%"></colgroup>
    <thead><tr><th>모집단</th><th class="r">제출 비율</th><th class="r">배출권 비용</th></tr></thead>
    <tbody>
      <tr class="hl"><td>한국선급 검증 ${int(S.ships)}척</td><td class="r num">100%</td><td class="r num">${int(S.ets_cost_krw_100 / 1e8)}억 원 [계산]</td></tr>
      <tr><td>같은 ${int(S.ships)}척</td><td class="r num">${L.ets_phase_in_2025_pct}%</td><td class="r num">${int(S.ets_cost_krw_70 / 1e8)}억 원 [계산]</td></tr>
      <tr><td>국적선 약 ${L.kr_flag_ships_2025}척(보도)</td><td class="r num">${L.ets_phase_in_2025_pct}%</td><td class="r num">약 ${L.kr_flag_eua_cost_2025_eok}억 원</td></tr>
    </tbody>
  </table>
  <div class="stack-s">
    <div class="block-title">설비 금융의 공백${sup(6)}</div>
    <ul class="plain">
      <li>에너지 효율 설비 설치비는 통상 ${L.eet_cost_usd_low_man}만~${L.eet_cost_usd_high_man}만 달러. 선박 저당 대출로 다루기에는 작아 무담보 금융이 필요</li>
      <li>GCMD FEET: 2025-11, ${int(L.feet_fund_usd_man)}만 달러. 검증된 절감액에 연동해 상환하는 개조 펀드</li>
      <li>BIMCO Energy Saving Device Retrofit Addendum 2026(${L.bimco_addendum_date}): 성능 평가의 기준선·평가 방법·분배 방식은 당사자가 Schedule II에 합의</li>
      <li>비어 있는 것: 그 평가를 실행하고 결과대로 돈을 나누는 공용 도구</li>
    </ul>
  </div>
</div>
</div>`,
      footnotes: [
        `EMSA THETIS-MRV ${S.source.reporting_period}년 보고분 공개본 v${S.source.version}(${S.source.generated} 생성, ${S.source.retrieved} 받음), 시트 2025 Full ERs에서 Verifier Name이 Korean Register인 행. EU 관련 항차와 EU 항만 정박분의 합이며 전 세계 운항 값이 아님.`,
        `[계산] 전량 VLSFO 단가 환산의 규모 추정, 2025년 물량에 2026-12 가격. ${int(S.ships)}척에는 LNG 운반선 등 연료가 다른 선종 포함. 단가 ${int(P.vlsfo_usd)}달러/t: 싱가포르 VLSFO 2026-12 월중 평균(ENGINE 2026-12-04). 환율 ${P.usd_krw_as_of}(보도·발췌 확인).`,
        `[계산] EUA ${P.eua_as_of} 정산가(Purely Energy), 환율 ${P.eur_krw_as_of} 매매기준율(보도·발췌 확인). 2026년 배출분부터 제출 의무 100%(EU ETS 지침 3gb조).`,
        `국적선 약 ${L.kr_flag_ships_2025}척·약 ${L.kr_flag_eua_cost_2025_eok}억 원: 서울파이낸스 2026-11-12, 2025년분 ${L.ets_phase_in_2025_pct}% 제출 기준 보도. 모집단(국적선)과 제출 비율이 달라 위 계산값과 직접 비교되지 않음.`,
        "EU MRV 공개본의 회사는 책임 회사(주로 ISM 관리회사)이며 선주나 용선자가 아닐 수 있음. 용선 형태는 공개본에 없음.",
        "설치비와 FEET: GCMD 2025(보도·발췌 확인). BIMCO: 2026-10-21 공지와 계약 소개문(조항 본문은 회원 전용이라 확인 못함).",
      ],
    }),
  );

  // ---------------- 4. regulation ----------------
  const regRows = [
    ["ok", "법 시행 확정", `토큰증권 개정법 ${L.sto_law_effective} 시행. 계좌부는 예탁결제원·계좌관리기관이 참여하는 허가형 분산원장. 한 종목은 한 분산원장에서만 발행·유통`, "Solana에 증권을 두지 않음. 분배 명부와 총량 대사만 둠"],
    ["info", `하위법규 입법예고<br><span class="t-small" style="font-weight:400">${L.subordinate_notice_period}, 확정 공포 확인 못함</span>`, `발행인 계좌관리기관 최저자기자본 ${L.issuer_account_min_capital_eok}억 원. 장외거래소 일반투자자 연간 순매수 한도 ${L.otc_retail_net_buy_cap_eok}억 원`, "팀은 인허가 주체가 아님. 연간 순매수 한도는 장외거래소가 관리"],
    ["info", `모범규준 예시<br><span class="t-small" style="font-weight:400">${L.model_code_date}</span>`, `1인 청약 한도 "${int(L.model_code_cap_man)}만 원과 발행금액의 ${L.model_code_cap_pct}% 중 적은 금액"`, `1인 청약·보유 한도와 적격 확인을 프로그램이 강제 <span class="mono">investor_cap_krw</span>`],
    ["warn", "남은 공백 1", "비금전신탁 수익증권의 발행 근거. 자본시장법 개정이 필요하며 통과는 확인 못함", "우회안: 혁신금융서비스 지정 또는 투자계약증권. 검증·분배 모듈은 발행 경로와 무관하게 같음"],
    ["warn", "남은 공백 2", "퍼블릭 체인은 현행 분산원장 요건에 맞지 않음. 금융위: 추후 법 개정 필요", "Solana를 법적 계좌부로 쓰지 않음. 검증·분배·공시 계층으로 둠"],
    ["warn", "남은 공백 3", "원화 스테이블코인 미입법. 온체인 결제는 정책 3단계 과제이며 일정 미정", "현행 운영: 산정과 분배 명세를 온체인에 확정, 원화는 계좌관리기관 계좌에서 지급한 뒤 대사. 시험용 원화 토큰은 제도화 뒤 결제의 선행 구현"],
  ];
  out.push(
    slide({
      page: 4,
      total,
      title: "Solana에는 증권을 두지 않고 검증·분배·공시만 두어, 확정된 제도와 남은 공백 3종에 각각 대응한다",
      body: `<table>
<colgroup><col style="width:19%"><col style="width:40.5%"><col style="width:40.5%"></colgroup>
<thead><tr><th>구분</th><th>제도 내용${sup(1)}</th><th>ALPHA의 처리${sup(2)}</th></tr></thead>
<tbody>
${regRows.map(([k, name, rule, handle]) => `<tr><th><span class="tag ${k}"></span>${name}</th><td>${rule}</td><td>${handle}</td></tr>`).join("\n")}
</tbody></table>
<p class="t-body-l">법적 적합성은 단정하지 않는다. 법률 검토 전이며, 남은 제약은 수익증권 발행 근거, 신탁업자 수탁, 장외거래소 본인가다.</p>`,
      footnotes: [
        `금융위원회 보도자료 2026-10-01(하위법규 입법예고), 금융위원회 "토큰증권 정책방향"과 조각투자 모범규준 ${L.model_code_date}(지평·법률신문 2026-09-10 해설), 이데일리 2026-11-18(퍼블릭 체인·비금전신탁 발언). 2026-12-08 기준.`,
        "ALPHA의 처리 열은 법률 검토 전 설계. 팀은 발행인·계좌관리기관·신탁업자가 아니며 검증·분배 소프트웨어만 공급.",
      ],
    }),
  );

  // ---------------- 5. method ----------------
  const v1 = f.mock.voyages.find((v) => v.key === "9900014-1");
  const fault = f.mock.voyages.find((v) => v.scenario === "device_fault");
  const bc = f.baseline_chart;
  const bau = v1.bau_bps / 10000;
  const unc = v1.uncertainty_bps / 10000;
  out.push(
    slide({
      page: 5,
      total,
      title: "개조 전 기준선에서 자연 개선분과 보수 계수를 곱해 낮춘 뒤, 실제 소모량과의 차이만 절감으로 인정한다",
      body: `<div class="grid">
<div class="c9"><div class="block-title">${esc(bc.vessel_ko)} ${esc(bc.size_class)} 벌크선, ${esc(bc.device_ko)}: 적재 상태별 기준선과 개조 후 항차의 일별 소모량${sup(1)}</div>${baselineChart(f, 994, 384)}</div>
<div class="c7 stack">
  <table class="dense">
    <caption>필터 3종: 걸린 날은 기준선과 실제 양쪽에서 제외${sup(2)}</caption>
    <colgroup><col style="width:46%"><col style="width:30%"><col style="width:24%"></colgroup>
    <thead><tr><th>조건</th><th>사유</th><th class="r">1항차 제외일</th></tr></thead>
    <tbody>
      <tr><td>보퍼트 계급 ${bc.max_beaufort} 초과</td><td>기상</td><td class="r num">${v1.excluded_reasons.weather}</td></tr>
      <tr><td>항해 시간 ${int(bc.min_hours)}시간 미만</td><td>출발일·도착일</td><td class="r num">${v1.excluded_reasons.short_hours}</td></tr>
      <tr><td>회귀에 쓴 속력 범위 밖</td><td>유효 범위</td><td class="r num">${v1.excluded_reasons.speed_out_of_range}</td></tr>
    </tbody>
  </table>
  <div class="tile stack-s">
    <div class="block-title">산정식</div>
    <p>기대 소모량 = 유효일마다 (기준선 곡선 값 × 항해 시간 ÷ 24)를 더한 값</p>
    <p>보정 기준선 = 기대 소모량 × (1 − ${dec(bau, 2)}) × (1 − ${dec(unc, 4)})</p>
    <p>인정 절감량 = max(0, 보정 기준선 − 실제 소모량)</p>
    <p>절감액 = 인정 절감량 × 연료 단가 + 인정 절감량 × 배출계수 × 적용 비율 × EUA 단가</p>
    <p>지급액 = 절감액 × ${sharePct}</p>
  </div>
</div>
</div>
<div>
<div class="block-title">항차 한 건의 산정값: ${esc(v1.vessel_ko)} 1항차, ${esc(v1.route)}, 만선, 유효일 ${v1.valid_days}일 / ${v1.valid_days + v1.excluded_days}일${sup(3)}</div>
<div class="flow">
  <div class="step"><div class="label">기대 소모량</div><div class="value num">${tonnes(v1.baseline_fuel_kg)} t</div><div class="sub">유효일의 기준선 합</div></div>
  <div class="step"><div class="label">보정 기준선</div><div class="value num">${tonnes(v1.adjusted_baseline_kg)} t</div><div class="sub">× ${dec(1 - bau, 2)} × ${dec(1 - unc, 4)}</div></div>
  <div class="step"><div class="label">실제 소모량</div><div class="value num">${tonnes(v1.actual_fuel_kg)} t</div><div class="sub">같은 유효일의 합</div></div>
  <div class="step"><div class="label">인정 절감량</div><div class="value num">${tonnes(v1.creditable_saving_kg)} t</div><div class="sub">기대 소모량의 ${pct(v1.creditable_rate, 2)}</div></div>
  <div class="step"><div class="label">연료비·배출권 절감</div><div class="value num">${man(v1.fuel_saving_krw)}만 + ${man(v1.ets_saving_krw)}만 원</div><div class="sub">CO2 ${tonnes(v1.avoided_co2_kg)} t × 적용 ${pct(v1.eu_coverage_bps / 10000, 0)}</div></div>
  <div class="step result"><div class="label">지급액</div><div class="value num">${int(v1.payable_krw)}원</div><div class="sub">절감액 합의 ${sharePct}</div></div>
</div>
</div>
<p class="t-body"><span class="tag err"></span>고장 항차(${esc(fault.vessel_ko)} ${fault.key.split("-")[1]}항차, 공기윤활 압축기 고장): 보정 기준선 ${tonnes(fault.adjusted_baseline_kg)} t &lt; 실제 ${tonnes(fault.actual_fuel_kg)} t → 인정 절감량 ${int(fault.creditable_saving_kg)}, 지급액 ${int(fault.payable_krw)}원</p>`,
      footnotes: [
        "선박과 항차별 운항 데이터는 모의(고정 시드 생성). 잡음 크기와 일별 절감률 변동은 가정이며 실증에서 실측. 곡선과 산정 기대값: data/vessels.json, data/expected.json.",
        `Gold Standard \"Methodology for Retrofit Energy Efficiency Measures in Shipping\" v2.0(2021-11-13) 기본 모형의 구조(개조 전 회귀 기준선, 제외 필터, 자연 개선분 1%)를 차용. 등록 조건은 R² > ${L.gs_r2_min}. 보수 계수 ${dec(unc, 4)}는 회귀 표준오차에서 구한 90% 단측 하한으로, 방법론에 없는 추가 장치이며 당사자가 Schedule II에 합의하는 값.`,
        `로터세일은 방법론의 대상 조치가 아니라 같은 구조의 확장 적용. 보퍼트 ${bc.max_beaufort} 초과일 제외는 로터세일 효과가 큰 날을 빼므로 인정 절감량이 실제보다 작게 산정됨. 단가 기준일 ${date8(f.mock.price_date)}: 연료 ${int(v1.fuel_grade === "LFO" ? f.mock.fuel_price_krw_per_tonne.LFO : f.mock.fuel_price_krw_per_tonne.HFO)}원/t, EUA ${int(f.mock.eua_price_krw_per_tonne)}원/t, 배출계수 3.151(EU MRV, LFO).`,
      ],
    }),
  );

  // ---------------- 6. product ----------------
  if (product) {
    out.push(
      slide({
        page: 6,
        total,
        title: "여섯 역할이 각자의 화면에서 항차 한 건을 제출부터 청구까지 처리한다",
        body: `<div class="screens">
${product.screens.map((s) => `<figure><img src="${s.url}" alt="${esc(s.role)} 화면"><figcaption><b>${esc(s.role)}</b> <span class="mono">${esc(s.path)}</span><br>${esc(s.does)}</figcaption></figure>`).join("\n")}
</div>`,
        footnotes: ["라이브 화면 캡처. 지갑 설치 없이 세션 풀을 받아 역할을 바꿔 가며 실행. 화면의 선박과 항차 값은 모의 데이터."],
      }),
    );

    // ---------------- 7. on-chain ----------------
    const o = onchain;
    const stepRow = (k) => o.steps.find((s) => s.instruction === k);
    const sol = (lamports) => dec(lamports / 1e9, 6);
    const mismatches = [];
    const cross = o.crosscheck.map((c) => {
      const e = f.mock.voyages.find((v) => v.key === c.voyage_key);
      if (!e) {
        mismatches.push(`${c.voyage_key}: data/expected.json에 없는 항차`);
        return null;
      }
      const same = e.creditable_saving_kg === c.creditable_saving_kg && e.payable_krw === c.payable_krw;
      if (!same) mismatches.push(`${c.voyage_key}: 온체인 ${c.creditable_saving_kg} kg / ${c.payable_krw}원, 참조 구현 ${e.creditable_saving_kg} kg / ${e.payable_krw}원`);
      return { ...c, e };
    });
    if (mismatches.length) throw new Error(`7쪽: 온체인 산정값이 참조 구현과 다르다.\n  ${mismatches.join("\n  ")}`);
    const link = (t) => `<a class="mono" href="${esc(t.explorer_url)}">${shortSig(t.signature)}</a>`;
    out.push(
      slide({
        page: 7,
        total,
        title: `항차 한 건의 제출·검증·정산·청구가 devnet 트랜잭션으로 남고, 온체인 산정값 ${cross.length}건이 참조 구현과 원 단위까지 같다`,
        body: `<div class="grid">
<div class="c9 stack">
  <table>
    <caption>항차 ${esc(o.voyage_key)}의 단계별 트랜잭션(devnet, ${esc(o.measured_on)} 측정)</caption>
    <colgroup><col style="width:24%"><col style="width:36%"><col style="width:20%"><col style="width:20%"></colgroup>
    <thead><tr><th>명령</th><th>서명(탐색기 링크)</th><th class="r">수수료 (SOL)</th><th class="r">연산량 (CU)</th></tr></thead>
    <tbody>
    ${FLOW_STEPS.map((k) => stepRow(k)).map((s) => `<tr><td class="mono">${esc(s.instruction)}</td><td>${link(s)}</td><td class="r num">${sol(s.fee_lamports)}</td><td class="r num">${int(s.compute_units)}</td></tr>`).join("\n")}
    <tr class="hl"><th colspan="2">제출·검증·정산 합계</th><td class="r num">${sol(["submit_voyage", "verify_voyage", "settle_voyage"].reduce((a, k) => a + stepRow(k).fee_lamports, 0))}</td><td class="r num">${int(["submit_voyage", "verify_voyage", "settle_voyage"].reduce((a, k) => a + stepRow(k).compute_units, 0))}</td></tr>
    </tbody>
  </table>
  <table>
    <caption>거절 3종: 실패한 트랜잭션의 서명과 프로그램 오류</caption>
    <colgroup><col style="width:24%"><col style="width:20%"><col style="width:26%"><col style="width:30%"></colgroup>
    <thead><tr><th>경우</th><th>명령</th><th>오류</th><th>서명(탐색기 링크)</th></tr></thead>
    <tbody>
    ${REJECTIONS.map((r) => ({ r, x: o.rejections.find((x) => x.key === r.key) })).map(({ r, x }) => `<tr><td><span class="tag err"></span>${r.label}</td><td class="mono">${r.instruction}</td><td class="mono">${esc(x.error_name)}</td><td>${link(x)}</td></tr>`).join("\n")}
    </tbody>
  </table>
</div>
<div class="c7 stack">
  <div class="tile stack-s">
    <div class="block-title">프로그램 ID (devnet)</div>
    <p class="mono">${esc(o.program_id)}</p>
    <div class="block-title">테스트</div>
    <p>프로그램 테스트 ${int(o.tests.program_passed)}건 통과${Number.isInteger(o.tests.web_passed) ? `, 웹 테스트 ${int(o.tests.web_passed)}건 통과` : ""} <span class="mono">${esc(o.tests.command)}</span></p>
  </div>
  <table>
    <caption>온체인 산정값과 참조 구현(data/expected.json) 대조</caption>
    <colgroup><col style="width:26%"><col style="width:26%"><col style="width:30%"><col style="width:18%"></colgroup>
    <thead><tr><th>항차</th><th class="r">인정 절감량 (kg)</th><th class="r">지급액 (원)</th><th class="c">일치</th></tr></thead>
    <tbody>
    ${cross.map((c) => `<tr><td class="mono">${esc(c.voyage_key)}</td><td class="r num">${int(c.creditable_saving_kg)}</td><td class="r num">${int(c.payable_krw)}</td><td class="c"><span class="tag ok"></span></td></tr>`).join("\n")}
    </tbody>
  </table>
</div>
</div>`,
        footnotes: [
          `수수료와 연산량은 devnet 트랜잭션의 meta.fee, meta.computeUnitsConsumed. 서명은 탐색기 링크. 시험용 원화 토큰 사용, 항차별 운항 데이터는 모의.`,
          `참조 구현: scripts/lib/savings.ts의 computeSavings. noon report 40건 항차의 verify_voyage는 약 ${int(L.verify_cu_40_reports)} CU(docs/PROGRAM.md, 로컬 측정).`,
        ],
      }),
    );
  }

  // ---------------- 8. model code and risks ----------------
  out.push(
    slide({
      page: 8,
      total,
      title: "모범규준의 네 조건에 계약·준비금·등록 요건으로 대응하고, 남는 위험은 편입 기준과 약정으로 좁힌다",
      body: `<div class="grid">
<div class="c6">
<table class="dense roomy">
<caption>조각투자 모범규준(${L.model_code_date}) 조건과 대응${sup(1)}</caption>
<colgroup><col style="width:30%"><col style="width:42%"><col style="width:28%"></colgroup>
<thead><tr><th>조건</th><th>ALPHA 구조의 대응</th><th>구현 위치</th></tr></thead>
<tbody>
<tr><th>이미 체결된 계약 등 기초 법률관계</th><td>용선계약, BIMCO ESD 부속서, Schedule II 프로토콜. 프로토콜 문서의 해시를 선박 계정에 고정</td><td class="mono">Vessel.<wbr>protocol_hash</td></tr>
<tr><th>가까운 장래에 발생 예상</th><td>항차 종료 뒤 정산. ETSA의 월별 통지 주기와 맞춤</td><td class="mono">submit_voyage →<br>settle_voyage</td></tr>
<tr><th>신용보완 등 투자자 보호조치</th><td>준비금 금고(정산액의 ${resPct}를 목표액 ${man(pool.reserve_target_krw)}만 원까지 적립), 선주 몫을 투자자 몫 뒤에 두는 순서, 1인 한도</td><td class="mono">Pool.reserve_vault<br>reserve_bps<br>investor_cap_krw</td></tr>
<tr><th>묶음 요건: 동일 종류, 집합 기준 명확, 부실자산 불포함, 개별자산 구분 정보</th><td>한 풀에는 절감수익 청구권만 편입. 기준선 적합도 R² &gt; ${L.gs_r2_min}인 선박만 등록. 선박·항차별 값 공개 조회</td><td class="mono">register_vessel<br>BaselineFitTooWeak</td></tr>
</tbody></table>
</div>
<div class="c10">
<table class="dense roomy">
<caption>위험과 대응${sup(2)}</caption>
<colgroup><col style="width:21%"><col style="width:57%"><col style="width:22%"></colgroup>
<thead><tr><th>위험</th><th>대응</th><th>구현</th></tr></thead>
<tbody>
<tr class="hl"><th>용선 기간이 회수 기간보다 짧음</th><td>편입 기준: 잔여 용선 기간이 예상 회수 기간 이상인 선박만 편입. 부속서에 승계 조항(후속 용선자 동의 필요). 용선 공백과 선주 직접 운항 기간의 선주 보충 약정은 선주 신용에 의존하며, 신탁으로 얻으려는 선주 도산과의 분리와 방향이 다름</td><td>설계로만 제시</td></tr>
<tr class="hl"><th>통화: 용선자 지급은 달러 관행, 분배는 원화</th><td>환산 기준일은 항차의 가격 기준일, 환율은 그날의 매매기준율. 원화 확정액과 지급일 사이의 환차는 용선자 부담, 항차 간 환율 수준 변동은 투자자 부담. 환헤지 없음${sup(3)}</td><td class="mono">Voyage.price_date</td></tr>
<tr><th>용선자 미지급</th><td>준비금, 미정산 항차의 공개 표시, ETSA (d)와 같은 이행 정지 통지</td><td class="mono">reserve_vault, 항차 상태</td></tr>
<tr><th>선박 매각, 저당권 실행, 전손</th><td>매각 시 잔여 원금 상환 조항, 설비 보험금 청구권의 신탁 편입. 저당권자와의 순위는 법률 검토 대상</td><td>설계로만 제시</td></tr>
<tr><th>배출권·연료 가격 변동</th><td>분배금은 실현 절감액에 연동. 가격과 기준일을 항차마다 기록. 확정 수익 표현 없음</td><td class="mono">Voyage.price_date</td></tr>
<tr><th>기준선 분쟁</th><td>곡선·필터·보수 계수를 계약 시 고정하고 해시로 묶음. 산정은 프로그램이 수행</td><td class="mono">Vessel, verify_voyage</td></tr>
<tr><th>허위 운항보고</th><td>데이터 제공자와 검증기관의 이중 서명. EU MRV 연간 검증 값과 사후 대조</td><td>서명자 기록</td></tr>
</tbody></table>
</div>
</div>
<p class="t-body-l">편입 기준은 두 가지다. 잔여 용선 기간이 예상 회수 기간 이상일 것, 기준선 적합도 R²가 ${L.gs_r2_min}을 넘을 것.</p>`,
      footnotes: [
        `금융위원회 조각투자 모범규준 ${L.model_code_date}(지평·법률신문 2026-09-10 해설). 대응 열은 법률 검토 전 설계. 준비금 목표액은 라이브 데모 풀(발행 ${eok(pool.issue_krw)}억 원) 설정값.`,
        "BIMCO ETSA 2022 (d)는 발췌 확인. 강조한 두 행은 기획 검토에서 더한 항목. 현업 검증 전.",
        "통화 처리와 편입 기준은 설계 제안이며 계약 조건으로 합의할 사항 [가정].",
      ],
    }),
  );

  // ---------------- 9. issuance cost and investor cash flow ----------------
  const I = f.issuance;
  const rowLabel = (r) => (r.capex_usd === I.rows[0].capex_usd ? `${r.ships}척` : `${r.ships}척, 설비 ${usdMan(r.capex_usd)}만 달러`);
  const irrText = (x) => (x === null ? "산출 불가" : pct(Math.abs(x) < 0.0005 ? 0 : x, 1));
  const profiles = prem.profiles;
  const cfRows = profiles
    .flatMap((p) => p.capex_usd.map((capex) => ({ p, capex })))
    .map(({ p, capex }) => {
      const rows = C.rows.filter((r) => r.profile === p.key && r.capex_usd === capex);
      return rows
        .map(
          (r, i) => `<tr>
${i === 0 ? `<th rowspan="${rows.length}">${p.label}${sup(2)}<br><span style="font-weight:400">설비 ${usdMan(capex)}만 달러, 풀 ${eok(r.issue_krw)}억 원</span></th>` : ""}
<td class="r num">${pct(r.actual_rate, 0)}</td><td class="r num">${pct(r.creditable_rate, 3)}</td><td class="r num">${eok(r.per_ship_payable_krw, 2)}</td>
<td class="r num">${eok(r.linked.investor_annual_krw)}</td><td class="r num">${dec(r.linked.payback_years)}년</td><td class="r num">${irrText(r.linked.irr)}</td>
<td>${r.linked.within_limit ? '<span class="tag ok"></span>충족' : '<span class="tag err"></span>미달'}</td></tr>`,
        )
        .join("\n");
    })
    .join("\n");
  const mockRotor = f.mock.voyages.filter((v) => v.imo === 9900014);
  const D = C.decomposition;
  const Op = C.options;
  const metz = profiles.find((p) => p.key === "metzger");
  out.push(
    slide({
      page: 9,
      total,
      title: `발행 손익은 ${I.rows[1].ships}척 풀부터 남고, 투자자 회수는 선박의 연료 소모량과 설비비가 정하므로 편입 기준이 상품의 일부다`,
      body: `<div class="stack">
<div class="grid">
<div class="c5 stack">
<table class="dense tight">
<caption>풀 규모별 발행 손익 [계산], 억 원${sup(1)}</caption>
<colgroup><col style="width:36%"><col style="width:16%"><col style="width:17%"><col style="width:14%"><col style="width:17%"></colgroup>
<thead><tr><th>풀 구성</th><th class="r">발행 규모</th><th class="r">수수료 ${pct(prem.fee_rate, 0)}</th><th class="r">고정비</th><th class="r">차액</th></tr></thead>
<tbody>
${I.rows.map((r, i) => `<tr${i === 2 ? ' class="hl"' : ""}><th>${rowLabel(r)}</th><td class="r num">${eok(r.issue_krw)}</td><td class="r num">${eok(r.fee_krw, 2)}</td><td class="r num">${eok(r.fixed_krw)}</td><td class="r num">${signedEok(r.net_krw)}</td></tr>`).join("\n")}
</tbody></table>
<ul class="plain t-small">
  <li>손익분기 ${I.breakeven_ships}척 [계산: ${eok(I.rows[0].fee_krw, 2)}N = ${eok(I.rows[0].fixed_krw)} + 0.1(N − 1), N = ${dec(I.breakeven_exact)}]</li>
  <li>"수백억 원 규모 발행이어야 사업성" 발언에는 ${I.rows[2].ships}척(${int(I.rows[2].issue_krw / 1e8)}억 원) 행이 대응</li>
  <li>고정비에 신탁 보수, 평가, 공시, 계좌관리 비용은 미포함</li>
  <li>법률 검토 전, 항차별 운항 데이터는 모의, 현업 검증 전</li>
</ul>
</div>
<div class="c11">
<table class="dense tight">
<caption>투자자 현금흐름: 시나리오 풀 ${prem.pool_ships}척(라이브 데모 풀 ${pool.ships}척·${eok(pool.issue_krw)}억 원과 다름), 비율 분배 [계산, 전제 가정${sup(3)}], 억 원. 예상이며 확정 수익이 아님</caption>
<colgroup><col style="width:27%"><col style="width:8%"><col style="width:10%"><col style="width:13%"><col style="width:12%"><col style="width:9%"><col style="width:10%"><col style="width:11%"></colgroup>
<thead><tr><th>선박 전제와 설비비</th><th class="r">실제 절감률</th><th class="r">인정 절감률${sup(4)}</th><th class="r">척당 연 용선자 지급분</th><th class="r">풀 연 투자자 분배</th><th class="r">단순 회수</th><th class="r">${prem.maturity_years}년 IRR</th><th>편입 기준 ${prem.payback_limit_years}년</th></tr></thead>
<tbody>
${cfRows}
</tbody></table>
</div>
</div>
<div>
<div class="block-title">회수를 깎는 단계 [계산]: 실제 절감액 100 가운데 투자자 몫 ${dec(D.steps.investor)}. 인정되지 않은 ${dec(D.not_recognised)}(제외일, 자연 개선분, 보수 계수)과 지급 비율 밖의 ${dec(D.steps.valid_days - D.steps.payable)}, 합 ${dec(D.charterer_keeps)}은 용선자에게 남는다</div>
<div class="flow">
  <div class="step"><div class="label">실제 절감액</div><div class="value num">100</div><div class="sub">실제 절감률 ${pct(D.actual_rate, 0)} 기준</div></div>
  <div class="step"><div class="label">인정 절감률</div><div class="value num">${dec(D.steps.recognised)}</div><div class="sub">× ${dec(D.recognition_factor, 3)} 자연 개선분·보수 계수</div></div>
  <div class="step"><div class="label">유효일 비율</div><div class="value num">${dec(D.steps.valid_days)}</div><div class="sub">× ${dec(D.valid_day_ratio, 3)} 제외일은 인정 안 함</div></div>
  <div class="step"><div class="label">용선자 지급 비율</div><div class="value num">${dec(D.steps.payable)}</div><div class="sub">× ${dec(D.charterer_share, 2)}</div></div>
  <div class="step"><div class="label">수수료 차감</div><div class="value num">${dec(D.steps.after_fee)}</div><div class="sub">× ${dec(D.after_fee, 2)}</div></div>
  <div class="step result"><div class="label">투자자 몫</div><div class="value num">${dec(D.steps.investor)}</div><div class="sub">× ${dec(D.investor_share, 2)}, 선주 ${dec(D.owner)}</div></div>
</div>
</div>
<div>
<div class="block-title">조건 조정의 여지: 프로그램이 구현한 것은 비율 분배이고 아래 셋은 설계 제안 [가정]${sup(5)}. 기준은 단순 회수 ${dec(Op.base.linked.payback_years)}년, IRR ${irrText(Op.base.linked.irr)}</div>
<div class="grid stretch">
  <div style="padding:var(--spacing-04) var(--spacing-05)" class="c5 tile t-small"><span class="strong">(가) 순차 분배</span> 원금 회수 전까지 투자자 몫 우선, 선주 몫은 회수 뒤. 단순 회수 ${dec(Op.sequential.payback_years)}년, IRR ${irrText(Op.sequential.irr)}</div>
  <div style="padding:var(--spacing-04) var(--spacing-05)" class="c5 tile t-small"><span class="strong">(나) 센서 기반 on/off 검증</span> 보수 계수 ${pct(prem.uncertainty, 1)} → ${pct(Op.onoff.uncertainty, 1)}. 단순 회수 ${dec(Op.onoff.payback_years)}년, IRR ${irrText(Op.onoff.irr)}. 센서·시험 비용 미반영</div>
  <div style="padding:var(--spacing-04) var(--spacing-05)" class="c6 tile t-small"><span class="strong">(다) 최저 리스료 결합형</span> 최저 지급액(발행액 ÷ ${prem.maturity_years}년)에 검증된 초과분을 더함. 단순 회수 ${dec(Op.hybrid.payback_years)}년, IRR ${irrText(Op.hybrid.irr)}. 리스 이용자 신용에 의존</div>
</div>
</div>
</div>`,
      footnotes: [
        `발행 단가 발언(${L.organizer_issue_example_eok}억 원 발행 시 수수료 약 2%, 법률 자문 등 ${L.organizer_legal_cost_eok}억 원 이상, 수백억 원 규모여야 사업성): CEO스코어데일리 2026-10-22. 고정비 풀당 1억 원과 선박 1척 추가마다 1,000만 원은 가정.`,
        `일 ${baseP(profiles).fuel_t_per_day} t × ${baseP(profiles).sea_days_per_year}일: 모의 선박과 같은 Kamsarmax 급 가정. 일 ${dec(metz.fuel_t_per_day)} t × ${metz.sea_days_per_year}일: Metzger(2021, WMU J. Marit. Aff. 21(1)) 사례 선박의 IFO380 일 ${metz.fuel_t_per_day_ifo380} t(VLSFO 환산), 연 약 ${metz.sea_days_per_year} 해상일, 로터세일 2기 ${usdMan(I.rows[0].capex_usd)}만 달러. ${usdMan(I.rows[3].capex_usd)}만 달러: GCMD가 밝힌 통상 설치비의 하한(보도·발췌 확인). 환율은 3쪽과 같음. 지급 비율 ${pct(prem.charterer_share, 0)}는 Metzger(2021)의 pay-as-you-save 조건.`,
        `인정 절감률 = (1 − ${dec(prem.bau, 2)}) × (1 − ${dec(prem.uncertainty, 3)}) − (1 − 실제 절감률). 유효일 비율 ${pct(prem.valid_day_ratio, 1)}는 모의 7항차 ${f.mock.all_days}일 중 ${f.mock.valid_days}일. 단가는 5쪽과 같음(${date8(f.mock.price_date)}), EU 관련 항차 비중 ${pct(prem.eu_voyage_share, 0)} × 역외 적용 ${pct(prem.eu_coverage, 0)}. 준비금 ${pct(prem.reserve_rate, 0)}, 만기 ${prem.maturity_years}년, 분배가 원리금 전부, 만기 때 준비금 잔액은 투자자 몫, 설비 잔존 가치 0.`,
        `모의 데이터의 인정 절감률: 8%로 생성한 로터세일 항차 ${mockRotor.map((v) => pct(v.creditable_rate, 2)).join(", ")}(보수 계수 ${pct(mockRotor[0].uncertainty_bps / 10000, 2)}). EU 관련 연료 연 ${int(prem.eu_fuel_t)} t 전제는 한국선급 검증 벌크선 중앙값 ${int(S.kr_bulk.fuel_median_t)} t의 약 ${dec(prem.eu_fuel_vs_kr_bulk_median)}배.`,
        `선택지는 표의 둘째 행(일 ${baseP(profiles).fuel_t_per_day} t, ${usdMan(I.rows[0].capex_usd)}만 달러, ${pct(D.actual_rate, 0)}) 기준. (나)의 ${pct(Op.onoff.uncertainty, 1)}는 근거 없는 가정, (다)의 최저 지급액은 이자 없음.`,
      ],
    }),
  );

  // ---------------- 10. differentiation ----------------
  const feeSteps = onchain ? ["submit_voyage", "verify_voyage", "settle_voyage"].map((k) => onchain.steps.find((s) => s.instruction === k)) : null;
  const feeLine = feeSteps
    ? `<li>항차 1건의 제출·검증·정산 수수료 합계 ${dec(feeSteps.reduce((a, s) => a + s.fee_lamports, 0) / 1e9, 6)} SOL(devnet 실측, ${esc(onchain.measured_on)})</li>`
    : "";
  out.push(
    slide({
      page: 10,
      total,
      title: "검증 연동 상환은 선례가 있고, ALPHA의 새 점은 그 검증과 분배를 공개 원장에서 실행하는 것이다",
      body: `<table class="big">
<colgroup><col style="width:17%"><col style="width:23%"><col style="width:22%"><col style="width:16%"><col style="width:22%"></colgroup>
<thead><tr><th></th><th>기초 현금흐름</th><th>성과 검증 주체</th><th>분배 조건</th><th>공개 검증</th></tr></thead>
<tbody>
<tr class="hl"><th>ALPHA<br><span class="t-small" style="font-weight:400">${onchain ? "devnet 구현" : "설계"}</span></th><td>항차별 검증된 절감액</td><td>데이터 제공자와 검증기관의 이중 서명. 산정은 프로그램</td><td>검증 완료가 정산의 전제</td><td>항차별 입력·계수·결과·분배가 공개 원장에 남음</td></tr>
<tr><th>부산 탄소감축 STO 실증<br><span class="t-small" style="font-weight:400">주최 측${sup(1)}</span></th><td>공개 보도상 스크러버 금융리스 채권 토큰화 검토. 병목은 발행 단가와 자산보유자 적격성</td><td>공개 자료에 없음</td><td>발행 계약</td><td>공개 자료에 없음</td></tr>
<tr><th>GCMD FEET${sup(2)}</th><td>절감 연동 리스료</td><td>독립 제3자. 고빈도 센서와 on/off 시험</td><td>펀드 내부</td><td>비공개 사모</td></tr>
</tbody></table>
<div class="grid stretch">
<div class="c5 tile accent-edge stack-s">
  <div class="block-title">한 문장 차별점</div>
  <p class="t-body-l">발행된 증권의 현금흐름이 실제 절감에서 나왔는지를 항차 단위로 증명하고, 그 증명이 있어야만 돈이 나간다.</p>
  <p class="t-small">주최 측 실증의 사후 검증·분배·공시 부품. 데이터 제공자의 서명이 입력, 증권사가 발행한 증권의 분배가 출력. 두 회사의 기존 역할을 대체하지 않고 이음</p>
</div>
<div class="c5 tile stack-s">
  <div class="block-title">왜 블록체인</div>
  <ul class="plain">
    <li>선주, 용선자, 투자자의 이해가 엇갈림</li>
    <li>같은 입력에서 같은 산정 결과가 나오고 그 결과대로만 돈이 움직인다는 것을 세 당사자가 각자 확인</li>
  </ul>
</div>
<div class="c6 tile stack-s">
  <div class="block-title">왜 Solana</div>
  <ul class="plain">
    <li>항차마다 여러 수령자에게 소액을 나누므로 건당 수수료가 낮아야 함</li>
    ${feeLine}
    <li>Token-2022 확장(기본 동결, 영구 위임)으로 적격·한도·이전 통제를 토큰 수준에서 강제</li>
    <li>noon report 40건 항차의 <span class="mono">verify_voyage</span> 약 ${int(L.verify_cu_40_reports)} CU${sup(3)}</li>
  </ul>
</div>
</div>`,
      footnotes: [
        `과기정통부·KISA 지원 과제, ${L.organizer_pilot_start}부터(인사이트코리아 2026-11-18, 서울신문 2026-06-09). 스크러버 금융리스 채권과 병목: CEO스코어데일리 2026-10-22.`,
        `GCMD FEET: 2025-11-20 약정 ${int(L.feet_fund_usd_man)}만 달러, 검증된 연료·규제 절감액에 연동한 pay-as-you-save 리스(보도·발췌 확인). ESD 절감액을 온체인으로 검증·분배하는 가동 사례는 조사 범위에서 확인되지 않음.`,
        "docs/PROGRAM.md 3.13절, 로컬 측정. ALPHA 행은 설계이며 법률 검토 전, 현업 검증 전.",
      ],
    }),
  );

  // ---------------- 11. business ----------------
  const B = f.business;
  const st = Object.fromEntries(B.stages.map((s) => [s.key, s]));
  out.push(
    slide({
      page: 11,
      total,
      title: `첫 고객은 부산 탄소감축 STO 실증이며, 정산 수수료 매출은 제도 시행(${L.sto_law_effective}) 뒤 단계에서 생긴다`,
      body: `<div class="grid">
<div class="c7 stack">
  <div class="tile accent-edge stack-s">
    <div class="block-title">첫 고객: 부산 탄소감축 STO 실증 과제(제안 단계, 협의된 바 없음)${sup(1)}</div>
    <table>
      <colgroup><col style="width:8%"><col style="width:34%"><col style="width:58%"></colgroup>
      <thead><tr><th></th><th>납품물</th><th>내용</th></tr></thead>
      <tbody>
        <tr><td class="num">1</td><th>검증·분배 모듈</th><td>실증 대상 설비 1종의 기준선 등록, 항차 검증, 정산·분배. 공개 저장소와 테스트로 이미 구현</td></tr>
        <tr><td class="num">2</td><th>Schedule II 서식 초안</th><td>기준선 곡선, 필터, 보수 계수, 분배 비율을 적는 Performance Assessment Protocol 서식</td></tr>
        <tr><td class="num">3</td><th>항차별 사후 공시 화면</th><td>항차별 입력·계수·산정 결과·분배 내역의 공개 조회</td></tr>
      </tbody>
    </table>
  </div>
  <div class="grid stretch" style="grid-template-columns:repeat(2,minmax(0,1fr))">
    <div class="tile stack-s" style="grid-column:auto">
      <div class="block-title">수익모델 [가정]</div>
      <ul class="plain">
        <li>풀 등록비 ${man(B.registration_fee_krw)}만 원. 1척 발행 대비 ${f.cashflow.premises.pool_ships}척 풀의 발행 손익 차액 ${eok(I.pool_gain_krw, 2)}억 원의 ${pct(B.registration_fee_share_of_gain, 0)}</li>
        <li>정산 수수료 ${feePct}</li>
        <li>팀은 인허가 없이 검증·분배 소프트웨어만 공급</li>
      </ul>
    </div>
    <div class="tile stack-s" style="grid-column:auto">
      <div class="block-title">단위 경제 [계산]${sup(2)}</div>
      <ul class="plain">
        <li>척당 연 용선자 지급분 ${eok(B.per_ship_payable_krw, 2)}억 원</li>
        <li>× 수수료 ${feePct} = 척당 연 약 ${man(B.per_ship_fee_krw)}만 원</li>
        <li>검증기관 보수는 수수료와 별도로 발행 구조에서 지급 [가정]</li>
      </ul>
    </div>
  </div>
</div>
<div class="c9 stack">
  <table>
    <caption>단계별 매출 시나리오 [계산]. ${st.domestic.ships}척·${st.overseas.ships}척 행은 침투율 ${pct(st.domestic.penetration, 0)} 가정이며 근거 없음</caption>
    <colgroup><col style="width:27%"><col style="width:11%"><col style="width:22%"><col style="width:40%"></colgroup>
    <thead><tr><th>단계</th><th class="r">선박 수</th><th class="r">연 정산액</th><th>매출</th></tr></thead>
    <tbody>
      <tr class="hl"><th>12개월: 실증 납품</th><td class="r num">${st.pilot.ships}척</td><td class="r">모의 원화 시범 정산<br><span class="num">${eok(st.pilot.settled_krw)}억 원 상당</span></td><td>정산 수수료 0. 대가는 실증 개발 용역 또는 등록비 ${man(B.registration_fee_krw)}만 원</td></tr>
      <tr class="muted"><th>제도 시행 뒤: 국내</th><td class="r num">${st.domestic.ships}척</td><td class="r num">${int(st.domestic.settled_krw / 1e8)}억 원</td><td>정산 수수료 연 ${eok(st.domestic.fee_krw)}억 원. 한국선급 검증 ${int(st.domestic.population)}척의 ${pct(st.domestic.penetration, 0)}</td></tr>
      <tr class="muted"><th>제도 시행 뒤: 해외</th><td class="r num">${st.overseas.ships}척</td><td class="r num">${int(st.overseas.settled_krw / 1e8)}억 원</td><td>정산 수수료 연 ${eok(st.overseas.fee_krw)}억 원. EU MRV 연료 보고 벌크선 ${int(st.overseas.population)}척의 ${pct(st.overseas.penetration, 0)}</td></tr>
    </tbody>
  </table>
  <div>
    <div class="block-title">12개월 경로</div>
    <div class="flow">
      <div class="step" style="flex:3"><div class="label">0~3개월</div><div class="sub">부산 탄소감축 STO 실증에 검증·분배 모듈 제안. 한국선급과 Schedule II 서식 검토</div></div>
      <div class="step" style="flex:6"><div class="label">3~9개월</div><div class="sub">선사 1곳·설비 1종 시범 정산(모의 원화). 설비 투자비와 절감률, 유효일 비율, 계측 잡음 실측</div></div>
      <div class="step" style="flex:3"><div class="label">9~12개월</div><div class="sub">장외거래소 유통 상품의 사후 공시 연계. 싱가포르 선사와 GCMD FEET형 펀드로 확장</div></div>
    </div>
  </div>
  <p class="t-small">수수료 매출의 전제: 토큰증권 개정법 시행(${L.sto_law_effective})과 비금전신탁 수익증권 발행 근거 입법. 부산 연계: 한국선급(부산 본사)이 검증기관 자리, 한국선급 검증 ${int(S.ships)}척이 1차 대상 선대${sup(3)}</p>
</div>
</div>`,
      footnotes: [
        "마리나체인 주관, DB증권 참여(인사이트코리아 2026-11-18, 서울신문 2026-06-09). 기관과 협의된 바 없는 제안.",
        `전제는 9쪽과 같음(실제 절감률 ${pct(A_base(f), 0)}, 유효일 비율 ${pct(prem.valid_day_ratio, 1)} 반영). 유효일 비율을 넣지 않은 기획 단계 값은 척당 ${eok(f.spec_reproduction.table8[0].settled_eok * 1e8 / 3, 2)}억 원.`,
        `한국해양진흥공사의 친환경 설비 개량 이차보전·특별보증(자부담 ${L.kobc_self_pay_pct}%, 보증 ${L.kobc_guarantee_years}년, 발췌 확인)은 선주가 빌려 설치하는 구조. 정기용선 선박의 상환 재원을 용선자 지급분으로 잇는 위치 [가정]. 현업 검증 전, 법률 검토 전.`,
      ],
    }),
  );

  // ---------------- 12. team, evidence, limits ----------------
  const members = (team.members ?? []).filter((m) => m.name || m.role || (m.background ?? []).length);
  const teamLine = [team.team_name && `팀 ${esc(team.team_name)}`, team.participation && `${esc(team.participation)} 참가`].filter(Boolean).join(" · ");
  const links = [team.repo_url && `저장소 ${esc(team.repo_url)}`, team.live_url && `라이브 ${esc(team.live_url)}`, team.contact && `연락처 ${esc(team.contact)}`].filter(Boolean);
  const done = [
    `EMSA THETIS-MRV 공개본 ${int(S.all_ships)}척에서 한국선급 검증 ${int(S.ships)}척을 직접 집계`,
    `Solana 프로그램 명령 ${L.program_commands}개 구현`,
    onchain ? `프로그램 테스트 ${int(onchain.tests.program_passed)}건 통과, devnet에서 온체인 산정값 ${onchain.crosscheck.length}건을 참조 구현과 대조` : null,
    `모의 항차 ${f.mock.voyages.length}건의 산정 기대값과 참조 구현 공개`,
    f.evidence.archived_sources ? `조사 원문 ${f.evidence.archived_sources}건 보관, 확인 못한 항목 공개` : "확인 못한 항목 공개",
  ].filter(Boolean);
  out.push(
    slide({
      page: 12,
      total,
      title: "공개 표준과 1차 공개 자료만으로 설계했고, 확인하지 못한 것과 한계를 그대로 밝힌다",
      body: `<p class="t-body-l">${teamLine}${members.length ? " · " + members.map((m) => [m.name, m.role].filter(Boolean).map(esc).join(", ")).join(" / ") : ""}${links.length ? `<br><span class="t-small">${links.join(" · ")}</span>` : ""}</p>
${members.some((m) => (m.background ?? []).length) ? `<ul class="plain t-small">${members.flatMap((m) => (m.background ?? []).map((b) => `<li>${esc(m.name)}: ${esc(b)}</li>`)).join("")}</ul>` : ""}
<div class="grid stretch">
<div class="c4 tile stack-s">
  <div class="block-title">한 일</div>
  <ul class="plain">${done.map((d) => `<li>${d}</li>`).join("")}</ul>
  <div class="block-title rule-top">설계 근거</div>
  <ul class="plain"><li>BIMCO ESD Retrofit Addendum 2026 공지와 소개문</li><li>Gold Standard 방법론 v2.0 전문</li><li>EU MRV 규정 2015/757, EU ETS 지침 2023/959 전문</li></ul>
</div>
<div class="c4 tile stack-s">
  <div class="block-title">확인하지 못한 항목</div>
  <ul class="plain">
    <li>BIMCO 부속서 조항 본문과 Schedule II 서식(회원 전용)</li>
    <li>하위법규 확정 공포, 수익증권 발행 근거 입법 통과, 장외거래소 본인가</li>
    <li>${int(S.ships)}척 가운데 정기용선 선박 수</li>
    <li>Gold Standard 방법론의 개정 여부(자연 개선분 1%)</li>
    <li>설비별 투자비와 국내 실선 절감률 실측값</li>
    <li>가격·환율의 원 자료(보도·발췌 확인 값 사용)</li>
  </ul>
</div>
<div class="c4 tile stack-s">
  <div class="block-title">한계</div>
  <ul class="plain">
    <li>법률 검토 전</li>
    <li>항차별 운항 데이터는 모의. 연간 규모만 EU MRV 공개값</li>
    <li>현업 검증 전. 해운·증권 실무 이력 없음</li>
    <li>가격 오라클 미연동. 가격은 검증기관이 입력</li>
    <li>시험용 원화 토큰 사용</li>
    <li>지급 의무자 교체, on/off 검증 방법, 강제이전은 설계로만 제시</li>
  </ul>
</div>
<div class="c4 tile accent-edge stack-s">
  <div class="block-title">실무자에게 묻는 질문</div>
  <table style="background:none">
    <colgroup><col style="width:10%"><col style="width:90%"></colgroup>
    <tbody>
      <tr><td class="num">1</td><td><span class="strong">Schedule II의 기준선 합의 방식</span><br>noon report 회귀 기준선으로 합의가 되는가, 센서와 on/off 시험을 요구하는가</td></tr>
      <tr><td class="num">2</td><td><span class="strong">실증 대상 설비의 계측 수준</span><br>유량계·축마력계의 고빈도 계측이 있는가, noon report 수준인가</td></tr>
      <tr><td class="num">3</td><td><span class="strong">수익증권 경로의 신탁업자 요건</span><br>성과 조건부 장래채권을 수탁할 신탁업자의 요건과 선례</td></tr>
    </tbody>
  </table>
</div>
</div>
<p class="t-body">다음 단계: 법률 검토, 실증 대상 설비 1종의 실제 noon report로 기준선 적합과 잡음 실측, Schedule II 서식의 현업 검토.</p>`,
      footnotes: [
        `EMSA THETIS-MRV ${S.source.reporting_period}년 보고분 공개본 v${S.source.version}(${S.source.retrieved} 받음). 명령 수: docs/PROGRAM.md 3절. 조사 원문과 확인 못한 항목의 전체 목록: research/domain-esd.md 9절, research/mrv-public.md 5절.`,
        `가격과 환율: ${priceSrc}.`,
      ],
    }),
  );

  return out;
}

function baseP(profiles) {
  return profiles.find((p) => p.key === "base");
}

function A_base(f) {
  const row = f.cashflow.rows.find((r) => r.profile === "base" && Math.abs(r.per_ship_payable_krw - f.business.per_ship_payable_krw) < 1);
  return row.actual_rate;
}
