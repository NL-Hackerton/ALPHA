// The twelve pages. Every number is read from data/figures.json (f) or onchain.json (product.onchain).
import { baselineChart, shipTypeBars, structureDiagram } from "./charts.mjs";
import { bpsFloor, dec, eok, esc, int, joEok, man, pct, shortSig, signedEok, tonnes, usdMan } from "./format.mjs";
import { CLUSTER_LABEL, FLOW, REQUIRED_REJECTIONS } from "./inputs.mjs";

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

export function renderSlides({ f, team, product, total, liveQr }) {
  const L = f.lit;
  const P = f.prices;
  const S = f.scale;
  const pool = f.live_pool;
  const C = f.cashflow;
  const prem = C.premises;
  const I = f.issuance;
  const onchain = product?.onchain ?? null;
  const invPct = Math.round(pool.investor_share_of_rest * 100);
  const ownPct = 100 - invPct;
  const feePct = pct(pool.fee_bps / 10000, 0);
  const resPct = pct(pool.reserve_bps / 10000, 0);
  const sharePct = pct(pool.charterer_share_bps / 10000, 0);
  // one wording for the waterfall on every page
  const WF = `수수료 ${feePct} → 준비금 ${resPct}(목표까지) → 투자자 ${invPct} : 선주 ${ownPct}`;
  const members = (team.members ?? []).filter((m) => m.name || m.role || (m.background ?? []).length);
  const teamSize = members.length > 1 ? `${members.length}인 팀` : esc(team.participation ?? "");
  const teamLabel = [team.team_name && `팀 ${esc(team.team_name)}`, teamSize].filter(Boolean).join(" · ");
  const out = [];

  // ---------------- 1. cover ----------------
  out.push({
    page: 1,
    title: "배를 고치는 돈은 선주가 내고, 아낀 연료비는 용선자가 가져간다",
    html: `<section class="slide g100 cover" data-page="1">
<div class="brand"><span class="name">ALPHA</span><span>${EVENT}${teamLabel ? ` · ${teamLabel}` : ""}</span></div>
<div class="body hero">
  <div class="t-display">배를 고치는 돈은 선주가 내고,<br>아낀 연료비는 용선자가 가져간다${sup(1)}</div>
  <div class="stack">
  <p class="t-lead">ALPHA는 선박 에너지 절감 설비가 실제로 아낀 연료비와 배출권 비용을 운항 데이터로 항차마다 검증하고, 검증된 절감액만 투자자와 선주에게 분배하는 Solana 검증·분배 계층이다.</p>
  <p class="t-body-l">부산 본사 한국선급이 EU MRV를 검증하는 ${int(S.ships)}척이 1차 대상${sup(2)}</p>
  </div>
</div>
<div class="facts">
  <div><div class="k">자산</div><div class="v">선박 에너지 절감 설비의 절감수익 지급청구권</div><div class="d">용선계약과 BIMCO Energy Saving Device Retrofit Addendum 2026에 근거</div></div>
  <div><div class="k">지급 의무자</div><div class="v">정기용선자</div><div class="d">연료와 배출권을 부담하는 쪽이 검증된 절감액의 약정 비율을 지급</div></div>
  <div><div class="k">증권 유형</div><div class="v">비금전신탁 수익증권</div><div class="d">발행·인수·계좌관리는 증권사. 법률 검토 전</div></div>
  <div><div class="k">Solana의 역할</div><div class="v">증권은 허가형 원장에, 검증과 분배 증빙은 Solana에</div><div class="d">법적 계좌부가 아닌 검증·분배·공시 계층</div></div>
</div>
${notes([
  "정기용선에서 연료와 배출권은 용선자 부담: BIMCO ETS Allowances Clause for Time Charter Parties 2022 (c)(i)(발췌 확인), EU ETS 지침 2003/87/EC 3gc조(개정 2023/959).",
  `EMSA THETIS-MRV ${S.source.reporting_period}년 보고분 공개본 v${S.source.version}(${S.source.retrieved} 받음)에서 Verifier Name이 Korean Register인 선박. 그 가운데 정기용선 선박 수는 공개 자료에 없음.`,
])}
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
        `분배 순서(${WF}), 준비금 목표액, 1인 한도는 라이브 데모 풀 "${esc(pool.name)}"(모의 선박 ${pool.ships}척, 발행 ${eok(pool.issue_krw)}억 원)의 설정값. 1인 한도는 ${man(pool.investor_cap_arg_krw)}만 원과 발행금액의 ${pool.investor_cap_pct_of_issue}% 중 적은 금액.`,
        `장외거래소: KDX·NXT 컨소시엄이 ${L.otc_prelim_license} 수익증권 장외거래중개업 예비인가(금융위원회), 본인가는 확인 못함.`,
        "원화 스테이블코인 미입법. 현행 운영은 산정과 분배 명세를 온체인에 확정하고 원화는 계좌관리기관(증권사) 계좌에서 지급한 뒤 대사. 데모의 파란 선은 시험용 원화 토큰의 이동.",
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
  <p class="t-small">정기용선으로 운항되는 선박이 1차 대상. 정기용선 비중은 공개 자료에 없어 실증에서 확인</p>
</div>
<div class="c5 stack-l">
  <table class="dense">
    <caption>배출권 비용: 모집단과 제출 비율${sup(3)}</caption>
    <colgroup><col style="width:44%"><col style="width:22%"><col style="width:34%"></colgroup>
    <thead><tr><th>모집단</th><th class="r">제출 비율</th><th class="r">배출권 비용</th></tr></thead>
    <tbody>
      <tr class="hl"><td>한국선급 검증 ${int(S.ships)}척</td><td class="r num">100%</td><td class="r num">${int(S.ets_cost_krw_100 / 1e8)}억 원 [계산]</td></tr>
      <tr><td>같은 ${int(S.ships)}척</td><td class="r num">${L.ets_phase_in_2025_pct}%</td><td class="r num">${int(S.ets_cost_krw_70 / 1e8)}억 원 [계산]</td></tr>
      <tr><td>국적선 약 ${L.kr_flag_ships_2025}척(보도)</td><td class="r num">${L.ets_phase_in_2025_pct}%</td><td class="r num">약 ${L.kr_flag_eua_cost_2025_eok}억 원</td></tr>
    </tbody>
  </table>
  <div class="stack-s">
    <div class="block-title">설비 금융의 공백${sup(4)}</div>
    <ul class="plain">
      <li>에너지 효율 설비 설치비는 통상 ${L.eet_cost_usd_low_man}만~${L.eet_cost_usd_high_man}만 달러. 9쪽 계산의 기준은 로터세일 2기 문헌값 ${usdMan(I.single.capex_usd)}만 달러</li>
      <li>선박 저당 대출로 다루기에는 작아 무담보 금융이 필요. GCMD FEET(2025-11, ${int(L.feet_fund_usd_man)}만 달러)가 검증된 절감액에 연동해 상환</li>
      <li>BIMCO 부속서(${L.bimco_addendum_date}): 성능 평가의 기준선·평가 방법·분배 방식은 당사자가 Schedule II에 합의</li>
      <li>비어 있는 것: 그 평가를 실행하고 결과대로 돈을 나누는 공용 도구</li>
    </ul>
  </div>
</div>
</div>`,
      footnotes: [
        `EMSA THETIS-MRV ${S.source.reporting_period}년 보고분 공개본 v${S.source.version}(${S.source.retrieved} 받음), Verifier Name이 Korean Register인 행. EU 관련 항차와 EU 항만 정박분의 합. 공개본의 회사는 책임 회사(주로 ISM 관리회사)이며 용선 형태는 실려 있지 않음.`,
        `[계산] 전량 VLSFO 단가 환산의 규모 추정, 2025년 물량에 2026-12 가격. 싱가포르 VLSFO 2026-12 월중 평균(ENGINE 2026-12-04), 환율 ${P.usd_krw_as_of}(보도·발췌 확인).`,
        `[계산] EUA ${P.eua_as_of} 정산가(Purely Energy), 환율 ${P.eur_krw_as_of}(보도·발췌 확인). 국적선 약 ${L.kr_flag_ships_2025}척·약 ${L.kr_flag_eua_cost_2025_eok}억 원은 2025년분 ${L.ets_phase_in_2025_pct}% 제출 기준 보도(서울파이낸스 2026-11-12)로 모집단과 제출 비율이 다름.`,
        `설치비와 FEET: GCMD 2025(보도·발췌 확인). ${usdMan(I.single.capex_usd)}만 달러: Metzger(2021). BIMCO: 2026-10-21 공지와 소개문(조항 본문은 회원 전용이라 확인 못함).`,
      ],
    }),
  );

  // ---------------- 4. regulation ----------------
  const regRows = [
    ["ok", "법 시행 확정", `토큰증권 개정법 ${L.sto_law_effective} 시행. 계좌부는 예탁결제원·계좌관리기관이 참여하는 허가형 분산원장. 한 종목은 한 분산원장에서만 발행·유통`, "Solana에 증권을 두지 않음. 분배 명부와 총량 대사만 둠"],
    ["info", `하위법규 입법예고 <span style="font-weight:400">${L.subordinate_notice_period}, 확정 공포 확인 못함</span>`, `발행인 계좌관리기관 최저자기자본 ${L.issuer_account_min_capital_eok}억 원. 장외거래소 일반투자자 연간 순매수 한도 ${L.otc_retail_net_buy_cap_eok}억 원`, "팀은 인허가 주체가 아님. 연간 순매수 한도는 장외거래소가 관리"],
    ["info", `모범규준 예시 <span style="font-weight:400">${L.model_code_date}</span>`, `1인 청약 한도 "${int(L.model_code_cap_man)}만 원과 발행금액의 ${L.model_code_cap_pct}% 중 적은 금액"`, `1인 청약·보유 한도와 적격 확인을 프로그램이 강제 <span class="mono">investor_cap_krw</span>`],
    ["warn", "남은 공백 1", "비금전신탁 수익증권의 발행 근거. 자본시장법 개정이 필요하며 통과는 확인 못함", "우회안: 혁신금융서비스 지정 또는 투자계약증권. 검증·분배 모듈은 발행 경로와 무관하게 같음"],
    ["warn", "남은 공백 2", "퍼블릭 체인은 현행 분산원장 요건에 맞지 않음. 금융위: 추후 법 개정 필요", "Solana를 법적 계좌부로 쓰지 않음. 검증·분배·공시 계층으로 둠"],
    ["warn", "남은 공백 3", "원화 스테이블코인 미입법. 온체인 결제는 정책 3단계 과제이며 일정 미정", "산정과 분배 명세를 온체인에 확정, 원화는 계좌관리기관 계좌에서 지급한 뒤 대사. 시험용 원화 토큰은 제도화 뒤 결제의 선행 구현"],
  ];
  const staff = L.issuer_account_staff;
  out.push(
    slide({
      page: 4,
      total,
      title: "Solana에는 증권을 두지 않고 검증·분배·공시만 두어, 확정된 제도와 남은 공백 3종에 각각 대응한다",
      body: `<table class="dense">
<colgroup><col style="width:19%"><col style="width:40.5%"><col style="width:40.5%"></colgroup>
<thead><tr><th>구분</th><th>제도 내용${sup(1)}</th><th>ALPHA의 처리${sup(2)}</th></tr></thead>
<tbody>
${regRows.map(([k, name, rule, handle]) => `<tr><th><span class="tag ${k}"></span>${name}</th><td>${rule}</td><td>${handle}</td></tr>`).join("\n")}
</tbody></table>
<table>
<caption>누가 무엇을 인가·등록받아야 하는가: 조사에서 확인된 것만${sup(1)}</caption>
<colgroup><col style="width:19%"><col style="width:50%"><col style="width:31%"></colgroup>
<thead><tr><th>역할</th><th>인가·등록</th><th>상태</th></tr></thead>
<tbody>
<tr><th>증권사</th><td>비금전신탁 수익증권 투자중개업 인가를 받으면 별도 등록 없이 계좌관리기관 자격. 전자등록기관과 시스템 연계 필요</td><td>토큰증권 정책방향</td></tr>
<tr><th>장외거래소</th><td>장외거래중개업 인가. 일반투자자 연간 순매수 한도 관리</td><td>KDX·NXT 예비인가 ${L.otc_prelim_license}, 본인가 확인 못함</td></tr>
<tr><th>신탁업자</th><td>수익증권 발행 주체. 비금전신탁 수익증권의 발행 근거는 자본시장법 개정 필요</td><td>통과 확인 못함. 요건은 12쪽 질문 3</td></tr>
<tr><th>ALPHA(팀)</th><td>발행·중개·계좌관리를 하지 않고 검증·분배 소프트웨어만 공급</td><td>법률 검토 전</td></tr>
</tbody></table>
`,
      footnotes: [
        `금융위원회 보도자료 2026-10-01(하위법규 입법예고), 금융위원회 "토큰증권 정책방향"과 조각투자 모범규준 ${L.model_code_date}(지평·법률신문 2026-09-10 해설), 이데일리 2026-11-18(퍼블릭 체인·비금전신탁 발언). 2026-12-08 기준.`,
        "ALPHA의 처리 열은 법률 검토 전 설계. 법적 적합성은 단정하지 않으며, 남은 제약은 수익증권 발행 근거, 신탁업자 수탁, 장외거래소 본인가.",
      ],
    }),
  );

  // ---------------- 5. method ----------------
  const bc = f.baseline_chart;
  const v1 = f.mock.voyages.find((v) => v.key === bc.normal_key);
  const fault = f.mock.voyages.find((v) => v.key === bc.fault_key);
  const rotor = f.mock.voyages.find((v) => v.imo === prem.uncertainty_vessel_imo);
  const bau = v1.bau_bps / 10000;
  const unc = v1.uncertainty_bps / 10000;
  const won = (x) => `${int(x)}원`;
  const calcRow = (v, mark, name) => `<tr><th><span class="tag ${mark}"></span>${name}<br><span class="t-small" style="font-weight:400">${esc(v.route)}, 유효일 ${v.valid_days}일 / ${v.valid_days + v.excluded_days}일, 적용 ${pct(v.eu_coverage_bps / 10000, 0)}</span></th>
<td class="r num">${tonnes(v.baseline_fuel_kg)} t</td><td class="r num">${tonnes(v.adjusted_baseline_kg)} t</td><td class="r num">${tonnes(v.actual_fuel_kg)} t</td>
<td class="r num">${tonnes(v.creditable_saving_kg)} t<br><span class="t-small">${bpsFloor(v.creditable_rate)}</span></td>
<td class="r num">${won(v.fuel_saving_krw)}</td><td class="r num">${won(v.ets_saving_krw)}</td><td class="r num strong">${won(v.payable_krw)}</td></tr>`;
  out.push(
    slide({
      page: 5,
      total,
      title: "개조 전 기준선에서 자연 개선분과 보수 계수를 곱해 낮춘 뒤, 실제 소모량과의 차이만 절감으로 인정한다",
      body: `<div class="grid">
<div class="c9"><div class="block-title">${esc(bc.vessel_ko)} ${esc(bc.size_class)} 벌크선, ${esc(bc.device_ko)}: 적재 상태별 기준선과 개조 후 항차의 일별 소모량${sup(1)}</div>${baselineChart(f, 994, 328)}</div>
<div class="c7 stack">
  <table class="dense tight">
    <caption>필터 3종: 걸린 날은 기준선과 실제 양쪽에서 제외${sup(2)}</caption>
    <colgroup><col style="width:40%"><col style="width:24%"><col style="width:18%"><col style="width:18%"></colgroup>
    <thead><tr><th>조건</th><th>사유</th><th class="r">1항차 제외일</th><th class="r">3항차 제외일</th></tr></thead>
    <tbody>
      <tr><td>보퍼트 계급 ${bc.max_beaufort} 초과</td><td>기상</td><td class="r num">${v1.excluded_reasons.weather}</td><td class="r num">${fault.excluded_reasons.weather}</td></tr>
      <tr><td>항해 시간 ${int(bc.min_hours)}시간 미만</td><td>출발일·도착일</td><td class="r num">${v1.excluded_reasons.short_hours}</td><td class="r num">${fault.excluded_reasons.short_hours}</td></tr>
      <tr><td>회귀에 쓴 속력 범위 밖</td><td>유효 범위</td><td class="r num">${v1.excluded_reasons.speed_out_of_range}</td><td class="r num">${fault.excluded_reasons.speed_out_of_range}</td></tr>
    </tbody>
  </table>
  <div class="tile stack-s t-small" style="padding:var(--spacing-04) var(--spacing-05)">
    <div class="block-title">산정식</div>
    <p>기대 소모량 = 유효일마다 (기준선 곡선 값 × 항해 시간 ÷ 24)를 더한 값</p>
    <p>보정 기준선 = 기대 소모량 × (1 − ${dec(bau, 2)}) × (1 − ${dec(unc, 4)})</p>
    <p>인정 절감량 = max(0, 보정 기준선 − 실제 소모량)</p>
    <p>절감액 = 인정 절감량 × 연료 단가 + 인정 절감량 × 배출계수 × 적용 비율 × EUA 단가</p>
    <p>지급액 = 절감액 × ${sharePct}</p>
  </div>
</div>
</div>
<table>
<caption>항차 두 건의 산정값: 같은 선박, 같은 식. 설비가 절감을 내지 못하면 지급액은 0${sup(3)}</caption>
<colgroup><col style="width:27%"><col style="width:9%"><col style="width:10%"><col style="width:9%"><col style="width:9%"><col style="width:12%"><col style="width:12%"><col style="width:12%"></colgroup>
<thead><tr><th>항차</th><th class="r">기대 소모량</th><th class="r">보정 기준선<br>× ${dec(1 - bau, 2)} × ${dec(1 - unc, 4)}</th><th class="r">실제 소모량</th><th class="r">인정 절감량</th><th class="r">연료비 절감</th><th class="r">배출권 절감</th><th class="r">지급액<br>절감액의 ${sharePct}</th></tr></thead>
<tbody>
${calcRow(v1, "ok", "1항차 만선, 정상")}
${calcRow(fault, "err", "3항차 만선, 공기윤활 압축기 고장")}
</tbody></table>`,
      footnotes: [
        "선박과 항차별 운항 데이터는 모의(고정 시드 생성). 잡음 크기와 일별 절감률 변동은 가정이며 실증에서 실측. 곡선과 산정 기대값: data/vessels.json, data/expected.json. 톤수는 화면과 같이 0.1 t 아래를 버림.",
        `Gold Standard "Methodology for Retrofit Energy Efficiency Measures in Shipping" v2.0(2021-11-13) 기본 모형의 구조(개조 전 회귀 기준선, 제외 필터, 자연 개선분 1%)를 차용. 공기윤활은 방법론의 대상 조치. 등록 조건은 R² > ${L.gs_r2_min}. 보수 계수는 선박마다 회귀 표준오차에서 구한 90% 단측 하한으로, 방법론에 없는 추가 장치이며 당사자가 Schedule II에 합의하는 값.`,
        `단가 기준일 ${date8(f.mock.price_date)}: 연료 ${int(f.mock.fuel_price_krw_per_tonne[v1.fuel_grade])}원/t, EUA ${int(f.mock.eua_price_krw_per_tonne)}원/t, 배출계수 3.151(EU MRV, LFO). 로터세일(${esc(rotor.vessel_ko)}, 보수 계수 ${dec(rotor.uncertainty_bps / 10000, 4)})은 방법론의 대상 조치가 아니라 같은 구조의 확장 적용이며, 보퍼트 ${bc.max_beaufort} 초과일 제외로 인정 절감량이 실제보다 작게 산정됨.`,
      ],
    }),
  );

  // ---------------- 6. product ----------------
  const o = onchain;
  const clusterKo = o ? CLUSTER_LABEL[o.cluster] : null;
  const isLocal = o?.cluster === "localnet";
  if (product) {
    const shot = (s) => {
      const h = (s.crop.w * 9) / 16;
      return `<figure><div class="crop"><img src="${s.url}" alt="${esc(s.role)} 화면" style="width:${(s.width / s.crop.w) * 100}%;left:${(-s.crop.x / s.crop.w) * 100}%;top:${(-s.crop.y / h) * 100}%"></div><figcaption><b>${esc(s.role)}</b> ${esc(s.does)}</figcaption></figure>`;
    };
    out.push(
      slide({
        page: 6,
        total,
        title: "화면 여섯 개에서 항차 한 건을 제출부터 청구까지 처리한다",
        body: `<div class="screens">
${product.screens.map(shot).join("\n")}
</div>`,
        footnotes: [`제품 화면(${clusterKo}에서 캡처, 1920×1080)의 핵심 영역을 같은 비율로 잘라 보임. 지갑 설치 없이 세션 풀을 받아 역할을 바꿔 가며 실행. 화면의 선박과 항차 값은 모의 데이터, 원화는 시험용 토큰.`],
      }),
    );

    // ---------------- 7. on-chain ----------------
    const sol = (lamports) => dec(lamports / 1e9, 6);
    const sig = (t) => (isLocal || !t.explorerUrl ? `<span class="mono num">${shortSig(t.signature)}</span>` : `<a class="mono num" href="${esc(t.explorerUrl)}">${shortSig(t.signature)}</a>`);
    const flow = FLOW.map((k) => o.steps.find((s) => s.ok && s.instruction === k));
    const run = f.evidence.local_run;
    const sameRun = run && run.cluster === o.cluster;
    if (sameRun) {
      const v = flow.find((x) => x.instruction === "verify_voyage").computeUnits;
      if (v !== run.verify_cu || o.voyageCost.computeUnits !== run.verify_cu + run.settle_cu || o.steps.length !== run.tx_total)
        throw new Error(`7쪽: deck/data/onchain.json과 docs/TX-LINKS.md의 값이 다르다(verify_voyage ${v} / ${run.verify_cu} CU, 트랜잭션 ${o.steps.length} / ${run.tx_total}건). 같은 실행 기록으로 맞춘다.`);
    }
    const programLink = o.cluster === "localnet" ? esc(o.programId) : `<a href="https://explorer.solana.com/address/${esc(o.programId)}${o.cluster === "mainnet-beta" ? "" : `?cluster=${o.cluster}`}">${esc(o.programId)}</a>`;
    const rejected = o.steps.filter((s) => !s.ok);
    const okCount = o.steps.length - rejected.length;
    const required = (s) => REQUIRED_REJECTIONS.some((r) => r.instruction === s.instruction && r.errorName === s.errorName && r.label === s.step);
    const rejRows = [...rejected.filter(required), ...rejected.filter((s) => !required(s))];
    const voyageRows = [];
    for (const s of o.steps) {
      const m = s.step.match(/^(\d{7}-\d+) /);
      if (!m || !s.ok) continue;
      let row = voyageRows.find((r) => r.key === m[1]);
      if (!row) voyageRows.push((row = { key: m[1] }));
      row[s.instruction] = s.computeUnits;
    }
    out.push(
      slide({
        page: 7,
        total,
        title: `항차 한 건의 제출·검증·정산·청구와 거절 ${rejected.length}건이 ${clusterKo} 트랜잭션으로 남는다`,
        body: `<div class="grid">
<div class="c9 stack">
  <table class="dense tight">
    <caption>첫 항차의 단계별 트랜잭션: e2e 실행 기록(${clusterKo}, ${esc(o.generatedAt.slice(0, 10))}). 6쪽 화면과는 다른 세션${sup(1)}</caption>
    <colgroup><col style="width:24%"><col style="width:22%"><col style="width:26%"><col style="width:14%"><col style="width:14%"></colgroup>
    <thead><tr><th>단계</th><th>명령</th><th>서명${isLocal ? "" : "(탐색기 링크)"}</th><th class="r">수수료 (SOL)</th><th class="r">연산량 (CU)</th></tr></thead>
    <tbody>
    ${flow.map((s) => `<tr><td>${esc(s.step)}</td><td class="mono">${esc(s.instruction)}</td><td>${sig(s)}</td><td class="r num">${sol(s.feeLamports)}</td><td class="r num">${int(s.computeUnits)}</td></tr>`).join("\n")}
    <tr class="hl"><th colspan="3">검증과 정산의 합</th><td class="r num">${sol(o.voyageCost.feeLamports)}</td><td class="r num">${int(o.voyageCost.computeUnits)}</td></tr>
    </tbody>
  </table>
  <table class="dense tight">
    <caption>거절 ${rejected.length}건: 실패한 트랜잭션도 서명이 원장에 남는다</caption>
    <colgroup><col style="width:20%"><col style="width:16%"><col style="width:21%"><col style="width:26%"><col style="width:17%"></colgroup>
    <thead><tr><th>경우</th><th>명령</th><th>오류</th><th>사유</th><th>서명</th></tr></thead>
    <tbody>
    ${rejRows.map((s) => `<tr><td><span class="tag err"></span>${esc(s.step)}</td><td class="mono">${esc(s.instruction)}</td><td class="mono">${esc(s.errorName)}</td><td>${esc((s.reason ?? "").replace(/\(.*\)$/, "").trim())}</td><td>${sig(s)}</td></tr>`).join("\n")}
    </tbody>
  </table>
</div>
<div class="c7 stack">
  <div class="tile stack-s">
    <div class="block-title">프로그램 ID</div>
    <p class="mono">${programLink}</p>
    <div class="block-title">실행 기록</div>
    <p>${clusterKo}, 트랜잭션 ${o.steps.length}건(성공 ${okCount}건, 거절 ${rejected.length}건)${sameRun && run.full_session_cost_sol ? `. 세션 생성 ${run.session_create_tx}건 ${dec(run.session_create_seconds, 1)}초 ${dec(run.session_cost_sol, 6)} SOL, 세션 완주 ${dec(run.full_session_cost_sol, 6)} SOL` : ""}</p>
  </div>
  ${team.live_url ? `<div class="tile accent-edge live"><div class="qr">${liveQr}</div><div><div class="block-title">라이브(지갑 설치 없이 실행)</div><p class="t-lead"><a href="${esc(team.live_url)}">${esc(team.live_url.replace(/^https?:\/\//, ""))}</a></p></div></div>` : ""}
  ${
    voyageRows.length
      ? `<table class="dense tight">
    <caption>나머지 항차 ${voyageRows.length}건의 연산량 (CU)</caption>
    <colgroup><col style="width:28%"><col style="width:24%"><col style="width:24%"><col style="width:24%"></colgroup>
    <thead><tr><th>항차</th><th class="r">제출</th><th class="r">검증·산정</th><th class="r">정산·분배</th></tr></thead>
    <tbody>
    ${voyageRows.map((r) => `<tr><td class="mono">${esc(r.key)}</td><td class="r num">${r.submit_voyage ? int(r.submit_voyage) : ""}</td><td class="r num">${r.verify_voyage ? int(r.verify_voyage) : ""}</td><td class="r num">${r.settle_voyage ? int(r.settle_voyage) : ""}</td></tr>`).join("\n")}
    </tbody>
  </table>`
      : ""
  }
</div>
</div>`,
        footnotes: [
          `수수료와 연산량은 각 트랜잭션의 meta.fee, meta.computeUnitsConsumed. ${isLocal ? "로컬 검증자 기록이라 탐색기 링크 대신 서명 앞뒤 8자만 보임. 전체 서명은 docs/TX-LINKS.md." : "서명과 프로그램 ID는 탐색기 링크. 세션 비용은 수수료와 계정 임대료의 합(docs/TX-LINKS.md)."} 시험용 원화 토큰 사용, 항차별 운항 데이터는 모의.`,
          `온체인 산정값과 참조 구현(data/expected.json)의 일치는 프로그램 테스트 data_crosscheck가 항차마다 확인. noon report 40행 항차의 verify_voyage는 ${int(f.evidence.verify_cu_max_reports)} CU(docs/PROGRAM.md, LiteSVM 측정).`,
        ],
      }),
    );
  }

  // ---------------- 8. model code and risks ----------------
  const payback8 = C.rows.find((r) => r.profile === "high" && r.actual_rate === C.options.base_rate).linked.payback_years;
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
<tr><th>신용보완 등 투자자 보호조치</th><td>${WF}. 준비금 목표액 ${man(pool.reserve_target_krw)}만 원, 1인 한도</td><td class="mono">Pool.reserve_vault<br>reserve_bps<br>investor_cap_krw</td></tr>
<tr><th>묶음 요건: 동일 종류, 집합 기준 명확, 부실자산 불포함, 개별자산 구분 정보</th><td>한 풀에는 절감수익 청구권만 편입. 기준선 적합도 R² &gt; ${L.gs_r2_min}인 선박만 등록. 선박·항차별 값 공개 조회</td><td class="mono">register_vessel<br>BaselineFitTooWeak</td></tr>
</tbody></table>
</div>
<div class="c10">
<table>
<caption>위험과 대응${sup(2)}</caption>
<colgroup><col style="width:24%"><col style="width:58%"><col style="width:18%"></colgroup>
<thead><tr><th>위험</th><th>대응</th><th>구현</th></tr></thead>
<tbody>
<tr><th>용선 기간이 회수 기간보다 짧음</th><td>잔여 용선 기간이 예상 회수 기간 이상인 선박만 편입(9쪽 편입 대상 기준 ${dec(payback8)}년, 해당 선박 수는 실증에서 확인). 부속서에 승계 조항. 선주 보충 약정은 선주 신용에 의존</td><td>설계만</td></tr>
<tr class="hl"><th>용선자 신용</th><td>준비금, 미정산 항차 공개, 이행 정지 통지. 미지급 손실률은 9쪽 수익 계산에 미포함</td><td class="mono">reserve_vault</td></tr>
<tr><th>통화: 지급은 달러, 분배는 원화</th><td>항차의 가격 기준일 환율로 원화 확정. 확정 뒤 환차는 용선자, 항차 간 환율 변동은 투자자 부담${sup(3)}</td><td class="mono">price_date</td></tr>
<tr><th>선박 매각, 저당권 실행, 전손</th><td>매각 시 잔여 원금 상환 조항, 설비 보험금 청구권의 신탁 편입. 저당권자와의 순위는 법률 검토 대상</td><td>설계만</td></tr>
<tr><th>연료·배출권 가격 변동</th><td>분배금은 실현 절감액에 연동. 가격과 기준일을 항차마다 기록</td><td class="mono">price_date</td></tr>
<tr><th>기준선 분쟁, 허위 운항보고</th><td>곡선·필터·보수 계수를 계약 때 고정하고 해시로 묶음. 데이터 제공자와 검증기관의 이중 서명</td><td class="mono">verify_voyage</td></tr>
</tbody></table>
</div>
</div>
<p class="t-body-l">편입 기준은 세 가지다. 잔여 용선 기간이 예상 회수 기간 이상, 기준선 적합도 R² ${L.gs_r2_min} 초과, 예상 IRR ${pct(prem.required_irr, 0)} 이상(9쪽).</p>`,
      footnotes: [
        `금융위원회 조각투자 모범규준 ${L.model_code_date}(지평·법률신문 2026-09-10 해설). 대응 열은 법률 검토 전 설계. 준비금 목표액은 라이브 데모 풀(발행 ${eok(pool.issue_krw)}억 원) 설정값.`,
        "이행 정지 통지는 BIMCO ETSA 2022 (d)와 같은 방식(발췌 확인). 현업 검증 전.",
        `통화 처리, 편입 기준, 요구수익률 ${pct(prem.required_irr, 0)}는 설계 제안이며 계약 조건으로 합의할 사항 [가정].`,
      ],
    }),
  );

  // ---------------- 9. issuance cost and investor cash flow ----------------
  const irrText = (x) => (x === null ? "산출 불가" : pct(Math.abs(x) < 0.0005 ? 0 : x, 1));
  const irrCell = (o) => `<span class="tag ${o.meets_required_irr ? "ok" : "err"}"></span>${irrText(o.irr)}`;
  const profiles = prem.profiles;
  const cfRows = profiles
    .map((p) => {
      const rows = C.rows.filter((r) => r.profile === p.key);
      return rows
        .map(
          (r, i) => `<tr>
${i === 0 ? `<th rowspan="${rows.length}">${p.role}${sup(2)}<br><span style="font-weight:400">${p.label}<br>설비 ${usdMan(r.capex_usd)}만 달러, 풀 ${eok(r.issue_krw)}억 원</span></th>` : ""}
<td class="r num">${pct(r.actual_rate, 0)}</td><td class="r num">${pct(r.creditable_rate, 3)}</td><td class="r num">${eok(r.per_ship_payable_krw, 2)}</td>
<td class="r num">${eok(r.linked.investor_annual_krw)}</td><td class="r num">${dec(r.linked.payback_years)}년</td><td class="r num">${irrText(r.linked.irr)}</td>
<td>${r.linked.meets_required_irr ? '<span class="tag ok"></span>충족' : '<span class="tag err"></span>미달'}</td></tr>`,
        )
        .join("\n");
    })
    .join("\n");
  const mockRotor = f.mock.voyages.filter((v) => v.imo === prem.uncertainty_vessel_imo);
  const D = C.decomposition;
  const Oh = C.options.high;
  const Ol = C.options.low;
  const pHigh = profiles.find((p) => p.key === "high");
  const pLow = profiles.find((p) => p.key === "low");
  const sens = C.capex_sensitivity;
  out.push(
    slide({
      page: 9,
      total,
      title: `발행 손익은 ${I.breakeven_ships}척부터 맞고, 투자자 수익은 연료 소모가 큰 선박에서 나오므로 편입 기준이 상품의 일부다`,
      body: `<div class="stack">
<div class="grid">
<div class="c5 stack">
<table class="dense tight">
<caption>풀 규모별 발행 손익 [계산], 억 원${sup(1)}</caption>
<colgroup><col style="width:28%"><col style="width:18%"><col style="width:20%"><col style="width:16%"><col style="width:18%"></colgroup>
<thead><tr><th>풀 구성</th><th class="r">발행 규모</th><th class="r">수수료 ${pct(prem.fee_rate, 0)}</th><th class="r">고정비</th><th class="r">차액</th></tr></thead>
<tbody>
${I.rows.map((r) => `<tr${r.ships === I.breakeven_ships ? ' class="hl"' : ""}><th>${r.ships}척</th><td class="r num">${eok(r.issue_krw)}</td><td class="r num">${eok(r.fee_krw, 2)}</td><td class="r num">${eok(r.fixed_krw)}</td><td class="r num">${signedEok(r.net_krw)}</td></tr>`).join("\n")}
</tbody></table>
<ul class="plain t-small">
  <li>손익분기 ${I.breakeven_ships}척 [계산: ${eok(I.single.fee_krw, 2)}N = ${eok(I.single.fixed_krw)} + 0.1(N − 1), N = ${dec(I.breakeven_exact)}]</li>
  <li>"수백억 원 규모 발행이어야 사업성" 발언에는 ${I.largest.ships}척(${int(I.largest.issue_krw / 1e8)}억 원) 행이 대응</li>
  <li>미포함: 신탁 보수·평가·공시·계좌관리 비용(고정비), 용선자 신용 위험(수익 계산)</li>
</ul>
</div>
<div class="c11 stack-s">
<table class="dense tight">
<caption>투자자 현금흐름: 시나리오 풀 ${prem.pool_ships}척, 비율 분배 [계산, 전제 가정${sup(3)}], 억 원. 예상이며 확정 수익이 아님</caption>
<colgroup><col style="width:27%"><col style="width:8%"><col style="width:10%"><col style="width:13%"><col style="width:12%"><col style="width:9%"><col style="width:9%"><col style="width:12%"></colgroup>
<thead><tr><th>선박 전제와 설비비</th><th class="r">실제 절감률</th><th class="r">인정 절감률${sup(4)}</th><th class="r">척당 연 용선자 지급분</th><th class="r">풀 연 투자자 분배</th><th class="r">단순 회수</th><th class="r">${prem.maturity_years}년 IRR</th><th>편입 기준 [가정] IRR ${pct(prem.required_irr, 0)} 이상</th></tr></thead>
<tbody>
${cfRows}
</tbody></table>
<p class="t-small"><span class="strong">설비비 민감도</span> 편입 대상 선박에서 설비비가 통상 설치비의 하한 ${usdMan(sens[0].capex_usd)}만 달러(풀 ${eok(sens[0].issue_krw)}억 원)면 IRR은 ${sens.map((r) => `${pct(r.actual_rate, 0)}에서 ${irrText(r.linked.irr)}`).join(", ")}</p>
</div>
</div>
<div>
<div class="block-title">회수를 깎는 단계 [계산]: 실제 절감액 100 가운데 투자자 몫 ${dec(D.steps.investor)}. 인정되지 않은 ${dec(D.not_recognised)}(제외일, 자연 개선분, 보수 계수)과 지급 비율 밖의 ${dec(D.outside_share)}, 합 ${dec(D.charterer_keeps)}은 용선자에게 남는다</div>
<div class="flow compact">
  <div class="step"><div class="label">실제 절감액</div><div class="value num">100</div><div class="sub">실제 절감률 ${pct(D.actual_rate, 0)} 기준</div></div>
  <div class="step"><div class="label">인정 절감률</div><div class="value num">${dec(D.steps.recognised)}</div><div class="sub">× ${dec(D.recognition_factor, 3)} 자연 개선분·보수 계수</div></div>
  <div class="step"><div class="label">유효일 비율</div><div class="value num">${dec(D.steps.valid_days)}</div><div class="sub">× ${dec(D.valid_day_ratio, 3)} 제외일은 인정 안 함</div></div>
  <div class="step"><div class="label">용선자 지급 비율</div><div class="value num">${dec(D.steps.payable)}</div><div class="sub">× ${dec(D.charterer_share, 2)}</div></div>
  <div class="step"><div class="label">수수료 차감</div><div class="value num">${dec(D.steps.after_fee)}</div><div class="sub">× ${dec(D.after_fee, 2)}</div></div>
  <div class="step result"><div class="label">투자자 몫</div><div class="value num">${dec(D.steps.investor)}</div><div class="sub">× ${dec(D.investor_share, 2)}, 선주 ${dec(D.owner)}</div></div>
</div>
</div>
<table class="dense tight">
<caption>조건 조정의 여지: 프로그램이 구현한 것은 비율 분배이고 (가)~(다)는 설계 제안 [가정]${sup(5)}. ${prem.maturity_years}년 IRR, 실제 절감률 ${pct(C.options.base_rate, 0)}</caption>
<colgroup><col style="width:18%"><col style="width:42%"><col style="width:10%"><col style="width:11%"><col style="width:19%"></colgroup>
<thead><tr><th>분배·검증 방식</th><th>바뀌는 조건</th><th class="r">편입 대상</th><th class="r">기준 밖 예시</th><th>남는 문제</th></tr></thead>
<tbody>
<tr><th>비율 분배(구현)</th><td>${WF}</td><td class="r num">${irrCell(Oh.ratio)}</td><td class="r num">${irrCell(Ol.ratio)}</td><td>연료 소모가 작은 선박은 미달</td></tr>
<tr class="hl"><th>(다) 최저 리스료 결합형</th><td>최저 지급액이 원금과 연 ${pct(C.options.floor_rate, 0)}를 받치고 ALPHA는 초과분만 산정. 주최 측 실증의 금융리스 채권에 붙는 형태</td><td class="r num">${irrCell(Oh.hybrid)}</td><td class="r num">${irrCell(Ol.hybrid)}</td><td>최저 지급액은 리스 이용자 신용에 의존</td></tr>
<tr><th>(가) 순차 분배</th><td>원금 회수 전까지 투자자 몫 우선, 회수 뒤 ${invPct} : ${ownPct}</td><td class="r num">${irrCell(Oh.sequential)}</td><td class="r num">${irrCell(Ol.sequential)}</td><td>선주 몫이 회수 뒤로 밀림</td></tr>
<tr><th>(나) 센서 기반 on/off 검증</th><td>보수 계수 ${pct(prem.uncertainty, 2)} → ${pct(C.options.onoff_uncertainty, 1)}, 인정 절감률 ${pct(Oh.onoff.creditable_rate, 3)}</td><td class="r num">${irrCell(Oh.onoff)}</td><td class="r num">${irrCell(Ol.onoff)}</td><td>센서·시험 비용 미반영</td></tr>
</tbody></table>
</div>`,
      footnotes: [
        `발행 단가 발언(${L.organizer_issue_example_eok}억 원 발행 시 수수료 약 2%, 법률 자문 등 ${L.organizer_legal_cost_eok}억 원 이상, 수백억 원 규모여야 사업성): CEO스코어데일리 2026-10-22. 고정비 풀당 1억 원과 척당 1,000만 원은 가정. 척당 발행액은 설비비 ${usdMan(I.single.capex_usd)}만 달러. 법률 검토 전, 항차별 운항 데이터는 모의, 현업 검증 전.`,
        `편입 대상: Metzger(2021, WMU J. Marit. Aff. 21(1))의 사례 선박(IFO380 일 ${pHigh.fuel_t_per_day_ifo380} t, VLSFO 환산 ${dec(pHigh.fuel_t_per_day)} t), 연 약 ${pHigh.sea_days_per_year} 해상일, 로터세일 2기. 기준 밖 예시: Kamsarmax 급 가정이며 EU 관련 연료 연 ${int(prem.low_eu_fuel_t)} t는 한국선급 검증 벌크선 중앙값 ${int(S.kr_bulk.fuel_median_t)} t의 약 ${dec(prem.low_eu_fuel_vs_kr_bulk_median)}배. 지급 비율 ${pct(prem.charterer_share, 0)}는 Metzger(2021)의 pay-as-you-save 조건.`,
        `인정 절감률 = (1 − ${dec(prem.bau, 2)}) × (1 − ${dec(prem.uncertainty, 4)}) − (1 − 실제 절감률). 보수 계수는 모의 로터세일 선박의 값. 유효일 비율은 모의 7항차 ${f.mock.all_days}일 중 ${f.mock.valid_days}일. 단가는 5쪽과 같고 EU 관련 항차 비중 ${pct(prem.eu_voyage_share, 0)} × 역외 ${pct(prem.eu_coverage, 0)}. 만기 ${prem.maturity_years}년, 분배가 원리금 전부, 만기 때 준비금 잔액은 투자자 몫, 설비 잔존 가치 0.`,
        `데모 풀의 모의 선박 ${pool.ships}척은 기능 시연용이며 편입 심사를 거치지 않음(이 기준으로는 기준 밖 규모). 8%로 생성한 모의 로터세일 항차의 인정 절감률 ${mockRotor.map((v) => bpsFloor(v.creditable_rate)).join(", ")}.`,
        `(나)의 ${pct(C.options.onoff_uncertainty, 1)}는 근거 없는 가정. (다)의 최저 지급액은 발행액의 ${prem.maturity_years}년 원리금 균등 상환액(연 ${eok(Oh.hybrid.floor_annual_krw)}억 원).`,
      ],
    }),
  );

  // ---------------- 10. differentiation ----------------
  const SCR = f.scrubber;
  const lr = f.evidence.local_run;
  const flowVerify = onchain?.steps.find((x) => x.ok && x.instruction === "verify_voyage");
  const measured = onchain
    ? `<li>항차 1건의 검증과 정산 수수료 합계 ${dec(onchain.voyageCost.feeLamports / 1e9, 6)} SOL, <span class="mono">verify_voyage</span> ${int(flowVerify.computeUnits)} CU(${CLUSTER_LABEL[onchain.cluster]} 실측, ${esc(onchain.generatedAt.slice(0, 10))})${sup(3)}</li>`
    : lr
      ? `<li>항차 1건의 검증과 정산 수수료 합계 ${dec(lr.verify_settle_fee_lamports / 1e9, 6)} SOL, <span class="mono">verify_voyage</span> ${int(lr.verify_cu)} CU(noon report ${lr.noon_reports}행, ${CLUSTER_LABEL[lr.cluster] ?? lr.cluster} 실측)${sup(3)}</li>`
      : "";
  out.push(
    slide({
      page: 10,
      total,
      title: "검증 연동 상환은 선례가 있고, ALPHA의 새 점은 그 검증과 분배를 공개 원장에서 실행하는 것이다",
      body: `<table>
<colgroup><col style="width:17%"><col style="width:23%"><col style="width:22%"><col style="width:16%"><col style="width:22%"></colgroup>
<thead><tr><th></th><th>기초 현금흐름</th><th>성과 검증 주체</th><th>분배 조건</th><th>공개 검증</th></tr></thead>
<tbody>
<tr class="hl"><th>ALPHA<br><span class="t-small" style="font-weight:400">${onchain?.cluster === "devnet" ? "devnet 구현" : "설계와 프로그램 구현"}</span></th><td>항차별 검증된 절감액</td><td>데이터 제공자와 검증기관의 이중 서명. 산정은 프로그램</td><td>검증 완료가 정산의 전제</td><td>항차별 입력·계수·결과·분배가 공개 원장에 남음</td></tr>
<tr><th>부산 탄소감축 STO 실증<br><span class="t-small" style="font-weight:400">주최 측${sup(1)}</span></th><td>공개 보도상 스크러버 금융리스 채권 토큰화 검토. 병목은 발행 단가와 자산보유자 적격성</td><td>공개 자료에 없음</td><td>발행 계약</td><td>공개 자료에 없음</td></tr>
<tr><th>GCMD FEET${sup(2)}</th><td>절감 연동 리스료</td><td>독립 제3자. 고빈도 센서와 on/off 시험</td><td>펀드 내부</td><td>비공개 사모</td></tr>
</tbody></table>
<div class="grid stretch">
<div class="c5 tile accent-edge stack-s">
  <div class="block-title">한 문장 차별점</div>
  <p class="t-body-l">발행된 증권의 현금흐름이 실제 절감에서 나왔는지를 항차 단위로 증명하고, 그 증명이 있어야만 돈이 나간다.</p>
  <p class="t-small">주최 측 실증의 사후 검증·분배·공시 부품. 입력은 데이터 제공자의 서명, 출력은 증권의 분배. 두 회사의 역할을 대체하지 않고 이음</p>
</div>
<div class="c5 tile stack-s">
  <div class="block-title">왜 블록체인</div>
  <ul class="plain t-small">
    <li>선주, 용선자, 투자자의 이해가 엇갈림</li>
    <li>같은 입력에서 같은 산정 결과가 나오고 그 결과대로만 돈이 움직인다는 것을 세 당사자가 각자 확인</li>
  </ul>
</div>
<div class="c6 tile stack-s">
  <div class="block-title">왜 Solana</div>
  <ul class="plain t-small">
    <li>항차마다 여러 수령자에게 소액을 나누므로 건당 수수료가 낮아야 함</li>
    ${measured}
    <li>noon report 40행(한 항차의 최대)에서도 <span class="mono">verify_voyage</span> ${int(f.evidence.verify_cu_max_reports)} CU로 기본 한도 200,000 CU 안${sup(3)}</li>
    <li>Token-2022 확장(기본 동결, 영구 위임)으로 적격·한도·이전 통제를 토큰 수준에서 강제</li>
  </ul>
</div>
</div>
<div class="tile accent-edge" style="padding-top:var(--spacing-04);padding-bottom:var(--spacing-04)">
<div class="block-title">주최 측 실증 자산(스크러버 금융리스 채권)에 붙는 방식${sup(4)}</div>
<div class="grid">
<ul class="plain c8">
  <li>절감액 = 스크러버 가동 중 소모한 고유황유량 × (저유황유 가격 − 고유황유 가격)</li>
  <li>가격차 ${int(SCR.spread_usd)}달러/t(${int(SCR.spread_krw)}원/t). 일 ${SCR.fuel_t_per_day} t × ${SCR.sea_days_per_year}일이면 연 약 ${eok(SCR.annual_spread_saving_krw)}억 원 [계산]</li>
</ul>
<ul class="plain c8">
  <li>바뀌는 것: 검증 입력(벙커 인도서, 유종별 소모량, 스크러버 가동 기록)</li>
  <li>그대로: 서명 제출 → 검증 승인 → 약정분 입금 → 분배 → 명부·대사</li>
  <li>가격차 산정 모듈은 미구현. 지금 산정식은 기준선 방식 하나</li>
</ul>
</div>
</div>`,
      footnotes: [
        `과기정통부·KISA 지원 과제, ${L.organizer_pilot_start}부터(인사이트코리아 2026-11-18, 서울신문 2026-06-09). 스크러버 금융리스 채권과 병목: CEO스코어데일리 2026-10-22.`,
        `GCMD FEET: 2025-11-20 약정 ${int(L.feet_fund_usd_man)}만 달러, 검증된 연료·규제 절감액에 연동한 pay-as-you-save 리스(보도·발췌 확인). ESD 절감액을 온체인으로 검증·분배하는 가동 사례는 조사 범위에서 확인되지 않음.`,
        `${onchain ? "7쪽의 실행 기록, " : lr ? `docs/TX-LINKS.md(${CLUSTER_LABEL[lr.cluster] ?? lr.cluster} 실행 기록, 항차 ${lr.voyage_key}), ` : ""}docs/PROGRAM.md 3.13절(LiteSVM 측정). ALPHA 행은 법률 검토 전, 현업 검증 전.`,
        `싱가포르 VLSFO ${int(SCR.vlsfo_usd)}달러/t, HSFO ${int(SCR.hsfo_usd)}달러/t(2026-12 월중 평균, ENGINE 2026-12-04), 환율 ${dec(P.usd_krw, 2)}원(${P.usd_krw_as_of}, 보도·발췌 확인). 예시는 전 해상일 가동과 소모량 전부 고유황유를 가정하며 스크러버 운전비는 미반영. 스크러버 금융리스 채권 검토는 각주 1의 보도 기준.`,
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
    <table class="dense roomy">
      <colgroup><col style="width:6%"><col style="width:30%"><col style="width:64%"></colgroup>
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
      <div class="block-title">증권사가 얻는 것 [계산]${sup(2)}</div>
      <ul class="plain">
        <li>발행 1건 손익: 1척 ${signedEok(I.single.net_krw)}억 원, ${I.pool.ships}척 풀 ${signedEok(I.pool.net_krw)}억 원, ${I.largest.ships}척 풀 ${signedEok(I.largest.net_krw)}억 원</li>
        <li>손익분기 ${I.breakeven_ships}척. 선박별 실사가 같은 등록 절차로 끝나고 사후 공시가 항차마다 남음</li>
      </ul>
    </div>
    <div class="tile stack-s" style="grid-column:auto">
      <div class="block-title">주최 측에 요청하는 것</div>
      <ul class="plain">
        <li>실증 대상 설비 1종의 noon report 3개월분</li>
        <li>성능 평가 서식(Schedule II) 초안 검토 1회</li>
      </ul>
    </div>
  </div>
</div>
<div class="c9 stack">
  <table>
    <caption>단계별 매출 시나리오 [계산]. ${st.domestic.ships}척·${st.overseas.ships}척 행은 침투율 ${pct(st.domestic.penetration, 0)} 가정이며 근거 없음</caption>
    <colgroup><col style="width:24%"><col style="width:10%"><col style="width:17%"><col style="width:14%"><col style="width:35%"></colgroup>
    <thead><tr><th>단계</th><th class="r">선박 수</th><th class="r">연 정산액</th><th class="r">하한${sup(3)}</th><th>매출</th></tr></thead>
    <tbody>
      <tr class="hl"><th>12개월: 실증 납품</th><td class="r num">${st.pilot.ships}척</td><td class="r">모의 원화 시범 정산<br><span class="num">${eok(st.pilot.settled_krw)}억 원 상당</span></td><td class="r num">${eok(st.pilot.settled_low_krw)}억 원</td><td>정산 수수료 0. 대가는 실증 개발 용역 또는 등록비 ${man(B.registration_fee_krw)}만 원</td></tr>
      <tr class="muted"><th>제도 시행 뒤: 국내</th><td class="r num">${st.domestic.ships}척</td><td class="r num">${int(st.domestic.settled_krw / 1e8)}억 원</td><td class="r num">${int(st.domestic.settled_low_krw / 1e8)}억 원</td><td>정산 수수료 연 ${eok(st.domestic.fee_krw)}억 원(하한 ${eok(st.domestic.fee_low_krw)}억 원). 한국선급 검증 ${int(st.domestic.population)}척의 ${pct(st.domestic.penetration, 0)}</td></tr>
      <tr class="muted"><th>제도 시행 뒤: 해외</th><td class="r num">${st.overseas.ships}척</td><td class="r num">${int(st.overseas.settled_krw / 1e8)}억 원</td><td class="r num">${int(st.overseas.settled_low_krw / 1e8)}억 원</td><td>정산 수수료 연 ${eok(st.overseas.fee_krw)}억 원(하한 ${eok(st.overseas.fee_low_krw)}억 원). EU MRV 연료 보고 벌크선 ${int(st.overseas.population)}척의 ${pct(st.overseas.penetration, 0)}</td></tr>
    </tbody>
  </table>
  <p class="t-small"><span class="strong">수익모델 [가정]</span> 풀 등록비 ${man(B.registration_fee_krw)}만 원(1척 발행 대비 ${I.pool.ships}척 풀의 손익 차액 ${eok(I.pool_gain_krw, 2)}억 원의 ${pct(B.registration_fee_share_of_gain, 0)})과 정산 수수료 ${feePct}. <span class="strong">단위 경제 [계산]</span> 척당 연 용선자 지급분 ${eok(B.per_ship_payable_krw, 2)}억 원 × ${feePct} = 척당 연 약 ${man(B.per_ship_fee_krw)}만 원. 검증기관 보수는 수수료와 별도 [가정]</p>
  <div>
    <div class="block-title">12개월 경로</div>
    <div class="flow">
      <div class="step" style="flex:3"><div class="label">0~3개월</div><div class="sub">부산 탄소감축 STO 실증에 검증·분배 모듈 제안. 검증기관과 Schedule II 서식 검토</div></div>
      <div class="step" style="flex:6"><div class="label">3~9개월</div><div class="sub">선사 1곳·설비 1종 시범 정산(모의 원화). 설비 투자비와 절감률, 유효일 비율, 계측 잡음 실측</div></div>
      <div class="step" style="flex:3"><div class="label">9~12개월</div><div class="sub">장외거래소 상품의 사후 공시와 연결</div></div>
    </div>
  </div>
  <p class="t-small">수수료 매출의 전제: 토큰증권 개정법 시행(${L.sto_law_effective})과 비금전신탁 수익증권 발행 근거 입법. 부산 연계: 한국선급(부산 본사)이 검증기관 자리, 한국선급 검증 ${int(S.ships)}척이 1차 대상 선대${sup(4)}</p>
</div>
</div>`,
      footnotes: [
        "마리나체인 주관, DB증권 참여(인사이트코리아 2026-11-18, 서울신문 2026-06-09). 기관과 협의된 바 없는 제안.",
        "9쪽의 발행 손익 표와 같은 값. 수수료 2%와 고정비의 전제, 미포함 비용은 9쪽 각주 1.",
        `척당 값은 9쪽의 편입 대상 선박(${B.base_profile_label}, 실제 절감률 ${pct(B.base_saving_rate, 0)}, 유효일 비율 ${pct(prem.valid_day_ratio, 1)}) 기준. 풀에는 편입 기준을 통과한 선박만 들어감. 하한 열은 기준 밖 규모(${B.low_profile_label})의 척당 ${eok(B.per_ship_payable_low_krw, 2)}억 원으로 계산한 값.`,
        `한국해양진흥공사의 친환경 설비 개량 이차보전·특별보증(자부담 ${L.kobc_self_pay_pct}%, 보증 ${L.kobc_guarantee_years}년, 발췌 확인)은 선주가 빌려 설치하는 구조. 정기용선 선박의 상환 재원을 용선자 지급분으로 잇는 위치 [가정]. 현업 검증 전, 법률 검토 전.`,
      ],
    }),
  );

  // ---------------- 12. team, evidence, limits ----------------
  const aLink = (u) => `<a href="${esc(u)}">${esc(u.replace(/^https?:\/\//, ""))}</a>`;
  const links = [team.live_url && `라이브 ${aLink(team.live_url)}`, team.repo_url && `저장소 ${aLink(team.repo_url)}`, team.contact && `연락처 ${esc(team.contact)}`].filter(Boolean);
  const sourceCount = f.evidence.sources_domain_esd + f.evidence.sources_mrv_public;
  const work = (team.work ?? []).map(esc);
  const runLine = onchain ? `${CLUSTER_LABEL[onchain.cluster]}에 배포하고 트랜잭션 ${onchain.steps.length}건의 실행 기록 공개` : lr ? `${CLUSTER_LABEL[lr.cluster] ?? lr.cluster}에서 트랜잭션 ${lr.tx_total}건 실행 기록 공개` : null;
  const done = [
    ...work,
    work.length ? null : `EMSA THETIS-MRV 공개본 ${int(S.all_ships)}척에서 한국선급 검증 ${int(S.ships)}척을 직접 집계`,
    work.some((w) => w.includes("트랜잭션")) ? null : runLine,
    `모의 항차 ${f.mock.voyages.length}건의 산정 기대값과 참조 구현 공개`,
    `조사 출처 ${sourceCount}건과 확인 못한 항목 공개${sup(1)}`,
  ].filter(Boolean);
  const roleTiles = members
    .filter((m) => m.role)
    .map((m) => `<div class="tile stack-s" style="grid-column:auto"><div class="t-body strong">${esc(m.role)}${m.name ? ` · ${esc(m.name)}` : ""}</div><p class="t-small">${(m.background ?? []).map(esc).join(". ")}</p></div>`);
  out.push(
    slide({
      page: 12,
      total,
      title: "공개 표준과 1차 공개 자료만으로 설계했고, 확인하지 못한 것과 한계를 그대로 밝힌다",
      body: `<p class="t-body-l">${teamLabel}${links.length ? ` <span class="t-body">· ${links.join(" · ")}</span>` : ""}</p>
${roleTiles.length ? `<div class="grid stretch" style="grid-template-columns:repeat(${roleTiles.length},minmax(0,1fr))">${roleTiles.join("")}</div>` : ""}
<div class="grid stretch">
<div class="c4 tile stack-s">
  <div class="block-title">한 일</div>
  <ul class="plain">${done.map((d) => `<li>${d}</li>`).join("")}</ul>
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
    <li>현업 검증 전. 팀원 가운데 해운·증권 실무자는 없음</li>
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
<p class="t-body">설계 근거: BIMCO ESD Retrofit Addendum 2026 공지와 소개문, Gold Standard 방법론 v2.0 전문, EU MRV 규정 2015/757과 EU ETS 지침 2023/959 전문. 다음 단계: 법률 검토, 실증 대상 설비 1종의 실제 noon report로 기준선 적합과 잡음 실측, Schedule II 서식의 현업 검토.</p>`,
      footnotes: [
        `출처 목록: research/domain-esd.md의 출처 목록 ${f.evidence.sources_domain_esd}건, research/mrv-public.md의 출처 ${f.evidence.sources_mrv_public}건. 확인 못한 항목의 전체 목록은 research/domain-esd.md의 "확인하지 못한 것과 재확인 대상" 절. 원본: EMSA THETIS-MRV ${S.source.reporting_period}년 보고분 공개본 v${S.source.version}(${S.source.retrieved} 받음).`,
      ],
    }),
  );

  return out;
}
