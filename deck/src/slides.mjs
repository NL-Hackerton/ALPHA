// The twelve pages. Every number is read from data/figures.json (f) or onchain.json (product.onchain).
import { baselineChart, shipTypeBars, structureDiagram } from "./charts.mjs";
import { bpsFloor, dec, eok, esc, int, joEok, man, pct, shortSig, signedEok, tonnes, usdMan } from "./format.mjs";
import { CLUSTER_LABEL, FLOW, REQUIRED_REJECTIONS } from "./inputs.mjs";

const EVENT = "부산 블록체인 해커톤 2026 · TRACK 01 Busan RWA";
const sup = (n) => `<sup>${n}</sup>`;
const notes = (items) => `<div class="notes"><ol>${items.map((t, i) => `<li><span class="n">${i + 1}</span>${t}</li>`).join("")}</ol></div>`;
const foot = (page, total) => `<div class="foot"><span>Tidemark · ${EVENT}</span><span class="pn">${page} / ${total}</span></div>`;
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
  const SCR = f.scrubber;
  const SP = SCR.premises;
  const RN = f.real_noon;
  const CAND = f.candidates;
  const spreadRow = (k) => SCR.rows.find((r) => r.key === k);
  const eqvPct = pct(SCR.equivalence, 1);
  const meterPct = pct(SCR.metering, 0);
  const psSharePct = pct(SCR.charterer_share, 0);
  const out = [];

  // ---------------- 1. cover ----------------
  out.push({
    page: 1,
    title: "배를 고치는 돈은 선주가 내고, 아낀 연료비는 용선자가 가져간다",
    html: `<section class="slide g100 cover" data-page="1">
<div class="brand"><span class="name">Tidemark</span><span>${EVENT}${teamLabel ? ` · ${teamLabel}` : ""}</span></div>
<div class="body hero">
  <div class="t-display">배를 고치는 돈은 선주가 내고,<br>아낀 연료비는 용선자가 가져간다${sup(1)}</div>
  <div class="stack">
  <p class="t-lead">Tidemark는 선박 설비가 만든 절감액을 운항 기록으로 항차마다 검증하고, 검증된 금액만 투자자와 선주에게 분배하는 Solana 검증·분배 계층이다.</p>
  <p class="t-body-l">산정 방식 2종: 스크러버의 유종 가격차 이익(가격차 방식), 절감 설비의 연료·배출권 절감액(기준선 방식)${sup(2)}</p>
  </div>
</div>
<div class="facts">
  <div><div class="k">자산</div><div class="v">선박 설비가 만든 절감액의 지급청구권</div><div class="d">스크러버는 용선계약의 이익 분배 조항, 절감 설비는 BIMCO Energy Saving Device Retrofit Addendum 2026에 근거</div></div>
  <div><div class="k">지급 의무자</div><div class="v">정기용선자</div><div class="d">연료를 사고 배출권을 부담하는 쪽이 검증된 절감액의 약정 비율을 지급</div></div>
  <div><div class="k">증권 유형</div><div class="v">비금전신탁 수익증권</div><div class="d">발행·인수·계좌관리는 증권사. 법률 검토 전</div></div>
  <div><div class="k">Solana의 역할</div><div class="v">증권은 허가형 원장에, 검증과 분배 증빙은 Solana에</div><div class="d">법적 계좌부가 아닌 검증·분배·공시 계층</div></div>
</div>
${notes([
  "정기용선에서 연료와 배출권은 용선자 부담: BIMCO ETS Allowances Clause for Time Charter Parties 2022 (c)(i)(발췌 확인), EU ETS 지침 2003/87/EC 3gc조(개정 2023/959). 스크러버 선박이 값싼 고유황유를 써서 얻는 이익도 용선자에게 귀속: Kennedy & Theophani 2019-09-10(발췌 확인).",
  `스크러버는 황산화물 규제 대응 설비이며 CO2를 줄이지 않음(구동 전력으로 ${L.scrubber_co2_increase_pct[0]}~${L.scrubber_co2_increase_pct[1]}% 증가, CE Delft, 발췌 확인). 스크러버 이익 분배의 표준 조항은 없고 당사자 합의 사항(BIMCO·INTERTANKO 2019-05-23). 절감 설비의 1차 대상 선대는 한국선급(부산 본사)이 EU MRV를 검증하는 ${int(S.ships)}척(EMSA THETIS-MRV ${S.source.reporting_period}년 보고분 v${S.source.version}).`,
])}
${foot(1, total)}
</section>`,
  });

  // ---------------- 2. structure ----------------
  out.push(
    slide({
      page: 2,
      total,
      title: "증권은 허가형 원장에서 발행되고, Tidemark는 검증된 절감액만 에스크로에서 분배한다",
      body: `${structureDiagram(f)}
<p class="t-body-l">Tidemark 단위는 증권이 아니라 법적 계좌부 수량을 비추는 분배 명부다. 청약과 이전 명령은 계좌관리기관 키의 공동 서명이 있어야 실행된다.</p>`,
      footnotes: [
        "기관 이름은 역할 설명용이며 협의된 바 없음. 비금전신탁 수익증권 경로와 성과 조건부 장래채권 신탁의 효력은 법률 검토 전.",
        `용선자의 약정 비율은 데모의 절감 설비 풀 ${sharePct}, 스크러버 풀 ${psSharePct} [가정]. 분배 순서(${WF}), 준비금 목표액, 1인 한도는 라이브 데모 풀 "${esc(pool.name)}"(모의 선박 ${pool.ships}척, 발행 ${eok(pool.issue_krw)}억 원)의 설정값. 1인 한도는 ${man(pool.investor_cap_arg_krw)}만 원과 발행금액의 ${pool.investor_cap_pct_of_issue}% 중 적은 금액.`,
        `장외거래소: KDX·NXT 컨소시엄이 ${L.otc_prelim_license} 수익증권 장외거래중개업 예비인가(금융위원회), 본인가는 확인 못함.`,
        "원화 스테이블코인 미입법. 현행 운영은 산정과 분배 명세를 온체인에 확정하고 원화는 계좌관리기관(증권사) 계좌에서 지급한 뒤 대사. 데모의 파란 선은 시험용 원화 토큰의 이동.",
      ],
    }),
  );

  // ---------------- 3. scale ----------------
  const candType = (k) => CAND.by_ship_type.find((t) => t.type === k);
  const bulkC = candType("Bulk carrier");
  out.push(
    slide({
      page: 3,
      total,
      title: `한국선급 검증 ${int(S.ships)}척의 EU 항차 연료비는 약 ${joEok(S.fuel_cost_krw)} 원이며, 절감 설비 후보는 ${CAND.ships_250}~${CAND.ships_300}척, 세계 스크러버 장착선은 ${int(L.scrubber_fleet_world)}척이다`,
      body: `<div class="grid">
<div class="c5 stack-l">
  <div class="kpi"><div class="label">한국선급(부산 본사) EU MRV 검증 선박, 2025년 보고분${sup(1)}</div><div class="value">${int(S.ships)}<small>척</small></div><div class="formula">공개본 ${int(S.all_ships)}척에서 직접 집계. 연료 ${int(S.fuel_t)} t, EU ETS 대상 CO2 ${int(S.ets_co2_t)} t</div></div>
  <div class="kpi"><div class="label">EU 관련 항차 연료비${sup(2)}</div><div class="value">약 ${joEok(S.fuel_cost_krw)}<small>원</small></div><div class="formula">${int(S.fuel_t)} t × ${int(P.vlsfo_usd)}달러 × ${dec(P.usd_krw, 2)}원</div></div>
  <div class="kpi"><div class="label">배출권 비용, 100% 제출 기준${sup(2)}</div><div class="value">약 ${joEok(S.ets_cost_krw_100, 1)}<small>원</small></div><div class="formula">${int(S.ets_co2_t)} t × ${dec(P.eua_eur, 2)}유로 × ${dec(P.eur_krw, 2)}원. 2025년분 제출 비율 ${L.ets_phase_in_2025_pct}%로는 ${int(S.ets_cost_krw_70 / 1e8)}억 원</div></div>
</div>
<div class="c6 stack-s">
  <div class="block-title">선종별 척수와 절감 설비 편입 후보: 해상 일평균 소모량이 편입 기준의 역산값 이상인 선박${sup(3)}</div>${shipTypeBars(f, 652)}
</div>
<div class="c5 stack">
  <div class="stack-s">
    <div class="block-title">절감 설비(기준선 방식)의 후보${sup(3)}</div>
    <ul class="plain">
      <li>편입 기준(9쪽)을 넘는 최소 연료 소모량은 연 ${int(CAND.min_annual_fuel_t)} t [계산]</li>
      <li>해상 일평균 소모량이 이를 넘는 선박: 연 250 해상일 가정 ${CAND.ships_250}척, 300일 가정 ${CAND.ships_300}척(${int(CAND.included)}척 중)</li>
      <li>컨테이너선, 자동차운반선, LNG 운반선, 유조선에 몰림. 벌크선은 ${bulkC.ships}척 중 ${bulkC.c250}~${bulkC.c300}척</li>
    </ul>
  </div>
  <div class="stack-s">
    <div class="block-title">스크러버(가격차 방식)의 모수${sup(4)}</div>
    <ul class="plain">
      <li>세계 스크러버 장착 선박 ${int(L.scrubber_fleet_world)}척, 선대 총톤수의 ${dec(L.scrubber_fleet_gt_share_pct)}%(${L.scrubber_fleet_as_of})</li>
      <li>한국 선사 보도값(발췌 확인): HMM 설치율 ${L.kr_hmm_scrubber_pct}%(2022-10), 팬오션 ${L.kr_panocean_scrubber[1]}척 중 ${L.kr_panocean_scrubber[0]}척(2021-05), 대한해운 ${L.kr_korealine_scrubber[1]}척 중 ${L.kr_korealine_scrubber[0]}척(2022-10). 2025년 이후 척수와 정기용선 비중은 확인 못함</li>
    </ul>
  </div>
  <div class="stack-s">
    <div class="block-title">비어 있는 것</div>
    <ul class="plain">
      <li>이익 배분은 당사자 합의 사항(스크러버는 표준 조항 없음, 절감 설비는 BIMCO 부속서 Schedule II). 그 합의를 실행하고 결과대로 돈을 나누는 공용 도구</li>
    </ul>
  </div>
</div>
</div>`,
      footnotes: [
        `EMSA THETIS-MRV ${S.source.reporting_period}년 보고분 공개본 v${S.source.version}(${S.source.retrieved} 받음), Verifier Name이 Korean Register인 행. EU 관련 항차와 EU 항만 정박분의 합. 공개본의 회사는 책임 회사(주로 ISM 관리회사)이며 용선 형태는 실려 있지 않음.`,
        `[계산] 전량 VLSFO 단가 환산의 규모 추정, 2025년 물량에 2026-12 가격. 싱가포르 VLSFO 2026-12 월중 평균(ENGINE 2026-12-04), 환율 ${P.usd_krw_as_of}. EUA ${P.eua_as_of} 정산가(Purely Energy), 환율 ${P.eur_krw_as_of}(보도·발췌 확인).`,
        `[계산] 해상 일평균 소모량 = 연료 × (총 CO2 − 항만 내 CO2) ÷ 총 CO2 ÷ 해상일. 0 보고와 해상 24시간 미만 ${CAND.excluded}척 제외. 문턱은 일 ${dec(CAND.t_per_day_250, 2)} t(250일), ${dec(CAND.t_per_day_300, 2)} t(300일)이며 보수 계수 ${pct(prem.uncertainty, 2)} 기준. EU 관련 항차만 보고되어 연간 전체 소모량과 해상일은 알 수 없으므로 편입 기준 통과 수가 아니라 후보 수. 설치 가능 여부와 연료 종류(LNG 등)는 반영 못함(research/mrv-public.md 6절).`,
        `Clarksons Research Green Technology Tracker(Hellenic Shipping News 2026-01-06 전재, 보도·발췌 확인). 보고된 설비 기준. 한국 선사: 뉴데일리 2022-10-26, 해양한국 2021-05-03. BIMCO·INTERTANKO 공동 지침 2019-05-23(표준 스크러버 조항을 만들지 않음), BIMCO ESD 부속서 ${L.bimco_addendum_date} 공지(조항 본문은 회원 전용이라 확인 못함).`,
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
<thead><tr><th>구분</th><th>제도 내용${sup(1)}</th><th>Tidemark의 처리${sup(2)}</th></tr></thead>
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
        "Tidemark의 처리 열은 법률 검토 전 설계. 법적 적합성은 단정하지 않으며, 남은 제약은 수익증권 발행 근거, 신탁업자 수탁, 장외거래소 본인가.",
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
  const PS_SCENARIO = { full_operation: ["ok", "전 구간 가동"], partial_operation: ["info", "일부 구간 미가동"], scrubber_fault: ["err", "스크러버 고장"] };
  const LOAD_KO = { laden: "만선", ballast: "공선" };
  const psRowHtml = (v) => `<tr><th><span class="tag ${PS_SCENARIO[v.scenario][0]}"></span>${v.voyage_no}항차 ${LOAD_KO[v.loading_condition]}, ${PS_SCENARIO[v.scenario][1]}</th>
<td class="r num">${v.valid_days} / ${v.valid_days + v.excluded_days}</td><td class="r num">${tonnes(v.eligible_fuel_kg)} t</td>
<td class="r num">${eok(v.substitute_cost_krw, 2)}억</td><td class="r num">${eok(v.actual_cost_krw, 2)}억</td>
<td class="r num">${won(v.saving_krw)}</td><td class="r num strong">${won(v.payable_krw)}</td></tr>`;
  const blRowHtml = (v, mark, name) => `<tr><th><span class="tag ${mark}"></span>${name}</th><td class="r num">${v.valid_days} / ${v.valid_days + v.excluded_days}</td>
<td class="r num">${tonnes(v.adjusted_baseline_kg)} t</td><td class="r num">${tonnes(v.actual_fuel_kg)} t</td>
<td class="r num">${tonnes(v.creditable_saving_kg)} t</td><td class="r num strong">${won(v.payable_krw)}</td></tr>`;
  out.push(
    slide({
      page: 5,
      total,
      title: "스크러버는 계량 기록으로, 절감 설비는 개조 전 기준선으로 산정하며, 공개 실선 자료에서 기준선은 추가 전제가 필요했다",
      body: `<div class="grid">
<div class="c8 stack-s">
  <div class="block-title">가격차 방식: ${esc(SCR.vessel_ko)} ${esc(SCR.size_class)} 벌크선, 스크러버. 기준선 없이 계량 기록으로 산정${sup(1)}</div>
  <div class="tile stack-s t-small" style="padding:var(--spacing-04) var(--spacing-05)">
    <p>대상 소모량 Q = 스크러버 가동 구간의 고유황유 소모량(항해 ${int(SCR.min_hours)}시간 미만 구간과 미가동 구간 제외)</p>
    <p>대체 연료비 = Q × 저유황유 가격 × (1 − ${dec(SCR.equivalence, 3)}) &nbsp;·&nbsp; 실제 연료비 = Q × 고유황유 가격</p>
    <p>절감액 = max(0, 대체 연료비 − 실제 연료비) × (1 − ${dec(SCR.metering, 2)}) &nbsp;·&nbsp; 지급액 = 절감액 × ${psSharePct}</p>
    <p>검증 기록: 벙커 인도서, EGCS 기록부, 배출비 연속 기록, 연료 전환 기록</p>
  </div>
  <table class="dense tight">
    <caption>스크러버 항차 3건의 산정값. 고장으로 전 구간 미가동이면 지급액 0</caption>
    <colgroup><col style="width:31%"><col style="width:11%"><col style="width:11%"><col style="width:10%"><col style="width:10%"><col style="width:14%"><col style="width:13%"></colgroup>
    <thead><tr><th>항차</th><th class="r">가동 유효 / 전체 구간</th><th class="r">대상 소모량 Q</th><th class="r">대체 연료비</th><th class="r">실제 연료비</th><th class="r">절감액</th><th class="r">지급액</th></tr></thead>
    <tbody>
    ${SCR.voyages.map(psRowHtml).join("\n")}
    </tbody>
  </table>
</div>
<div class="c8 stack-s">
  <div class="block-title">기준선 방식: ${esc(bc.vessel_ko)} ${esc(bc.size_class)} 벌크선, ${esc(bc.device_ko)}. 개조 전 회귀 기준선과 실제 소모량의 차이${sup(2)}</div>
  ${baselineChart(f, 716, 276)}
  <table class="dense tight">
    <caption>인정 절감량 = max(0, 기대 소모량 × (1 − ${dec(bau, 2)}) × (1 − ${dec(unc, 4)}) − 실제 소모량). 지급액 = 절감액 × ${sharePct}</caption>
    <colgroup><col style="width:34%"><col style="width:12%"><col style="width:13%"><col style="width:13%"><col style="width:13%"><col style="width:15%"></colgroup>
    <thead><tr><th>항차</th><th class="r">유효일 / 전체</th><th class="r">보정 기준선</th><th class="r">실제 소모량</th><th class="r">인정 절감량</th><th class="r">지급액</th></tr></thead>
    <tbody>
    ${blRowHtml(v1, "ok", "1항차 만선, 정상")}
    ${blRowHtml(fault, "err", "3항차 만선, 압축기 고장")}
    </tbody>
  </table>
</div>
</div>
<div class="tile accent-edge stack-s" style="padding-top:var(--spacing-04);padding-bottom:var(--spacing-04)">
<div class="block-title">공개 실선 자료 검증: 기준선 방식의 규칙을 실선 센서 자료에 그대로 적용${sup(3)}</div>
<div class="grid t-small">
  <div class="c5"><span class="strong">한 일</span> Kamsarmax 벌크선 1척의 1분 센서 자료 ${int(RN.minute_rows)}행(약 ${int(RN.days_approx)}일)을 일 단위 ${RN.report_days}행으로 묶어 유효 ${RN.valid_days}일에 같은 필터와 회귀를 적용</div>
  <div class="c6"><span class="strong">나온 것</span> 속력-연료 회귀의 R²는 만선 ${dec(RN.r2_laden, 3)}, 공선 ${dec(RN.r2_ballast, 3)}(등록 요건 ${dec(RN.min_r2, 1)} 초과). 설비가 없는 배에서 ${RN.block_days}일 구간의 기대 대비 실제가 ${pct(RN.block_excess_min, 1)}~+${pct(RN.block_excess_max, 1)}. 모의의 보수 계수 ${pct(RN.mock_uncertainty, 2)}로는 설비 없이 ${pct(RN.credited_without_device, 1)}가 절감으로 인정</div>
  <div class="c5"><span class="strong">그래서</span> 가격차 방식은 기준선이 없어 먼저 적용. 기준선 방식은 흘수 변수, 자료에서 계산한 보수 계수(이 자료에서는 ${pct(RN.cover_uncertainty, 1)}), on/off 시험이 전제. 한계: 한 척, ${int(RN.days_approx)}일, 센서 자료, 일정 출력 운항 구간</div>
</div>
</div>`,
      footnotes: [
        `스크러버 선박과 항차는 모의. 가격 기준일 ${date8(SCR.price_date)}: 저유황유(VLSFO) ${int(SCR.vlsfo_krw)}원/t, 고유황유(HSFO) ${int(SCR.hsfo_krw)}원/t. 등가 보정 ${eqvPct} = 1 − (40.5 ÷ 41.0) × (1 − 0.03): 저위발열량 비(EU 기본값)와 스크러버 구동 추가 소모 상단 3% [가정]. 계량 오차 ${meterPct}는 유량계 계량을 전제 [가정]. 하루 중 일부만 가동한 구간은 미가동으로 표시(보수적). 구간 소모량이 일 최대 소모량 ${int(SCR.daily_max_fuel_kg)} kg [가정]을 넘거나 가격이 0이면 거절. 적용 비율 ${psSharePct} [가정]: 표준 관행은 없고 50:50은 선사 대표 한 사람의 공개 발언(Ship & Bunker 2019-08-16, 발췌 확인). 기록의 법정 보관 ${L.record_keep_years}년: MARPOL 부속서 VI 18규칙, MEPC.340(77)(발췌 확인).`,
        `선박과 항차별 운항 데이터는 모의(고정 시드 생성). Gold Standard "Methodology for Retrofit Energy Efficiency Measures in Shipping" v2.0(2021-11-13)의 구조(개조 전 회귀 기준선, 제외 필터, 자연 개선분 1%)를 차용. 보퍼트 ${bc.max_beaufort} 초과, 항해 ${int(bc.min_hours)}시간 미만, 회귀 속력 범위 밖인 날은 양쪽에서 제외. 보수 계수 ${dec(unc, 4)}는 방법론에 없는 추가 장치. 단가: 연료 ${int(f.mock.fuel_price_krw_per_tonne[v1.fuel_grade])}원/t, EUA ${int(f.mock.eua_price_krw_per_tonne)}원/t.`,
        `Zenodo DOI ${esc(RN.doi)}(${esc(RN.license)}), 81,600 DWT, 2020년 건조. 설비 유무와 날짜는 자료에 없음. 같은 유효일에서 일 소모량과 축 출력의 R²는 ${dec(RN.fuel_vs_power_r2, 3)}로 센서 문제는 아님. 표본이 5일 구간 ${RN.blocks}개뿐이라 실선 일반의 잡음 크기로 쓸 수 없음. 방법과 재현: research/real-noon-validation.md, scripts/realdata-kamsarmax.py.`,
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
        title: `화면 ${product.screens.length}개에서 항차 한 건을 제출부터 청구까지 처리한다`,
        body: `<div class="screens"${product.screens.length > 6 ? ` style="grid-template-columns:repeat(4,minmax(0,1fr));column-gap:var(--spacing-05)"` : ""}>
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
    const ps = o.priceSpread;
    const cuLink = (t) => (isLocal || !t.explorerUrl ? int(t.computeUnits) : `<a href="${esc(t.explorerUrl)}">${int(t.computeUnits)}</a>`);
    const verifyCus = o.steps.filter((x) => x.ok && x.instruction === "verify_voyage").map((x) => x.computeUnits);
    const txAll = o.steps.length + ps.steps.length;
    const psRejected = ps.steps.filter((x) => !x.ok);
    const baseKeys = new Set(rejected.map((x) => `${x.instruction}/${x.errorName}`));
    const psNewRejected = psRejected.filter((x) => !baseKeys.has(`${x.instruction}/${x.errorName}`));
    const rejAll = rejected.length + psRejected.length;
    out.push(
      slide({
        page: 7,
        total,
        title: `두 방식의 항차 검증·정산과 거절 ${rejAll}건이 ${clusterKo} 트랜잭션으로 남는다`,
        body: `<div class="grid">
<div class="c10 stack">
  <table class="dense tight">
    <caption>기준선 방식 첫 항차의 단계별 트랜잭션: e2e 실행 기록(${clusterKo}, ${esc(o.generatedAt.slice(0, 10))}). 6쪽 화면과는 다른 세션${sup(1)}</caption>
    <colgroup><col style="width:24%"><col style="width:22%"><col style="width:26%"><col style="width:14%"><col style="width:14%"></colgroup>
    <thead><tr><th>단계</th><th>명령</th><th>서명${isLocal ? "" : "(탐색기 링크)"}</th><th class="r">수수료 (SOL)</th><th class="r">연산량 (CU)</th></tr></thead>
    <tbody>
    ${flow.map((s) => `<tr><td>${esc(s.step)}</td><td class="mono">${esc(s.instruction)}</td><td>${sig(s)}</td><td class="r num">${sol(s.feeLamports)}</td><td class="r num">${int(s.computeUnits)}</td></tr>`).join("\n")}
    <tr class="hl"><th colspan="3">검증과 정산의 합</th><td class="r num">${sol(o.voyageCost.feeLamports)}</td><td class="r num">${int(o.voyageCost.computeUnits)}</td></tr>
    </tbody>
  </table>
  <table class="dense tight">
    <caption>기준선 풀의 거절 ${rejected.length}건: 실패한 트랜잭션도 서명이 원장에 남는다</caption>
    <colgroup><col style="width:27%"><col style="width:14%"><col style="width:19%"><col style="width:25%"><col style="width:15%"></colgroup>
    <thead><tr><th>경우</th><th>명령</th><th>오류</th><th>사유</th><th>서명</th></tr></thead>
    <tbody>
    ${rejRows.map((s) => `<tr><td><span class="tag err"></span>${esc(s.step)}</td><td class="mono">${esc(s.instruction)}</td><td class="mono">${esc(s.errorName)}</td><td>${esc((s.reason ?? "").replace(/\(.*\)$/, "").trim())}</td><td>${sig(s)}</td></tr>`).join("\n")}
    </tbody>
  </table>
</div>
<div class="c6 stack">
  <div class="tile stack-s">
    <div class="block-title">프로그램 ID</div>
    <p class="mono">${programLink}</p>
    <div class="block-title">실행 기록</div>
    <p>${clusterKo}, 트랜잭션 ${txAll}건: 기준선 풀 ${o.steps.length}건(성공 ${okCount}건, 거절 ${rejected.length}건), 스크러버 풀 ${ps.steps.length}건(성공 ${ps.steps.length - psRejected.length}건, 거절 ${psRejected.length}건)${sameRun && run.full_session_cost_sol ? `. 세션 생성 ${run.session_create_tx}건 ${dec(run.session_create_seconds, 1)}초, 세션 완주 ${dec(run.full_session_cost_sol, 6)} SOL` : ""}. 프로그램 테스트 ${f.evidence.program_tests}건</p>
  </div>
  ${team.live_url ? `<div class="tile accent-edge live"><div class="qr">${liveQr}</div><div><div class="block-title">라이브(지갑 설치 없이 실행). 두 방식의 풀 모두 방문자가 제출·검증·정산을 직접 실행</div><p class="t-lead"><a href="${esc(team.live_url)}">${esc(team.live_url.replace(/^https?:\/\//, ""))}</a></p></div></div>` : ""}
  <table class="dense tight">
    <caption>스크러버 항차 ${ps.voyages.length}건(가격차 방식): 온체인 산정값과 연산량 (CU, 탐색기 링크)</caption>
    <colgroup><col style="width:22%"><col style="width:19%"><col style="width:25%"><col style="width:17%"><col style="width:17%"></colgroup>
    <thead><tr><th>항차</th><th class="r">대상 소모량</th><th class="r">지급액</th><th class="r">검증·산정</th><th class="r">정산·분배</th></tr></thead>
    <tbody>
    ${ps.voyages.map((v) => `<tr><td class="mono">${v.payableKrw === 0 ? '<span class="tag err"></span>' : ""}${esc(v.key)}</td><td class="r num">${tonnes(v.eligibleFuelKg)} t</td><td class="r num">${int(v.payableKrw)}원</td><td class="r num">${cuLink(v.verify)}</td><td class="r num">${cuLink(v.settle)}</td></tr>`).join("\n")}
    </tbody>
  </table>
  ${
    psNewRejected.length
      ? `<table class="dense tight">
    <caption>가격차 방식의 입력 검사: 스크러버 풀의 거절 ${psRejected.length}건 가운데 이 방식에만 있는 ${psNewRejected.length}건</caption>
    <colgroup><col style="width:38%"><col style="width:34%"><col style="width:28%"></colgroup>
    <thead><tr><th>경우</th><th>오류</th><th>서명</th></tr></thead>
    <tbody>
    ${psNewRejected.map((x) => `<tr><td><span class="tag err"></span>${esc(x.step)}</td><td class="mono">${esc(x.errorName)}</td><td>${sig(x)}</td></tr>`).join("\n")}
    </tbody>
  </table>`
      : ""
  }
</div>
</div>`,
        footnotes: [
          `수수료와 연산량은 각 트랜잭션의 meta.fee, meta.computeUnitsConsumed. ${isLocal ? "로컬 검증자 기록이라 탐색기 링크 대신 서명 앞뒤 8자만 보임. 전체 서명은 docs/TX-LINKS.md." : "서명과 프로그램 ID는 탐색기 링크. 세션 비용은 수수료와 계정 임대료의 합(docs/TX-LINKS.md)."} 시험용 원화 토큰 사용, 항차별 운항 데이터는 모의.`,
          `스크러버 풀 "${esc(ps.poolName)}"의 가격차 ${int(ps.spreadKrwPerTonne)}원/t, 지급액 0은 스크러버 고장으로 전 구간 미가동인 항차. 기준선 풀 항차 ${verifyCus.length}건의 verify_voyage는 ${int(Math.min(...verifyCus))}~${int(Math.max(...verifyCus))} CU. 온체인 산정값과 참조 구현(data/expected.json)의 일치는 프로그램 테스트 data_crosscheck가 항차마다 확인. noon report 40행 항차의 verify_voyage는 ${int(f.evidence.verify_cu_max_reports)} CU(docs/PROGRAM.md, LiteSVM 측정).`,
        ],
      }),
    );
  }

  // ---------------- 8. model code and risks ----------------
  const paybackNow = spreadRow("current").linked.payback_years;
  out.push(
    slide({
      page: 8,
      total,
      title: "모범규준의 네 조건에 계약·준비금·등록 요건으로 대응하고, 가격차·세정수 규제·기준선 잡음은 산정 규칙과 편입 기준으로 좁힌다",
      body: `<div class="grid">
<div class="c6">
<table class="dense">
<caption>조각투자 모범규준(${L.model_code_date}) 조건과 대응${sup(1)}</caption>
<colgroup><col style="width:30%"><col style="width:42%"><col style="width:28%"></colgroup>
<thead><tr><th>조건</th><th>Tidemark 구조의 대응</th><th>구현 위치</th></tr></thead>
<tbody>
<tr><th>이미 체결된 계약 등 기초 법률관계</th><td>용선계약의 이익 분배 조항 또는 BIMCO ESD 부속서, 산정 규칙 문서. 문서의 해시를 선박 계정에 고정</td><td class="mono">Vessel.<wbr>protocol_hash</td></tr>
<tr><th>가까운 장래에 발생 예상</th><td>항차 종료 뒤 정산</td><td class="mono">submit_voyage →<br>settle_voyage</td></tr>
<tr><th>신용보완 등 투자자 보호조치</th><td>${WF}. 준비금 목표액 ${man(pool.reserve_target_krw)}만 원, 1인 한도</td><td class="mono">Pool.reserve_vault<br>investor_cap_krw</td></tr>
<tr><th>묶음 요건: 동일 종류, 집합 기준 명확, 부실자산 불포함, 개별자산 구분 정보</th><td>한 풀에는 한 방식의 청구권만 편입. 기준선 방식은 R² &gt; ${L.gs_r2_min}인 선박만 등록. 선박·항차별 값 공개 조회</td><td class="mono">register_vessel<br>BaselineFitTooWeak</td></tr>
</tbody></table>
</div>
<div class="c10">
<table class="dense">
<caption>위험과 대응${sup(2)}</caption>
<colgroup><col style="width:23%"><col style="width:62%"><col style="width:15%"></colgroup>
<thead><tr><th>위험</th><th>대응</th><th>구현</th></tr></thead>
<tbody>
<tr class="hl"><th>가격차 변동(스크러버)</th><td>2020년 이후 톤당 ${dec(L.spread_min_usd)}달러(${L.spread_min_date})~${dec(L.spread_max_usd)}달러(${L.spread_max_date}), 싱가포르 ${int(L.spread_sg_2026_10_usd)}달러(2026-10 평균) → 12월 월중 평균 ${int(SCR.spread_usd)}달러(12-04 당일 ${int(L.spread_sg_2026_12_04_usd)}달러)${sup(3)}. 항차마다 검증기관이 기준일 가격을 입력하고 가격차가 닫히면 지급액 0. 분배는 실현 금액에만 연동(9쪽 민감도)</td><td class="mono">verify_voyage<br>price_date</td></tr>
<tr class="hl"><th>개방형 세정수 배출 금지 확대</th><td>OSPAR 내수·항만 ${L.ospar_open_loop_ban}부터, 싱가포르·푸자이라·중국 연안은 항내 금지${sup(3)}. 미가동 구간은 운항보고의 표시로 대상 소모량에서 자동 제외. 가동 비율 하락은 편입 심사 항목</td><td>미가동 표시</td></tr>
<tr class="hl"><th>기준선 잡음(절감 설비)</th><td>공개 실선 자료에서 R² ${dec(RN.r2_laden, 3)}, 설비 없는 배의 ${RN.block_days}일 구간 차이 ${pct(RN.block_excess_min, 1)}~+${pct(RN.block_excess_max, 1)}(5쪽). on/off 시험과 자료에서 계산한 보수 계수를 등록 전제로 둠. on/off는 시험 조건의 차이를 재는 것이며 연간 절감액을 확정하지 않음</td><td class="mono">uncertainty_bps</td></tr>
<tr><th>용선 기간이 회수 기간보다 짧음</th><td>잔여 용선 기간이 예상 회수 기간 이상인 선박만 편입(9쪽 현재 가격차 기준 ${dec(paybackNow)}년, 해당 선박 수는 실증에서 확인). 승계 조항</td><td>설계만</td></tr>
<tr><th>용선자 신용</th><td>준비금, 미정산 항차 공개, 이행 정지 통지. 미지급 손실률은 9쪽 수익 계산에 미포함</td><td class="mono">reserve_vault</td></tr>
<tr><th>통화: 지급은 달러, 분배는 원화</th><td>항차의 가격 기준일 환율로 원화 확정. 항차 간 환율 변동은 투자자 부담 [가정]</td><td class="mono">price_date</td></tr>
<tr><th>선박 매각, 저당권 실행, 전손</th><td>설치된 설비는 선박의 일부가 되어 기존 선박 저당권의 대상이 될 수 있음(Norton Rose Fulbright, 발췌 확인. 한국법상 취급은 확인 못함). 매각 시 잔여 원금 상환 조항</td><td>설계만</td></tr>
<tr><th>허위 운항보고</th><td>데이터 제공자와 검증기관의 이중 서명. 구간 소모량은 선박별 일 최대 소모량으로 상한(스크러버 모의 선박 ${int(SCR.daily_max_fuel_kg)} kg/일 [가정]), 가격은 0보다 커야 함. 산정 규칙과 계수를 계약 때 고정하고 해시로 묶음</td><td class="mono">submit_voyage<br>verify_voyage</td></tr>
</tbody></table>
</div>
</div>
<p class="t-body">편입 기준 [가정]: 잔여 용선 기간이 예상 회수 기간 이상, 예상 IRR ${pct(prem.required_irr, 0)} 이상(9쪽). 기준선 방식은 여기에 R² ${L.gs_r2_min} 초과와 자료 기반 보수 계수를 더함.</p>`,
      footnotes: [
        `금융위원회 조각투자 모범규준 ${L.model_code_date}(지평·법률신문 2026-09-10 해설). 대응 열은 법률 검토 전 설계. 준비금 목표액은 라이브 데모 풀(발행 ${eok(pool.issue_krw)}억 원) 설정값.`,
        "이행 정지 통지는 BIMCO ETSA 2022 (d)와 같은 방식(발췌 확인). 통화 처리, 편입 기준, 요구수익률은 계약 조건으로 합의할 설계 제안. 현업 검증 전.",
        `가격차: Ship & Bunker G20 지수(2023-01-18 기사, 보도·발췌 확인), ENGINE 2026-12-04. 세정수 규제: NorthStandard 2026-04-15 정리. 한국 항만의 규정은 확인 못함. on/off: ITTC 7.5-04-01-02는 계약상 성능 보증 확인에 해상 시운전을 아직 권하지 않음. 공기윤활 on/off 시운전의 절감 ${dec(L.airlub_onoff_saving_pct)}%, 확장불확도 약 ±${dec(L.airlub_onoff_uncertainty_pct)}%(서대원·오정근 2020, 발췌 확인).`,
      ],
    }),
  );

  // ---------------- 9. issuance cost and investor cash flow ----------------
  const irrText = (x) => (x === null ? "산출 불가" : pct(Math.abs(x) < 0.0005 ? 0 : x, 1));
  const meetCell = (o) => (o.meets_required_irr ? '<span class="tag ok"></span>충족' : '<span class="tag err"></span>미달');
  const yearsText = (x) => (x === null ? "회수 불가" : `${dec(x)}년`);
  const profiles = prem.profiles;
  const pHigh = profiles.find((p) => p.key === "high");
  const pLow = profiles.find((p) => p.key === "low");
  const esdBase = C.rows.find((r) => r.profile === "high" && r.actual_rate === C.base_rate);
  const esdLow = C.rows.find((r) => r.profile === "low" && r.actual_rate === C.base_rate);
  const esdNoise = C.noise.high;
  const esdRow = (name, uncText, r, hl) => `<tr${hl ? ' class="hl"' : ""}><th>${name}</th><td>${uncText}</td><td class="r num">${pct(r.creditable_rate, 3)}</td><td class="r num">${eok(r.per_ship_payable_krw, 2)}</td><td class="r num">${eok(r.linked.investor_annual_krw)}</td><td class="r num">${yearsText(r.linked.payback_years)}</td><td class="r num">${irrText(r.linked.irr)}</td><td>${meetCell(r.linked)}</td></tr>`;
  const G = SCR.decomposition;
  const sLow = spreadRow("low");
  const sNow = spreadRow("current");
  const altOf = (k) => SCR.capex_alt.rows.find((r) => r.key === k);
  out.push(
    slide({
      page: 9,
      total,
      title: `스크러버 리스 풀의 ${SP.maturity_years}년 IRR은 가격차 ${int(sLow.spread_usd)}달러에서 ${irrText(sLow.linked.irr)}, ${int(sNow.spread_usd)}달러에서 ${irrText(sNow.linked.irr)}이며, 편입 기준 ${pct(SP.required_irr, 0)}는 ${int(Math.ceil(SCR.breakeven_spread_usd))}달러부터 넘는다`,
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
  <li>척당 설비비 ${eok(I.capex_krw)}억 원 [가정]에서 손익분기 ${I.breakeven_ships}척. 주최 측 발표값 약 ${eok(I.capex_alt_krw, 0)}억 원이면 ${I.breakeven_alt_ships}척 [계산]</li>
  <li>미포함: 신탁 보수·평가·공시·계좌관리 비용, 용선자 신용 위험</li>
</ul>
</div>
<div class="c11 stack-s">
<table class="dense tight">
<caption>스크러버 리스 풀 ${SP.pool_ships}척, 가격차 방식 [계산, 전제 가정${sup(2)}], 억 원. 예상이며 확정 수익이 아님</caption>
<colgroup><col style="width:25%"><col style="width:10%"><col style="width:10%"><col style="width:11%"><col style="width:10%"><col style="width:9%"><col style="width:8%"><col style="width:8%"><col style="width:9%"></colgroup>
<thead><tr><th>가격차(달러/t)${sup(3)}</th><th class="r">톤당 절감액 (원)</th><th class="r">척당 연 절감액</th><th class="r">척당 연 지급분 ${psSharePct}</th><th class="r">풀 연 투자자 분배</th><th class="r">단순 회수</th><th class="r">${SP.maturity_years}년 IRR</th><th>IRR ${pct(SP.required_irr, 0)} 이상</th><th class="r">결합형 IRR</th></tr></thead>
<tbody>
${SCR.rows.map((r) => `<tr${r.key === "current" ? ' class="hl"' : ""}><th>${r.label} ${int(r.spread_usd)}<br><span style="font-weight:400">${esc(r.basis.replace(/\(.*$/, ""))}</span></th><td class="r num">${int(r.saving_per_t_krw)}</td><td class="r num">${eok(r.per_ship_saving_krw, 2)}</td><td class="r num">${eok(r.per_ship_payable_krw, 2)}</td><td class="r num">${eok(r.linked.investor_annual_krw)}</td><td class="r num">${yearsText(r.linked.payback_years)}</td><td class="r num">${irrText(r.linked.irr)}</td><td>${meetCell(r.linked)}</td><td class="r num">${irrText(r.hybrid.irr)}</td></tr>`).join("\n")}
</tbody></table>
<p class="t-small"><span class="strong">문턱 [계산]</span> 절감액이 0이 되는 가격차 ${int(Math.ceil(SCR.zero_spread_usd))}달러, IRR ${pct(SP.required_irr, 0)}가 되는 가격차 ${int(Math.ceil(SCR.breakeven_spread_usd))}달러. <span class="strong">설비비</span> 주최 측 발표값 약 ${eok(I.capex_alt_krw, 0)}억 원이면 IRR은 ${int(sLow.spread_usd)}달러에서 ${irrText(altOf("low").linked.irr)}, ${int(sNow.spread_usd)}달러에서 ${irrText(altOf("current").linked.irr)}. <span class="strong">결합형</span> 최저 리스료가 원금과 연 ${pct(SP.floor_rate, 0)} [가정]를 받치고 초과분만 산정하는 형태로 금융리스 채권에 붙음. 최저 지급액은 리스 이용자 신용에 의존</p>
</div>
</div>
<div>
<div class="block-title">회수를 깎는 단계 [계산]: 전 해상일 소모량 × 가격차를 100으로 두면 투자자 몫 ${dec(G.steps.investor)}, 용선자에게 남는 몫 ${dec(G.charterer_keeps)}</div>
<div class="flow compact">
  <div class="step"><div class="label">단순 가격차 이익</div><div class="value num">100</div><div class="sub">가격차 ${int(sNow.spread_usd)}달러 기준</div></div>
  <div class="step"><div class="label">가동 유효 구간</div><div class="value num">${dec(G.steps.operating)}</div><div class="sub">× ${dec(G.operating_ratio, 3)} 미가동·단시간 제외</div></div>
  <div class="step"><div class="label">등가 보정</div><div class="value num">${dec(G.steps.equivalence)}</div><div class="sub">× ${dec(G.equivalence_factor, 3)} 발열량·구동 소모</div></div>
  <div class="step"><div class="label">계량 오차</div><div class="value num">${dec(G.steps.metering)}</div><div class="sub">× ${dec(G.metering_factor, 2)}</div></div>
  <div class="step"><div class="label">용선자 적용 비율</div><div class="value num">${dec(G.steps.payable)}</div><div class="sub">× ${dec(G.charterer_share, 2)}</div></div>
  <div class="step result"><div class="label">투자자 몫</div><div class="value num">${dec(G.steps.investor)}</div><div class="sub">수수료 × ${dec(G.after_fee, 2)}, 투자자 × ${dec(G.investor_share, 2)}</div></div>
</div>
</div>
<table class="dense tight">
<caption>절감 설비 풀 ${prem.pool_ships}척, 기준선 방식, 실제 절감률 ${pct(C.base_rate, 0)}, 설비비 ${usdMan(prem.capex_usd)}만 달러 [계산, 전제 가정${sup(4)}], 억 원. 실선 자료의 잡음을 덮는 보수 계수를 쓰면 편입 기준에 못 미침</caption>
<colgroup><col style="width:22%"><col style="width:27%"><col style="width:9%"><col style="width:10%"><col style="width:10%"><col style="width:7%"><col style="width:7%"><col style="width:8%"></colgroup>
<thead><tr><th>선박 전제</th><th>보수 계수와 근거</th><th class="r">인정 절감률</th><th class="r">척당 연 지급분</th><th class="r">풀 연 투자자 분배</th><th class="r">단순 회수</th><th class="r">${prem.maturity_years}년 IRR</th><th>IRR ${pct(prem.required_irr, 0)} 이상</th></tr></thead>
<tbody>
${esdRow(`문헌 사례 선박, ${pHigh.label}`, `${pct(prem.uncertainty, 2)}: 모의 데이터의 회귀 표준오차`, esdBase, false)}
${esdRow("같은 선박", `${pct(C.noise.uncertainty, 1)}: 공개 실선 자료의 최대 허위 절감 ${pct(RN.largest_spurious_saving, 1)}를 덮는 값(5쪽)`, esdNoise, true)}
${esdRow(`소모량이 작은 선박, ${pLow.label}`, `${pct(prem.uncertainty, 2)}: 모의 데이터`, esdLow, false)}
</tbody></table>
</div>`,
      footnotes: [
        `발행 단가 발언(${L.organizer_issue_example_eok}억 원 발행 시 수수료 약 2%, 법률 자문 등 ${L.organizer_legal_cost_eok}억 원 이상, 수백억 원 규모여야 사업성)과 스크러버 설치비 약 ${L.scrubber_capex_kr_eok}억 원: CEO스코어데일리 2026-10-22(선종·방식은 보도에 없음). 고정비 풀당 1억 원과 척당 1,000만 원은 가정. 법률 검토 전, 항차별 운항 데이터는 모의, 현업 검증 전.`,
        `전제는 스크러버 모의 선박(${esc(SCR.size_class)} 벌크선)과 같음. 설비비 ${eok(SCR.capex_krw)}억 원(개조 300만 달러 [가정]. 문헌의 개조 비용은 MR 탱커 약 250만, VLCC 400만~450만 달러, 2018년 Drewry, 발췌 확인), 등가 보정 ${eqvPct}, 계량 오차 ${meterPct}, 적용 비율 ${psSharePct} [가정]. 연 대상 소모량 ${int(SP.annual_eligible_fuel_t)} t = 모의 항차 2건(고장 항차 제외)의 가동 유효 구간 일평균 ${dec(SP.t_per_day)} t × 연 ${SP.sea_days_per_year} 해상일 [가정] × 가동 유효 비율 ${pct(SP.operating_ratio, 1)}(${SP.operating_all_days}구간 중 ${SP.operating_valid_days}). 분배 순서 ${WF}. 만기 ${SP.maturity_years}년, 잔존 가치 0.`,
        `낮음: ${esc(SCR.rows[0].basis)}. 현재: 싱가포르 2026-12 월중 평균 VLSFO ${int(SCR.vlsfo_usd)}, HSFO ${int(SCR.hsfo_usd)}달러(ENGINE 2026-12-04). 높음: ${esc(SCR.rows[2].basis)}. 2020년 이후 범위는 ${dec(L.spread_min_usd)}~${dec(L.spread_max_usd)}달러(G20 지수). VLSFO 가격을 현재 값에 두고 HSFO만 움직임 [가정]. 약품·슬러지·정비비와 미지급 손실은 미반영. 환율 ${dec(P.usd_krw, 2)}원(${P.usd_krw_as_of}).`,
        `문헌 사례 선박: Metzger(2021, WMU J. Marit. Aff. 21(1)), IFO380 일 ${pHigh.fuel_t_per_day_ifo380} t(VLSFO 환산 ${dec(pHigh.fuel_t_per_day)} t), 로터세일 2기, 지급 비율 ${pct(prem.charterer_share, 0)}. 인정 절감률 = (1 − ${dec(prem.bau, 2)}) × (1 − 보수 계수) − (1 − ${dec(C.base_rate, 2)}). 유효일 비율 ${pct(prem.valid_day_ratio, 1)}(모의 7항차 ${f.mock.all_days}일 중 ${f.mock.valid_days}일), EU 관련 항차 비중 ${pct(prem.eu_voyage_share, 0)} × 역외 ${pct(prem.eu_coverage, 0)}. ${pct(C.noise.uncertainty, 1)}는 한 척 ${int(RN.days_approx)}일 자료의 값이며 실선 일반값이 아님. 실제 절감률 ${C.rows.filter((r) => r.profile === "high").map((r) => `${pct(r.actual_rate, 0)}에서 IRR ${irrText(r.linked.irr)}`).join(", ")}(보수 계수 ${pct(prem.uncertainty, 2)}).`,
      ],
    }),
  );

  // ---------------- 10. differentiation ----------------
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
      title: "검증 연동 상환은 선례가 있고, Tidemark의 새 점은 그 검증과 분배를 공개 원장에서 실행하는 것이다",
      body: `<table>
<colgroup><col style="width:17%"><col style="width:23%"><col style="width:22%"><col style="width:16%"><col style="width:22%"></colgroup>
<thead><tr><th></th><th>기초 현금흐름</th><th>성과 검증 주체</th><th>분배 조건</th><th>공개 검증</th></tr></thead>
<tbody>
<tr class="hl"><th>Tidemark<br><span class="t-small" style="font-weight:400">${onchain?.cluster === "devnet" ? "devnet 구현" : "설계와 프로그램 구현"}</span></th><td>항차별 검증된 금액: 스크러버의 유종 가격차 이익, 절감 설비의 절감액</td><td>데이터 제공자와 검증기관의 이중 서명. 산정은 프로그램</td><td>검증 완료가 정산의 전제</td><td>항차별 입력·계수·결과·분배가 공개 원장에 남음</td></tr>
<tr><th>부산 탄소감축 STO 실증<br><span class="t-small" style="font-weight:400">주최 측${sup(1)}</span></th><td>공개 보도상 스크러버 금융리스 채권 토큰화 검토. 병목은 발행 단가와 자산보유자 적격성</td><td>공개 자료에 없음</td><td>발행 계약</td><td>공개 자료에 없음</td></tr>
<tr><th>GCMD FEET${sup(2)}</th><td>절감 연동 리스료</td><td>독립 제3자. 고빈도 센서와 on/off 시험</td><td>펀드 내부</td><td>비공개 사모</td></tr>
</tbody></table>
<div class="grid stretch">
<div class="c5 tile accent-edge stack-s">
  <div class="block-title">한 문장 차별점</div>
  <p class="t-body-l">가격차 이익이든 연료 절감이든, 설비가 만든 금액을 항차 단위로 증명하고 그 증명이 있어야만 돈이 나간다.</p>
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
<div class="block-title">주최 측 실증 자산(스크러버 금융리스 채권)에 붙는 방식: 가격차 방식을 구현해 ${onchain ? CLUSTER_LABEL[onchain.cluster] : "프로그램 테스트"}에서 실행(7쪽)${sup(4)}</div>
<div class="grid">
<ul class="plain c8">
  <li>절감액 = (Q × 저유황유 가격 × ${dec(1 - SCR.equivalence, 3)} − Q × 고유황유 가격) × ${dec(1 - SCR.metering, 2)}. Q는 가동 중 고유황유 소모량</li>
  <li>스크러버 항차 ${SCR.voyages.length}건의 지급액: ${SCR.voyages.map((v) => `${int(v.payable_krw)}원`).join(", ")}(고장 항차)</li>
</ul>
<ul class="plain c8">
  <li>검증 입력: 벙커 인도서, 유종별 소모량, 스크러버 가동 기록. 기준선과 회귀가 없음</li>
  <li>가격차는 고정값이 아님. 항차마다 검증기관이 기준일 가격을 입력(현재 ${int(SCR.spread_usd)}달러/t)</li>
  <li>그대로: 서명 제출 → 검증 승인 → 약정분 입금 → 분배 → 명부·대사</li>
</ul>
</div>
</div>
</div>`,
      footnotes: [
        `과기정통부·KISA 지원 과제, ${L.organizer_pilot_start}부터(인사이트코리아 2026-11-18, 서울신문 2026-06-09). 스크러버 금융리스 채권과 병목: CEO스코어데일리 2026-10-22.`,
        `GCMD FEET: 2025-11-20 약정 ${int(L.feet_fund_usd_man)}만 달러, 검증된 연료·규제 절감액에 연동한 pay-as-you-save 리스(보도·발췌 확인). ESD 절감액을 온체인으로 검증·분배하는 가동 사례는 조사 범위에서 확인되지 않음.`,
        `${onchain ? "7쪽의 실행 기록, " : lr ? `docs/TX-LINKS.md(${CLUSTER_LABEL[lr.cluster] ?? lr.cluster} 실행 기록, 항차 ${lr.voyage_key}), ` : ""}docs/PROGRAM.md 3.13절(LiteSVM 측정). Tidemark 행은 법률 검토 전, 현업 검증 전.`,
        `산정식과 계수의 근거는 5쪽. 스크러버 선박과 항차는 모의이며 지급액은 온체인 산정값과 참조 구현(data/expected.json)이 같은 값. 싱가포르 VLSFO ${int(SCR.vlsfo_usd)}달러/t, HSFO ${int(SCR.hsfo_usd)}달러/t(2026-12 월중 평균, ENGINE 2026-12-04). 스크러버는 황산화물 규제 대응 설비이며 CO2 회피량과 배출권 절감액은 0으로 산정.`,
      ],
    }),
  );

  // ---------------- 11. business ----------------
  const B = f.business;
  out.push(
    slide({
      page: 11,
      total,
      title: "첫 적용은 스크러버 리스의 가격차 연동 분배이고, 절감 설비는 on/off 검증을 붙인 다음 단계다",
      body: `<div class="grid">
<div class="c7 stack">
  <div class="tile accent-edge stack-s">
    <div class="block-title">첫 적용: 부산 탄소감축 STO 실증의 스크러버 리스(제안 단계, 협의된 바 없음)${sup(1)}</div>
    <table class="dense roomy">
      <colgroup><col style="width:6%"><col style="width:30%"><col style="width:64%"></colgroup>
      <thead><tr><th></th><th>납품물</th><th>내용</th></tr></thead>
      <tbody>
        <tr><td class="num">1</td><th>가격차 방식 검증·분배 모듈</th><td>가동 기록과 유종별 소모량의 서명 제출, 항차 검증, 정산·분배. 프로그램 구현과 devnet 실행 완료(7쪽)</td></tr>
        <tr><td class="num">2</td><th>산정 규칙 서식 초안</th><td>가격 기준(항, 기준일, 지수), 등가 보정, 계량 오차, 적용 비율, 미가동 구간 처리를 적는 서식</td></tr>
        <tr><td class="num">3</td><th>항차별 사후 공시 화면</th><td>항차별 입력·계수·산정 결과·분배 내역의 공개 조회</td></tr>
      </tbody>
    </table>
  </div>
  <div class="grid stretch" style="grid-template-columns:repeat(2,minmax(0,1fr))">
    <div class="tile stack-s" style="grid-column:auto">
      <div class="block-title">증권사가 얻는 것 [계산]${sup(2)}</div>
      <ul class="plain">
        <li>발행 1건 손익: 1척 ${signedEok(I.single.net_krw)}억 원, ${I.pool.ships}척 풀 ${signedEok(I.pool.net_krw)}억 원, ${I.largest.ships}척 풀 ${signedEok(I.largest.net_krw)}억 원</li>
        <li>선박별 실사가 같은 등록 절차로 끝나고 사후 공시가 항차마다 남음</li>
      </ul>
    </div>
    <div class="tile stack-s" style="grid-column:auto">
      <div class="block-title">주최 측에 요청하는 것</div>
      <ul class="plain">
        <li>실증 설비 1종의 3개월 치 유종별 소모 기록과 스크러버 가동 기록</li>
        <li>산정 규칙 서식 초안 검토 1회</li>
      </ul>
    </div>
  </div>
</div>
<div class="c9 stack">
  <table class="dense">
    <caption>적용 순서와 단위 경제 [계산]. 편입 선박 수의 전망은 두지 않음${sup(3)}</caption>
    <colgroup><col style="width:21%"><col style="width:27%"><col style="width:18%"><col style="width:16%"><col style="width:18%"></colgroup>
    <thead><tr><th>단계</th><th>대상과 모수</th><th class="r">척당 연 정산액</th><th class="r">척당 연 수수료 ${feePct}</th><th>매출</th></tr></thead>
    <tbody>
      <tr class="hl"><th>12개월: 실증 납품<br><span style="font-weight:400">가격차 방식</span></th><td>실증 대상 스크러버 선박. 척수는 실증이 정함</td><td class="r num">${eok(B.scrubber.per_ship_payable_low_krw, 2)}억~${eok(B.scrubber.per_ship_payable_krw, 2)}억 원</td><td class="r">모의 원화 시범 정산</td><td>정산 수수료 0. 대가는 실증 개발 용역 또는 등록비 ${man(B.registration_fee_krw)}만 원</td></tr>
      <tr><th>제도 시행 뒤: 스크러버 장착선<br><span style="font-weight:400">가격차 방식</span></th><td>세계 ${int(L.scrubber_fleet_world)}척(${L.scrubber_fleet_as_of}). 이익 분배 조건의 정기용선 수와 한국 선사 척수는 확인 못함</td><td class="r num">${eok(B.scrubber.per_ship_payable_low_krw, 2)}억~${eok(B.scrubber.per_ship_payable_krw, 2)}억 원</td><td class="r num">${man(B.scrubber.per_ship_fee_low_krw)}만~${man(B.scrubber.per_ship_fee_krw)}만 원</td><td>가격차 ${int(sLow.spread_usd)}~${int(sNow.spread_usd)}달러 범위. 가격차가 닫히면 0</td></tr>
      <tr><th>다음 단계: 절감 설비<br><span style="font-weight:400">기준선 방식 + on/off 검증</span></th><td>한국선급 검증 ${int(CAND.included)}척 중 후보 ${CAND.ships_250}~${CAND.ships_300}척(3쪽)</td><td class="r num">${eok(B.esd.per_ship_payable_noise_krw, 2)}억~${eok(B.esd.per_ship_payable_krw, 2)}억 원</td><td class="r num">${man(B.esd.per_ship_fee_noise_krw)}만~${man(B.esd.per_ship_fee_krw)}만 원</td><td>후보 전부를 편입해도 상한 연 ${eok(B.esd.ceiling_fee_250_krw)}억~${eok(B.esd.ceiling_fee_300_krw)}억 원. 전망이 아님</td></tr>
    </tbody>
  </table>
  <p class="t-small"><span class="strong">수익모델 [가정]</span> 풀 등록비 ${man(B.registration_fee_krw)}만 원과 정산 수수료 ${feePct}. 검증기관 보수는 수수료와 별도. <span class="strong">절감 설비가 다음 단계인 이유</span> 공개 실선 자료에서 회귀 기준선만으로는 잡음을 덮지 못함(5쪽). on/off 시험은 보수 계수의 근거 자료이며 절감액을 확정하는 수단이 아님</p>
  <div>
    <div class="block-title">경로</div>
    <div class="flow">
      <div class="step" style="flex:3"><div class="label">0~3개월</div><div class="sub">부산 탄소감축 STO 실증에 가격차 방식 모듈 제안. 산정 규칙 서식 검토</div></div>
      <div class="step" style="flex:4"><div class="label">3~9개월</div><div class="sub">스크러버 선박 1척 시범 정산(모의 원화). 등가 보정과 계량 오차, 가동 비율 실측</div></div>
      <div class="step" style="flex:3"><div class="label">9~12개월</div><div class="sub">장외거래소 상품의 사후 공시와 연결</div></div>
      <div class="step" style="flex:3"><div class="label">12개월 뒤</div><div class="sub">절감 설비 1종에 on/off 시험을 붙여 기준선 방식 적용</div></div>
    </div>
  </div>
  <p class="t-small">수수료 매출의 전제: 토큰증권 개정법 시행(${L.sto_law_effective})과 비금전신탁 수익증권 발행 근거 입법. 부산 연계: 한국선급(부산 본사)이 검증기관 자리, 한국선급 검증 ${int(S.ships)}척이 절감 설비의 1차 대상 선대${sup(4)}</p>
</div>
</div>`,
      footnotes: [
        "마리나체인 주관, DB증권 참여(인사이트코리아 2026-11-18, 서울신문 2026-06-09). 스크러버 금융리스 채권 토큰화 검토는 CEO스코어데일리 2026-10-22. 기관과 협의된 바 없는 제안.",
        "9쪽의 발행 손익 표와 같은 값. 수수료 2%와 고정비의 전제, 미포함 비용은 9쪽 각주 1.",
        `척당 값은 9쪽과 같은 전제. 스크러버: 가격차 ${int(sLow.spread_usd)}달러와 ${int(sNow.spread_usd)}달러. 절감 설비: 문헌 사례 선박(${B.esd.profile_label}, 실제 절감률 ${pct(B.esd.base_saving_rate, 0)})에 보수 계수 ${pct(C.noise.uncertainty, 1)}와 ${pct(prem.uncertainty, 2)}. 후보 수는 해상 일평균 소모량 기준이며 편입 기준 통과 수가 아님. 장착 선박 수: Clarksons Research(보도·발췌 확인). on/off: ITTC 7.5-04-01-02(발췌 확인).`,
        `한국해양진흥공사의 친환경 설비 개량 이차보전·특별보증(자부담 ${L.kobc_self_pay_pct}%, 보증 ${L.kobc_guarantee_years}년, 발췌 확인)은 선주가 빌려 설치하는 구조. 정기용선 선박의 상환 재원을 용선자 지급분으로 잇는 위치 [가정]. 현업 검증 전, 법률 검토 전.`,
      ],
    }),
  );

  // ---------------- 12. team, evidence, limits ----------------
  const aLink = (u) => `<a href="${esc(u)}">${esc(u.replace(/^https?:\/\//, ""))}</a>`;
  const links = [team.live_url && `라이브 ${aLink(team.live_url)}`, team.repo_url && `저장소 ${aLink(team.repo_url)}`, team.contact && `연락처 ${esc(team.contact)}`].filter(Boolean);
  const sourceCount = f.evidence.sources_domain_esd + f.evidence.sources_mrv_public + f.evidence.sources_domain_scrubber;
  const txCount = onchain ? onchain.steps.length + (onchain.priceSpread?.steps.length ?? 0) : null;
  const done = [
    `EU 공개 자료 ${int(S.all_ships)}척에서 한국선급 검증 ${int(S.ships)}척과 편입 후보 ${CAND.ships_250}~${CAND.ships_300}척을 직접 집계`,
    `산정 방식 2종(가격차, 기준선)을 Solana 프로그램 명령 ${f.evidence.program_instructions}개, 테스트 ${f.evidence.program_tests}건으로 구현`,
    txCount ? `${CLUSTER_LABEL[onchain.cluster]}에 배포하고 트랜잭션 ${txCount}건의 실행 기록 공개` : null,
    "공개 실선 자료로 기준선 방식을 검증하고 한계를 공개",
    `모의 항차 ${f.mock.voyages.length + SCR.voyages.length}건의 기대값, 조사 출처 ${sourceCount}건 공개${sup(1)}`,
    ...(team.work ?? []).map(esc),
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
    <li>실증 자산의 이익 배분 조건, 스크러버 이익 분배 비율의 분포</li>
    <li>2023년 이후 선종별 스크러버 개조 비용, 한국 선사의 장착 척수</li>
    <li>한국 항만의 세정수 배출 규정, 설비의 선박 부합에 대한 한국법상 취급</li>
    <li>실선 noon report 1년 기준선의 적합도와 잡음</li>
    <li>BIMCO 부속서 조항 본문(회원 전용), ${int(S.ships)}척 가운데 정기용선 선박 수</li>
    <li>하위법규 확정 공포, 수익증권 발행 근거 입법 통과, 장외거래소 본인가</li>
  </ul>
</div>
<div class="c4 tile stack-s">
  <div class="block-title">한계</div>
  <ul class="plain">
    <li>법률 검토 전</li>
    <li>항차별 운항 데이터는 모의. 연간 규모만 EU MRV 공개값</li>
    <li>현업 검증 전. 팀원 가운데 해운·증권 실무자는 없음</li>
    <li>실선 자료 검증은 한 척, ${int(RN.days_approx)}일, 센서 자료에 한정</li>
    <li>가격 오라클 미연동. 가격은 검증기관이 입력</li>
    <li>시험용 원화 토큰 사용</li>
    <li>on/off 검증, 흘수 변수, 지급 의무자 교체는 설계로만 제시</li>
  </ul>
</div>
<div class="c4 tile accent-edge stack-s">
  <div class="block-title">실무자에게 묻는 질문</div>
  <table style="background:none">
    <colgroup><col style="width:10%"><col style="width:90%"></colgroup>
    <tbody>
      <tr><td class="num">1</td><td><span class="strong">실증 자산의 이익 배분 조건</span><br>용선료 프리미엄인가 가격차 이익 분배인가, 가격 기준은 벙커 인도서 단가인가 지수인가</td></tr>
      <tr><td class="num">2</td><td><span class="strong">가동과 소모량의 기록 수준</span><br>유종별 유량계와 배출비 연속 기록이 있는가, 제3자가 정산 목적으로 확인할 수 있는가</td></tr>
      <tr><td class="num">3</td><td><span class="strong">수익증권 경로의 신탁업자 요건</span><br>성과 조건부 장래채권을 수탁할 신탁업자의 요건과 선례</td></tr>
    </tbody>
  </table>
</div>
</div>
<p class="t-body">설계 근거: BIMCO·INTERTANKO 스크러버 공동 지침(2019), IMO MEPC.340(77), BIMCO ESD Retrofit Addendum 2026 공지, Gold Standard 방법론 v2.0, EU MRV 규정 2015/757과 EU ETS 지침 2023/959. 다음 단계: 법률 검토, 실증 설비 1종의 유종별 소모·가동 기록으로 가격차 방식 실측, 산정 규칙 서식의 현업 검토.</p>`,
      footnotes: [
        `출처 목록: research/domain-esd.md ${f.evidence.sources_domain_esd}건, research/domain-scrubber.md ${f.evidence.sources_domain_scrubber}건, research/mrv-public.md ${f.evidence.sources_mrv_public}건. 확인 못한 항목의 전체 목록은 각 문서의 "확인하지 못한 것" 절. 실선 자료 검증: research/real-noon-validation.md. 원본: EMSA THETIS-MRV ${S.source.reporting_period}년 보고분 공개본 v${S.source.version}(${S.source.retrieved} 받음), Zenodo ${esc(RN.doi)}.`,
      ],
    }),
  );

  return out;
}
