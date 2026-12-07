# ALPHA 도메인 근거 확정: 선박 에너지 절감 설비(ESD) 절감 검증·분배

확인일: 2026-12-08. 조사 시간 상한 30분 안에서 수행하였다.

## 0. 표기 규칙과 한계

- [문헌-직접]: 원문 전체를 열어(전문 fetch 또는 read) 해당 문장·수치를 확인한 값이다. 번호는 8절 출처 목록을 가리킨다.
- [문헌-요약]: 검색 결과가 돌려준 원문 발췌(원문 문장이지만 일부만 봄) 또는 검색 엔진 요약으로만 확인한 값이다. 발췌인 경우 "(발췌)"로, 요약문인 경우 "(요약)"으로 구분한다. 다른 문서에 인용하기 전에 원문 재확인이 필요하다.
- [계산]: 문헌 값으로 직접 계산한 값이며 식을 함께 적는다.
- [가정]: 근거 문헌 없이 둔 전제 또는 조사자의 판단이다.
- "확인 못함": 찾지 못했거나 원문을 확보하지 못한 항목이다. 값을 채워 넣지 않았다.
- 받은 원문은 research/sources/에 txt로 두었다(8절에 파일명 표기. 원문 사본은 저장소에 넣지 않았고 8절의 URL로 대조한다). `s-*.txt`는 검색 결과 발췌 묶음이다.

## 1. 요약과 초기 구상에서 바로잡은 점

1. Rehmatulla & Smith(2020)는 "split incentive가 투자를 막는다"의 근거로 쓸 수 없다. 표본 275 선주는 맞지만, 결과는 가설과 반대로 정기용선 비중이 높은 선사의 기술 도입률이 더 높았다 [문헌-요약(발췌) 1]. 초기 구상에서 이 논문을 그 근거로 든 문장은 2.1절의 대체 문장으로 바꾼다.
2. Gold Standard 방법론의 기본 모형(Basic Model)은 속력 하나만 설명 변수로 쓰는 회귀식이고, 기상은 보정이 아니라 제외 필터(보퍼트 6 초과 일 제외)로 처리한다. 흘수는 부속서의 SGDL 모형에서만 변수로 쓴다 [문헌-직접 4]. 초기 구상의 "속력 세제곱 법칙 기반, 흘수·기상 보정"이라는 서술은 이 방법론을 "따른다"고 쓰기에 맞지 않는다. "Gold Standard 기본 모형(속력 회귀 + 필터)을 따르고, 흘수 항은 자체 확장"이라고 구분해 적어야 한다 [가정].
3. 정기용선에서 연료와 배출권은 모두 용선자 부담이다(BIMCO ETSA 2022, EU ETS 지침 3gc조) [문헌-요약(발췌) 7, 문헌-직접 8]. 따라서 ESD의 연료·배출권 절감은 용선자에게 귀속되고, "용선자가 지급 의무자"라는 ALPHA 구조는 계약 실무와 맞는다.
4. EU-역외 항차는 배출량의 50%만 대상이므로, 부산-로테르담 직항 예시에서 배출권 절감액은 연료비 절감액의 약 1/6이다(3.3절 [계산]). 따라서 절감액은 "배출권 절감"만 따로 내세우지 않고 "연료비 절감 + 배출권 절감"의 합으로 적는 것이 수치의 크기에 맞다 [가정].
5. EU MRV에는 "VLSFO"라는 연료 구분이 없다. ISO 8217 등급으로 HFO(RME~RMK, 3.114), LFO(RMA~RMD, 3.151), MDO/MGO(3.206)로 나눈다 [문헌-직접 5]. 온체인 상수는 등급 기준으로 두어야 한다.
6. 로터세일 8.2%는 원 출처(Norsepower 보도자료, Lloyd's Register 검증)까지 확인되었다 [문헌-요약(발췌) 13]. 공기윤활·PBCF도 선급 또는 제3자 실선 시험 값이 있다(4절).
7. 해외에 같은 구조의 선례가 생겼다. GCMD의 FEET(2025-11-20, 3,500만 달러)가 "검증된 연료·규제 절감액에 연동한 pay-as-you-save 리스"를 표방한다 [문헌-요약(발췌) 20]. 블록체인으로 이 정산을 하는 선례는 이번 조사에서 찾지 못했다.

## 2. 인용 검증 표

### 2.1 논문·방법론

| 인용 | 확인 결과 | 근거로 쓸 수 있는 문장 |
|---|---|---|
| (a) Rehmatulla, N. & Smith, T., "The impact of split incentives on energy efficiency technology investments in maritime transport", Energy Policy, 2020, DOI 10.1016/j.enpol.2020.111721 | 서지: 제목·저자·학술지·DOI·게재일(2020-09-16) 확인 [문헌-요약(발췌) 1]. 권·쪽은 확인 못함. 표본: 선주 275곳 횡단 설문, 대상 모집단의 약 25%(약 6,000척). 응답 구성은 전화 270건 중 199건(응답률 70%) + 협회 명단 76건 = 275건. 조사 기술 44종. 결과: "contrary to that postulated in the literature", 선박 대부분을 정기용선으로 운용하는 선사가 스폿 위주 선사보다 에너지 효율 기술 도입률이 높았다. 설계 기술 평균 도입 범위는 스폿 위주 집단 25~38%, 정기용선 위주 집단 33~54%, 기계 기술은 30~40% 대 37~55%. 저자는 교란 변수(선사 규모·선종과 용선 집단 사이에 유의한 상관), 저유가 시기 조사, 재용선 미포착, 기술별 비용·효과 미구분을 한계로 들고, 시장이 효율 문제를 스스로 교정하고 있을 가능성을 언급한다 [문헌-요약(발췌) 1]. 전문은 열지 못했고 초록과 본문 발췌만 읽었다. | 쓸 수 없는 문장: "선주 275곳 설문 연구가 이 구조를 시장 실패로 분석했다(투자를 막는다는 뜻으로)". 쓸 수 있는 문장: "split incentive는 해운 에너지 효율 투자의 대표 장벽으로 거론되지만, 선주 275곳을 조사한 Rehmatulla & Smith(2020)는 정기용선 위주 선사의 도입률이 오히려 높았다고 보고했다. 값싼 기술은 도입되지만 수백만 달러급 설비는 회수 불확실성 때문에 막힌다는 것이 최근 업계의 진단이다." 뒤 문장의 근거는 BIMCO 부속서 소개문 [문헌-직접 6]과 GCMD FEET 보도자료 [문헌-요약(발췌) 20]로 단다. |
| (b-1) Schinas, O. & Metzger, D., "A pay-as-you-save model for the promotion of greening technologies in shipping", Transportation Research Part D, 2019, DOI 10.1016/j.trd.2019.01.018 | 서지: 제목·저자(함부르크 경영대 HSBA)·학술지·DOI·온라인 게재일(2019-02-14) 확인 [문헌-요약(발췌) 2]. 권·쪽 확인 못함. 내용: 운항사가 설치 시 설비비의 일부만 내고 이후 편익을 설비 공급자와 나누는 사업 모형(저자 요약문) [문헌-요약(발췌) 2]. 초록·본문 수치는 확인 못함. | "설비비 일부만 선납하고 절감 편익을 공급자와 나누는 pay-as-you-save(PAYS) 모형은 Schinas & Metzger(2019)가 해운에 제안했다." |
| (b-2) Metzger, D., "Market-based measures and their impact on green shipping technologies", WMU Journal of Maritime Affairs 21(1):3–23, 온라인 2021-12-23, DOI 10.1007/s13437-021-00258-8 | 전문(PMC 공개본) 확인 [문헌-직접 3]. 사례 가정: 일반화물선, 연 약 300 해상일, IFO380 일 45t(VLSFO 환산 약 40.7t), IFO380 톤당 350달러(연 3% 상승), 선사 WACC 9.0%. 플레트너 로터 2기 200만 달러, 해상일의 60%에서 사용 가능, 수명 10년 이상, 1년차 유지비 1만 달러, "해상일당 연료 약 13% 절감"(가정값이며 실측이 아님). PAYS 조건: 선주가 25%(50만 달러) 부담, 나머지는 상대방(공급자·금융사)이 조달, 첫 6년 절감액의 90%가 금융사·공급자 몫. 기준 시나리오(탄소가격 톤당 20달러, 5년 뒤 시행) IRR은 PAYS 28.4%, 직접 구매 18.9%. | "Metzger(2021)는 로터세일 2기(200만 달러, 절감률 13% 가정)에 PAYS를 적용하면 선주 선납 25%, 초기 6년 절감액의 90%를 금융 제공자에게 배분하는 구조에서 선주 IRR이 직접 구매보다 높다고 계산했다." 13%는 반드시 "가정"이라고 적는다. 실측값은 8.2%(4절)다. |
| (c) Gold Standard, "Methodology for Retrofit Energy Efficiency Measures in Shipping" v2.0, 2021-11-13 | 전문 확인 [문헌-직접 4]. 세부는 2.2절. 다음 개정 예정일이 2024-11-13으로 적혀 있고, BAU 값은 발행 후 5년까지만 쓸 수 있다고 되어 있다. v3 발행 여부는 확인 못함. | "기준선은 개조 전 도킹 주기의 운항보고로 맞춘 선박별 회귀 모형으로 정하고, 같은 운항 조건에서의 가상 소모량과 실제 소모량의 차이를 절감량으로 본다(Gold Standard, 2021)." |
| (d) ISO 19030 (Ships and marine technology — Measurement of changes in hull and propeller performance), 2016 | Part 2(Default method) 범위: 선체·프로펠러 성능 "변화"를 재고 기본 성능 지표를 계산하는 기본 방법. 고정피치 프로펠러로 추진하는 배수량형 상선에서 "같은 배를 시간에 따라 자기 자신과 비교"하는 데 적용 [문헌-요약(발췌) 9]. Gold Standard 문서의 설명: Part 2는 고빈도 자료(최소 15초에 1회)와 대수속력·전달동력이 필요, Part 3(대체 방법)은 24시간 단위 같은 저빈도 자료 허용 [문헌-직접 4]. 필터: 선상 풍속 측정으로 바람을 걸러내고 보정, 해수 온도 2°C 미만(결빙 조건) 제외, 파랑은 직접 측정·필터하지 않고 바람 필터로 간접 제거 [문헌-요약(발췌) 10]. 기본 필터의 수치 문턱(풍속, 수심, 타각 등)은 표준 본문이 유료여서 확인 못함. | 인용해도 되는 범위 [가정, 위 근거에서 도출]: 자료 수집 빈도, 필터링, 기준 조건으로의 보정이라는 "틀"과, noon report 자료에는 Part 3이 대응한다는 점. 인용하면 안 되는 범위: ISO 19030이 ESD의 연료 절감량 산정 표준이라는 서술. 이 표준의 대상은 선체·프로펠러 상태(오손, 코팅, 청소)이고 Part 2는 고정피치 프로펠러 선박으로 한정된다. 풍력 보조 추진의 성능 시험은 DNV-RP-0686(on/off 방식) [문헌-요약(발췌) 22]을 따로 인용한다. |

<p>표 1. 논문·방법론 인용 검증</p>

### 2.2 Gold Standard 방법론 3.4~4.1절 정리 [문헌-직접 4]

원문 PDF의 수식 기호는 텍스트 추출에서 깨졌다. 아래 식은 본문의 변수 설명과 단위로 복원한 것이며, 복원에 해석이 들어간 곳은 [가정]으로 표시하였다.

| 항목 | 내용 |
|---|---|
| 기준선 배출(식 1) | BE_y = Σ_i BFC_i,y × EF_i,y × BAU. BFC는 연료 종류 i의 기준선 연료 소모량(t), EF는 온실가스 배출계수(tCO2e/t fuel), BAU는 도킹 주기당 0.99 |
| 배출계수(식 2) | EF_i,y = NCV_i,y × EF_CO2,i,y (+ EF_CH4,LNG,y). NCV는 순발열량(GJ/t), EF_CO2는 tCO2/GJ. CH4 항은 LNG를 쓸 때만 넣는다. 덧셈 기호는 단위(tCO2e/t fuel)에서 복원 [가정]. NCV와 EF_CO2는 2006 IPCC 지침 기본값의 95% 신뢰구간 하한을 쓴다. LNG CH4는 1.28 gCO2e/g fuel(IMO 값 0.008265120 gCH4/g, GWP 25, 2015-10 기준 계산) |
| 기준선 연료 소모 모형(식 3, Basic Model) | 24시간 연료 소모량 FC를 평균 일일 속력 V의 함수로 두고 계수 a, n을 직전 도킹 주기 자료의 회귀로 구한다. 변수 설명에서 FC = a × V^n 형태로 복원 [가정]. Basic Model의 상세는 Gold Standard "Reducing Vessel Emissions Through the Use of Advanced Hull Coatings v2.0" 부록 A에 있고 이 문서에는 반복하지 않는다고 적혀 있다(부록 A 원문은 확인 못함) |
| 설명 변수 | 속력 하나. 식 3은 "average daily speed through water"(대수속력)라고 쓰지만, 모니터링 항목 REEM 5는 "average daily speed over the ground"(대지속력, 일일 항해 거리 ÷ 일일 항해 시간)로 정의한다. 문서 안에서 서로 다르다. 흘수·기상은 Basic Model의 설명 변수가 아니다 |
| 유효 범위 | 계수 a, n은 회귀에 쓴 속력 범위 안에서만 유효. 범위를 벗어난 날은 제외하고 크레딧을 주지 않는다 |
| 적합도 요건 | 속력-연료 곡선의 결정계수 R²가 0.8 초과. Basic Model이 아닌 모형은 Gold Standard의 사전 승인 필요 |
| 필터(제외 조건) | ① 보퍼트 6 초과일 ② 장거리 항해(noon 자료)에서 하루 항해 시간이 23시간 미만인 날 ③ 단거리 항해(항차 자료)는 ②를 적용하지 않고, 항차 중 보퍼트 6 초과 관측이 한 번이라도 있으면 그 항차를 제외. 제외된 날은 기준선·프로젝트 양쪽에서 똑같이 뺀다 |
| 기준선 연료 소모 합산(식 4) | BFC_y = Σ_k FC_k. k는 필터를 통과한 날 |
| BAU 개선율 | 도킹 주기당 1%. 근거: 개조 조치별 적용 비율 × 개선 잠재력의 합 1.45%에서 노후화(wear and tear) 0.5%를 빼고 반올림. 도킹 주기마다 직전 기준선에 다시 0.99를 곱한다(예: 100 → 99 → 다음 주기에 다시 1% 차감). 건선거의 통상 선체 청소 효과는 기준선 자료에 이미 들어 있다고 본다 |
| 추가 기준선 조정 | 2013-01-01 이후 건조선은 EEDI 요구치가 더 엄격하면 기준선을 EEDI 수준으로 낮춘다. 기항국 규제가 더 엄격하면 그 구간에 적용한다 |
| 프로젝트 배출(식 5, 6) | PE_y = Σ_i PFC_i,y × EF_i,y. PFC는 실제 연료 소모량. 추진용(항해) 연료만 포함하고 항만·조선 중 소모는 제외. 기준선과 같은 경계, 같은 날만 합산 |
| 누출(leakage) | 절감분으로 속력을 올리는 반동 효과를 누출로 본다. 유효 속력 범위를 넘는 날을 제외하는 방식으로 처리 |
| 감축량(식 7) | ER_y = BE_y − PE_y − LE_y. 선박별로 계산하고 여러 척이면 합산. 일 단위 계산을 통제 수단으로 권한다 |
| 불확도 처리 | 별도의 불확도 차감 계수는 읽은 범위(3.4~4.1절, 부속서 1 일부)에서 찾지 못했다. 보수성은 IPCC 하한값 사용, R² > 0.8, 필터, BAU 1% 차감, 유효 속력 범위 제한으로 확보한다. SGDL 모형(부속서 1)은 모형 제동마력을 시운전 값의 ±3% 안으로 맞추고, 해상 여유 15%·기관 여유 10%·프로펠러 여유 5%·축 효율 99%를 둔다 |
| 모니터링 항목(4.1절) | REEM 4 IMO 번호 / REEM 5 V 평균 일일 속력(노트, DD÷DT) / REEM 6 DD 일일 항해 거리(해리, AIS·GPS) / REEM 7·8 DT 일일 항해 시간(시간, GPS. 원문에 같은 항목이 두 번 실려 있음) / REEM 9 보퍼트 계급(관측) / REEM 10 BFC 기준선 연료 소모량(t, 유량계, 주기관 추진용만) / REEM 11 PFC 프로젝트 연료 소모량(t, 같음). 빈도는 모두 일 단위. QA/QC는 유량계 교정과 탱크 측심 대조 |
| 측정하지 않는 값(3.9절) | REEM 1 NCV, REEM 2 EF_CO2, REEM 3 EF_CH4,LNG |
| 조치별 개선 잠재력(표 5, 설문·문헌 기반) | 공기윤활 8%(적용 비율 2%), 전·후류 장치와 고효율 프로펠러 날개 3%(18%), 프로펠러 개조 2%(10%), 엔진 튜닝 0.5%(17%) |

<p>표 2. Gold Standard 방법론 핵심 식과 조건</p>

온체인 구현에 주는 함의 [가정]: 프로그램에 올릴 최소 입력은 선박별 (a, n, 유효 속력 하한·상한, R², 기준선 기간), 항해일별 (거리, 항해 시간, 보퍼트, 주기관 연료 소모량, 연료 등급)이다. 필터 통과 여부와 BAU 0.99 곱을 프로그램이 강제하면 방법론의 조건을 코드로 옮긴 것이 된다. 흘수 보정을 넣으려면 "Basic Model이 아닌 모형은 사전 승인 필요"라는 조건에 걸리므로, 데모에서는 Basic Model 그대로 두는 편이 인용이 깨끗하다.

### 2.3 계약·법령

| 인용 | 확인 결과 | 근거로 쓸 수 있는 문장 |
|---|---|---|
| (e) BIMCO Energy Saving Device Retrofit Addendum 2026 (2026-10-21 공지) | 공지문과 계약서 소개 페이지 전문 확인 [문헌-직접 6]. 명칭은 공지문 "Retrofit Addendum", 계약 목록 페이지 "Retrofitting Addendum"으로 표기가 섞여 있다. 용도: 정기용선 기간 중 ESD 설치. 배분 항목 5개: 설치 비용·경비·시간 / 유지·교정·수리 비용 / 연료 절감 / 설비가 만든 환경 속성(environmental attributes) / 기술 운용에서 생기는 성과 연동 경제적 편익. 성능 평가는 "선택형(optional) performance assessment regime"이며, 당사자가 Schedule II의 "Performance Assessment Protocol"에 기준선, 평가 방법, 편익 분배 방식을 정한다. 기술 요건을 계약 본문에 넣지 않으려는 설계다. 환경 속성 조항은 특정 제도를 열거하지 않고 "rights, credits, allowances, certificates and similar benefits"를 당사자가 배분하게 한다. 기술 중립. 소위원회: Stena Rederi(위원장), Pacific Basin, Costamare, Chevron, Cargill, NorthStandard P&I. 조항 본문, Schedule II 서식, 해설서(explanatory notes)는 회원 전용이어서 확인 못함. | "BIMCO 부속서(2026)는 비용, 연료 절감, 환경 속성의 배분과 성능 평가 방법을 당사자가 Schedule II 'Performance Assessment Protocol'에 정하게 한다. 프로토콜의 내용은 비워 두었다." "ALPHA는 이 Schedule II에 적을 기준선·평가 방법·분배 비율을 실행하는 계층이다"는 [가정]으로 쓸 수 있다. BIMCO는 "split incentive"라는 말을 쓰지 않고 "misalignment of commercial interests"라고 쓴다. |
| (f-1) BIMCO ETS – Emission Trading Scheme Allowances Clause for Time Charter Parties 2022 (ETSA) | 조항 본문 발췌 확인 [문헌-요약(발췌) 7]. 원칙: 정기용선에서 연료를 공급하고 값을 치르는 쪽이 배출권도 공급하고 값을 치른다. (b) 선주가 배출량을 모니터링·보고하고 독립 검증을 받는다. (c)(i) "the Charterers shall provide and pay for the Emission Allowances". 선주가 매월 첫 7일 안에 전월분 수량과 산정 근거·자료를 통지하고, 용선자는 통지 후 7일 안에 선주 지정 계좌로 배출권을 이전한다. 반선 14일 전 최종월 추정 통지와 사후 정산. (c)(iv) off-hire 기간분은 용선자가 상계 또는 반환 요구. (d) 미이전 시 선주는 5일 통지 후 이행 정지 가능, 그동안 on-hire 유지. | "정기용선에서는 연료와 배출권을 모두 용선자가 부담한다(BIMCO ETSA 2022). 선주가 월별 배출량과 산정 근거를 통지하면 용선자가 배출권을 이전한다." |
| (f-2) EU ETS 지침(2003/87/EC, 개정 지침 (EU) 2023/959) 3gc조 | 전문 확인 [문헌-직접 8]. "연료 구매나 선박 운항, 또는 둘 다에 대한 최종 책임을 계약상 해운회사가 아닌 다른 주체가 지는 경우, 해운회사는 배출권 제출에서 생긴 비용을 그 주체로부터 상환받을 권리가 있다"는 조치를 회원국이 마련해야 한다. "선박 운항"은 화물, 항로, 속력을 정하는 것을 뜻한다. 배출권 제출 의무자는 계속 해운회사다. 전문(recital) 32는 탄소 비용이 운항 주체에게 전가되지 않으면 운항 효율 조치의 유인이 약하다고 설명한다. | "배출권 제출 의무는 해운회사(선주 또는 ISM 관리회사)에 있지만, 연료를 사거나 항로·속력을 정하는 자에게 그 비용을 청구할 권리를 EU ETS 지침 3gc조가 보장한다." |

<p>표 3. 계약·법령 인용 검증</p>

## 3. 상수·서식 표

### 3.1 EU MRV 항차별 모니터링 항목과 noon report 항목

| 구분 | 공식 명칭(원문) | 단위·규칙 | 근거 |
|---|---|---|---|
| 항차 식별 | port of departure and port of arrival including the date and hour of departure and arrival | 접안지 출발·도착 일시, GMT/UTC | 규정 (EU) 2015/757 9조 1항 (a), 부속서 II A.1(a) [문헌-직접 5] |
| 연료 | amount and emission factor for each type of fuel consumed in total | 연료 종류별 t, 배출계수 | 9조 1항 (b) [문헌-직접 5] |
| 배출 | greenhouse gas emitted (개정 전 CO2 emitted) | t | 9조 1항 (c) [문헌-직접 5] |
| 거리 | distance travelled | 해리. 최단 항로 거리(보수적 보정 계수 적용) 또는 실제 항해 거리 중 모니터링 계획에 정한 것 | 9조 1항 (d), 부속서 II A.1(b) [문헌-직접 5] |
| 시간 | time spent at sea | 시간. 출발·도착 정보로 계산하고 묘박(anchoring)은 제외 | 9조 1항 (e), 부속서 II A.1(a) [문헌-직접 5] |
| 화물 | cargo carried | 벌크선·탱커 등은 t 또는 m³, 컨테이너선은 화물 총중량 t(없으면 TEU × 기본 중량), 여객선은 여객 수 | 9조 1항 (f), 부속서 II A.1(d)~(g) [문헌-직접 5] |
| 수송량 | transport work | 거리 × 화물량 | 9조 1항 (g), 부속서 II A.1(c) [문헌-직접 5] |
| 연간 값 | 항차별 값의 합산 | - | 부속서 II B [문헌-직접 5] |
| noon report 표준 | Smart Maritime Network "Standardised Vessel Dataset(SVD) for Noon Reporting & Emissions Reporting" v2.0(2025-05). IMO Compendium 데이터 번호와 ISO 19848 식별자를 붙인 공개 항목 목록. IMO Compendium 약 850개 항목 중 200개 이상이 noon·배출 보고 관련 | Excel·XML 서식, 공개 라이브러리 제공 | [문헌-요약(발췌) 23]. 개별 항목명 목록은 내려받지 않아 확인 못함 |
| noon report에서 방법론이 쓰는 항목 | 일일 항해 거리, 일일 항해 시간, 평균 속력, 보퍼트 계급, 주기관 연료 소모량(연료 종류별) | 일 단위 | Gold Standard REEM 5~11 [문헌-직접 4] |

<p>표 4. 운항 데이터 항목</p>

noon report는 법정 서식이 아니라 선사별 양식이다 [가정]. 데모 화면에는 "EU MRV 9조 항목"과 "Gold Standard REEM 항목"을 나란히 적고, 항목명은 SVD를 따른다고 적는 것이 정확하다.

### 3.2 배출계수 (EU MRV, 규정 (EU) 2015/757 부속서 I, 위임규정 (EU) 2023/2776으로 개정) [문헌-직접 5]

| 연료(EU MRV 구분) | CO2 배출계수 (tCO2/t fuel) | CH4 (g/g) | N2O (g/g) | 비고 |
|---|---|---|---|---|
| HFO, ISO 8217 RME~RMK 등급 | 3.114 | 0.00005 | 0.00018 | |
| LFO, ISO 8217 RMA~RMD 등급 | 3.151 | 0.00005 | 0.00018 | |
| MDO/MGO, ISO 8217 DMX~DMB 등급 | 3.206 | 0.00005 | 0.00018 | |
| LNG | 2.750 | 0 | 0.00011 | 메탄 슬립: LNG Otto(이중연료 중속) 3.1%(연료 질량 대비). 다른 기관 유형 값은 확인 못함 |

<p>표 5. EU MRV 기본 배출계수</p>

- CH4·N2O 열의 배치는 원문 표의 열 순서(3열 CO2, 4열 CH4, 5열 N2O, 6열 슬립)에서 읽었다. 열 머리글 문구는 추출본에서 일부 유실되어 FuelEU 부속서 II의 같은 표 구조에 비추어 해석하였다 [가정].
- VLSFO: EU MRV 구분에 없다. 실제 공급 등급이 RMA~RMD이면 3.151, RME~RMK(예: RMG 380)이면 3.114를 쓴다. 어느 쪽이 일반적인지는 확인 못함. Metzger(2021)는 VLSFO에 3.188을 썼다(Comer & Osipova 2021 인용) [문헌-직접 3]. 데모 기본값은 벙커 인도서(BDN)의 등급을 입력받아 정하게 하고, 미입력 시 보수적으로 3.114(절감량이 작게 나오는 쪽)를 쓰는 설계를 권한다 [가정].
- CO2 환산용 지구온난화지수(CH4, N2O)의 EU MRV 적용 값은 확인 못함.
- 검산: HMM Algeciras 2025년 공개값 CO2 26,122t ÷ 연료 8,387t = 3.1146 [계산]. HFO 계수 3.114와 맞는다.

### 3.3 EU ETS 해운 적용 범위, 가격, 환율

| 항목 | 값 | 단위 | 근거 |
|---|---|---|---|
| 역내 항차(회원국 항 → 회원국 항) | 100 | 배출량의 % | 지침 2003/87/EC 3ga조 1항 [문헌-직접 8] |
| 역외 항차(회원국 항 ↔ 역외 항, 양방향) | 50 | % | 같음 |
| 회원국 기항지 안(정박 중) | 100 | % | 같음 |
| 단계 도입 | 2024년 배출분 40, 2025년 70, 2026년 이후 100 | 검증 배출량의 % | 3gb조 [문헌-직접 8] |
| 대상 선박 | 총톤수 5,000 이상(화물·여객 운송). 5,000 미만 400 이상 선박의 편입은 집행위 보고서 검토 대상 | GT | 지침 전문 30, 검토 조항 [문헌-직접 8]. 해양작업선(offshore)은 2027년부터 편입 [문헌-직접 16, 2차 자료] |
| 온실가스 | CO2. CH4·N2O는 2024년부터 EU MRV에, 2026년부터 EU ETS에 포함 | - | 지침 전문 [문헌-직접 8] |
| 제출 의무자 | 해운회사(shipping company). 계약상 연료 구매·운항 결정자에게 상환 청구 가능 | - | 3gb조, 3gc조 [문헌-직접 8] |
| 인근 컨테이너 환적항 예외 | 집행위가 목록을 정해 2년마다 갱신(3ga조 2항). 목록 내용과 300해리 요건 등 세부는 확인 못함 | - | [문헌-직접 8] |
| EUA 가격 | 84.01 (2026-12-04 정산가). 전일 대비 −1.33. 최근 30일 저가 81.18, 고가 90.29 | 유로/tCO2 | Purely Energy 가격 페이지, 2026-12-07 16:45 GMT 갱신 [문헌-직접 11]. 원 자료(ICE 선물 정산가)는 직접 확인 못함 |
| EUA 가격 보조 | OPIS 평가 2026-12월물 81.215(주간 −8.7%), 6개월 전망 75~90 | 유로/t | [문헌-요약(요약) 12] |
| 유로-원 환율 | 1,425.78 (2026-12-07 매매기준율, 서울외국환중개). ECB 기준 2026-12-04 1,425.57 | 원/유로 | [문헌-요약(요약) 24]. 서울외국환중개 페이지는 열었으나 표가 렌더링되지 않아 값은 직접 확인 못함 |
| 달러-원 환율 | 1,326.20 (2026-12-02) | 원/달러 | [문헌-요약(요약) 24] |
| VLSFO 가격(싱가포르) | 2026-11 월평균 848, 2026-12 월중 평균(12-04까지) 801, 2026-10 월평균 926. 12-04 하루 29달러 하락 | 달러/t | ENGINE "East of Suez Market Update 4 Dec" [문헌-직접 14] |
| HSFO 가격(싱가포르) | 2026-11 월평균 665, 12월 월중 평균 606. Hi5 스프레드 202 | 달러/t | [문헌-직접 14] |
| 부산 VLSFO 가격 | 확인 못함 | - | - |
| FuelEU 풍력 보상 계수 | 있음. f_wind = 0.99(P_Wind/P_Prop 0.05), 0.97(0.10), 0.95(0.15 이상). 선박의 연간 GHG 집약도에 곱하는 계수. P_Wind는 MEPC.1/Circ.896에 따른 풍력 보조 추진 장치의 유효 동력, P_Prop는 추진 동력(P_ME) | 무차원 | 규정 (EU) 2023/1805 부속서 I [문헌-직접 15] |
| EU MRV 2025 등록 총량 | 17,386척, CO2 1억 5,160만 t, EU ETS 대상분 8,860만 t. 벌크선 4,847척 1,450만 t(척당 중앙값 2,401t), 컨테이너선 2,375척 5,160만 t(중앙값 15,129t) | t CO2 | CarbonKeel이 THETIS-MRV 2025년 공개본(v67)을 집계 [문헌-직접 16, 2차 자료] |

<p>표 6. EU ETS·가격·환율 상수</p>

항차 정의에 대한 주의 [가정]: EU MRV의 항차는 기항지(port of call) 사이 구간이다. 부산에서 로테르담까지 중간 기항 없이 가는 벌크선은 전 구간이 50% 대상이지만, 중간에 화물 작업 기항이 있으면 마지막 역외 기항지부터 EU 항까지만 대상이 된다. 컨테이너선에는 환적항 예외 규정도 걸린다. 따라서 데모의 "부산-로테르담" 예시는 직항 벌크선에 한정된다. 기항지 정의 조문은 이번에 열지 않았다.

예시 산정(데모 검산용) [계산, 입력 일부 가정]:

| 단계 | 식 | 값 |
|---|---|---|
| 항해 일수 | 10,878해리 ÷ (14노트 × 24시간) | 32.4일 [문헌-요약(발췌) 19] |
| 기준선 연료 | 30 t/일 × 32.4일 (일 소모량 30t은 [가정]) | 972 t |
| 절감 연료 | 972 × 8% (8%는 로터세일 실증값 8.2%에 근거한 [가정]) | 77.8 t |
| CO2 감축 | 77.8 × 3.151 (LFO 등급 가정) | 245 t |
| EU ETS 대상분 | 245 × 50% × 100%(2026년) | 122.5 EUA |
| 배출권 절감액 | 122.5 × 84.01유로 | 약 10,290유로 = 약 1,467만 원 (× 1,425.78) |
| 연료비 절감액 | 77.8 × 801달러 | 약 62,300달러 = 약 8,260만 원 (× 1,326.20) |
| 비율 | 8,260 ÷ 1,467 | 연료비 절감이 배출권 절감의 약 5.6배 |

<p>표 7. 부산-로테르담 직항 편도 예시 산정</p>

## 4. 설비별 실측 절감률·투자비 표

| 설비 | 절감률(조건) | 검증 주체 | 투자비·회수 기간 | 표시 |
|---|---|---|---|---|
| 로터세일 | 8.2% 연료 절감(약 1,400 tCO2). LR2 탱커 Maersk Pelican, Norsepower 로터세일 2기(높이 30m), 2018-09-01~2019-09-01의 1년 누계. 개조 전 실선 계측과 계산으로 정한 기준선과 비교 | Lloyd's Register Ship Performance Group이 성능 자료를 분석·검증. 참여: Maersk Tankers, ETI, Shell | Norsepower 대표 발언: 실린더 2~3기 설치 총 100만~200만 유로, 회수 3~8년(2019). 100만~400만 유로, 회수 3~9년(2022). Anemoi: 기당 60만~120만 달러, 설치비 별도(2026-09 보도). Metzger(2021) 가정: 2기 200만 달러 | 절감률 [문헌-요약(발췌) 13], 투자비 [문헌-요약(발췌) 17], Metzger [문헌-직접 3] |
| 로터세일(국내) | 팬오션 VLOC "SEA ZHOUSHAN", 로터세일 5기(높이 24m, 지름 4m), 2021-05 도입. "6~8% 연료 절감 기대"(기대치이며 실측 공표값 아님). 실측 결과는 확인 못함 | 팬오션·포스에스엠·한국선급이 2021-05-06 효율 분석 공동 협약 | 확인 못함 | [문헌-요약(발췌) 18] |
| 로터세일(국내 제조) | HD한국조선해양 Hi-Rotor: 5~8% net power saving(제조사 주장). 한국선급 기본 인증, LR 설계 승인 | 인증은 설계 단계. 실선 검증값은 확인 못함 | 확인 못함 | [문헌-요약(발췌) 18] |
| 공기윤활 | 순 절감 4.3%(공선)·3.8%(만선), 40,000dwt 화학제품운반선 Amalienborg 해상 시운전. 11개월 운항 자료에서 4% 초과. 크루즈선 Diamond Princess(115,906GT): 설계 운항 속력에서 순 효율 개선 5% 초과 | Amalienborg: LR과 HSVA가 독립 검증(Shell 후원). Diamond Princess: LR 검증 | Silverstream 대표 발언(2022-07): 소형선 약 80만 유로, 대형선 최대 200만 유로. 운항이 많은 선박은 회수 1.5~2년(당시 고유가 기준). 크루즈선 회수 3~4년(2025-09 회사 글). 제조사 주장 범위는 순 5~10% | [문헌-요약(발췌) 21] |
| PBCF | 축마력 약 3.7% 감소(14.5노트 3.8%, 15.5노트 3.5%), Teekay 아프라막스 탱커, 장착 전후 실선 시험(공선). 모형시험 약 3.5%와 일치. 60척 이상 분석에서는 2~10% 산포, 평균 약 5%(제조사 계열 분석) | 논문(SMP'11)의 실선 시험. 저자는 다른 사례의 큰 값에는 입거 후 선체 상태 개선 효과가 섞였을 수 있다고 지적 | 투자비 확인 못함 | [문헌-요약(발췌) 25] |
| PBCF·덕트(국내 논문) | 34k 벌크선 동형 3척 시운전 비교(공선): PBCF 장착선 연료 2.4% 절감(25.4 → 24.8 t/일), Schneekluth 덕트 장착선 10% 절감. 선박 1척씩의 자매선 비교이므로 일반화에 주의 | 한국마린엔지니어링학회지 2015 논문 | 확인 못함 | [문헌-요약(발췌) 25] |
| 프로펠러 전류 덕트(Mewis Duct) | 모형시험 평균 동력 감소 6.3%(설계 흘수, 2014년 시험 9건: 2.3~8.6%). 실선 검증값은 확인 못함 | 수조 시험 기관(HSVA, KRISO, SSPA 등). 실선·제3자 검증 아님 | 확인 못함 | [문헌-요약(발췌) 25] |
| 축발전기(PTO) | 총 배출 저감 잠재력 1~5%(IMO GreenVoyage2050 기술 설명). 장거리 VLCC에서 전체 연료 "약 5%" 절감(DNV GL Korea 담당자 발언, 2021). 원리: 2행정 주기관의 연료소비율이 4행정 보조기관보다 낮음 | 실선·제3자 검증값은 확인 못함. 초기 구상의 "3~4%"는 원문 확인 못함 | 확인 못함 | [문헌-요약(발췌) 26] |
| 참고: 설비 일반 | 에너지 효율 기술(EET) 설치비는 통상 300만~500만 달러. 선박 저당 대출로 다루기에는 작아 무담보 금융이 필요 | GCMD | - | [문헌-요약(발췌) 20] |

<p>표 8. 설비별 절감률과 투자비</p>

데모 값 권고 [가정]: 로터세일 8%(실증 8.2% 근거), 공기윤활 4%(실선 순 절감 4.3%·3.8% 근거)로 두면 선급이 검증한 사례에 근거한 값이 된다. 13%(Metzger 가정)나 제조사 상한(공기윤활 10%)은 검증된 근거가 없어 쓰지 않는다.

## 5. 부산 실명 연결 표

| 기관 | 확인된 사실 | 표시 |
|---|---|---|
| 한국선급(KR) | 본사 주소: 부산광역시 강서구 명지오션시티9로 36(우 46762). EU MRV 검증기관: 독일 인정기구 DAkkS 인정(인정번호 D-VS-20824-01-00은 2차 자료), 영국 UKAS 인정도 보유. 검증 범위는 모니터링 계획 평가와 배출 보고서 검증, 모니터링 방법 4종(BDN·주기적 재고 조사, 탱크 모니터링, 유량계, 직접 측정) 전부. KR은 2024-08 자사 소식지에서 "DAkkS가 공식 인정한 유일한 EU MRV 검증기관"이라고 표현(범위·시점은 KR 주장) | [문헌-요약(발췌) 27] |
| 한국선급의 절감 검증 이력 | 2023-03-14 아비커스·팬오션·포스에스엠·한국조선해양과 자율운항 시스템의 연료·온실가스 절감 실선 검증 공동연구 MOU. 2021-05 팬오션·포스에스엠과 로터세일 효율 분석 협약. ESD 절감 검증 상용 서비스의 유무는 확인 못함 | [문헌-요약(발췌) 18] |
| 디섹(DSEC) | 주소: 부산광역시 중구 충장대로13번길 67 디섹빌딩. Eco Retrofit 사업: LNG 연료공급시스템, SOx 스크러버, BWMS 개조의 타당성 검토·설계·자재·설치·검사. ESD(로터세일·공기윤활 등) 개조 실적은 해당 페이지에 없음 | [문헌-요약(발췌) 28] |
| 파나시아 | 계열 PANASIA E&S가 BWTS 개조 엔지니어링 수행(자사 안내서). 본사 소재지와 ESD 관련 사업은 확인 못함 | [문헌-요약(발췌) 28] |
| 팬오션 | 국내 외항선 최초 로터세일 도입(2021). 부산 사무소 보유(ESG 보고서의 보고 범위). 2025년 온실가스 총배출량 3,316,192 tCO2e, 원단위 5.79 gCO2/ton-mile. 본사 소재지는 확인 못함 | [문헌-요약(발췌) 18, 29] |
| 포스에스엠 | 팬오션 종속회사(선박관리). 100척 이상 실시간 운항 자료 기반 플랫폼 운영(회사 발언). 부산 소재 여부는 확인 못함 | [문헌-요약(발췌) 18, 29] |
| 한국해양진흥공사(KOBC) | "친환경 설비 개량 이차보전·특별보증": 정부(해양수산부)가 이자의 2%를 보전하고 공사가 특별보증 제공. 대상은 외항화물운송사업자 중 공사 신용등급 B- 이상. 대출은 설치자금의 80% 이내(자부담 20% 이상), 보증 비율 100% 이내, 보증 기간 6년(1년 거치, 5년 원금 균등 분할), 보증료율 1.3~1.7%. 대상 선박은 자사선(BBCHP 포함)과 대출 기간 이상 계약된 BBC 용선. 사업 총규모·연도별 예산·지원 실적은 확인 못함. 대상 설비 목록(각주 *)도 확인 못함 | [문헌-요약(발췌) 30] |
| 해양수산부 공고 | "2025년 친환경 설비 개량 이차보전사업 추가 공고"(공고 제2025-1161호, 2025-11-13, 해운정책과). 2026년 공고 여부·규모는 확인 못함 | [문헌-요약(발췌) 30] |
| 부산-로테르담 거리 | 수에즈 경유 10,878해리(20,147km), 14노트로 32.4일. 다른 계산기는 10,876해리, 10,922해리. 희망봉 경유 14,189해리(3,311해리 추가) | [문헌-요약(발췌) 19] |
| 마리나체인 소재지, 부산 소재 선사·선박관리사 수 | 확인 못함 | - |

<p>표 9. 부산 실명 연결</p>

KOBC 조건과의 관계 [가정]: KOBC 프로그램은 "선주가 빌려서 설치"하는 구조이고 자부담 20%와 6년 상환이 붙는다. ALPHA의 절감수익 분배는 이 대출의 상환 재원을 용선자 지급분으로 연결하는 보완재로 설명할 수 있다. 정기용선 중인 선박(선주가 연료비 절감을 직접 얻지 못하는 선박)의 상환 재원 문제를 푸는 위치다.

## 6. 공개 선박별 배출 자료 확인 결과

- 공개 여부: 공개된다. EU MRV 규정 21조에 따라 검증된 선박별 연간 값을 EMSA가 THETIS-MRV 공개 화면에 게시한다. 값은 선박별 연간 CO2 배출량, 연료 소모량, 항해 거리, 해상 체류 시간, 정박 중 배출 등이다. 2024년 보고분부터 CH4, N2O, EU ETS 대상분도 실린다 [문헌-요약(발췌) 31, 문헌-직접 16].
- 내려받는 방법: https://mrv.emsa.europa.eu/#public/emission-report 에서 보고 연도를 골라 Excel로 내려받는다. 2차 자료가 밝힌 파일명은 thetis_mrv_2025_v67.xlsx(시트 "2025 Full ERs", "2025 Partial ERs"), thetis_mrv_2024_v228.xlsx다. 2025년 공개본은 전체 연도 보고 17,386건, 부분 연도 보고 1,533건이다 [문헌-직접 16]. 유럽 공공데이터 포털(data.europa.eu, "CO2 emissions data from maritime transport")에도 같은 진입점이 있다 [문헌-요약(발췌) 31]. 이번 조사에서는 원본 Excel을 내려받지 않았다. 공개 화면은 자바스크립트 앱이어서 텍스트로 열리지 않았다.
- 실제 값(2차 가공 사이트 경유, 원본 Excel과 대조하지 않음):

| 선박 | IMO 번호 | 보고 연도 | CO2 (t) | 연료 (t) | 거리 (해리) | 해상 시간 (h) | 출처 |
|---|---|---|---|---|---|---|---|
| HMM Algeciras (컨테이너선, 23,964TEU, 228,283GT, 2020년 건조) | 9863297 | 2025 | 26,122 | 8,387 | 29,743 | 3,665 | Seadex, TonneMiles [문헌-요약(발췌) 32] |
| 같음 | 같음 | 2024 | 43,000 | 13,806 | 확인 못함 | 4,076 | Seadex [문헌-요약(발췌) 32] |
| 같음 | 같음 | 2023 | 44,968 | 14,438 | 확인 못함 | 3,480 | 같음 |

<p>표 10. 한국 선사 선박의 EU MRV 공개값</p>

- 파생값 [계산]: 2025년 해리당 연료 8,387 ÷ 29,743 = 0.282 t/해리(282 kg/해리), 해리당 CO2 878.3 kg(사이트 표기와 일치). 정박 중 배출이 전체의 4%, 연중 해상 비율 42%로 표기된다 [문헌-요약(발췌) 32]. 거리 ÷ 해상 시간 = 8.1노트로 초대형 컨테이너선의 통상 속력보다 낮게 나온다. Seadex는 이 선박을 "EU MRV 자료의 이상치"로 표시한다. 이 선박의 값을 속력-연료 곡선의 근거로 쓰지 말고 연간 규모의 감을 잡는 데만 쓴다.
- EU MRV 값은 EU 관련 항차만의 합이다. 선박의 연간 전 세계 운항 값이 아니다 [가정, 규정 9조의 대상 항차 정의에서 도출].
- HMM 선대: EU MRV 보고 43척, 2025년 CO2 합 0.83 Mt. 최대는 HMM Oslo(IMO 9868326) 41,929t [문헌-요약(발췌) 32].
- 한국 관련 벌크선의 선박별 값은 확인 못함. 대신 2025년 벌크선 척당 CO2 중앙값 2,401t(EU 관련 항차분)을 모의 데이터의 규모 기준으로 쓸 수 있다 [문헌-직접 16]. 선박별 조회는 TonneMiles(22,271척 선박 페이지)나 CarbonKeel 조회 화면에서 선명·IMO 번호로 가능하다 [문헌-요약(발췌) 32, 문헌-직접 16].

## 7. 유사 서비스 비교

| 서비스·사례 | 하는 일(공개 범위) | ALPHA와의 차이 [가정] | 표시 |
|---|---|---|---|
| MarinaNet(마리나체인) | 운항 문서(CSV, XLSX, PDF, 이미지)에서 AI로 자료를 추출·정제. IMO DCS 연료 자료 집계·보고서, CII 등급 계산, EU ETS·MRV(기항 자료로 EUA 수량 계산, MRV 보고서 자동 생성), FuelEU GHG 집약도 추적과 뱅킹·풀링. "KOLAS 검증 FuelEU 산정, 정확도 99.86%"(회사 표기). 웹 대시보드 | 규제 준수용 산정·보고 도구다. ESD 개조 전후 기준선 대비 절감량 산정, 당사자 간 절감액 분배, 투자자 정산 기능은 공개 페이지 발췌에서 확인되지 않았다. ALPHA의 데이터 제공자(오라클 입력) 자리에 들어간다 | [문헌-요약(발췌) 33] |
| GCMD FEET (Fund for Energy Efficiency Technologies) | 2025-11-20 약정 3,500만 달러로 마감. "pay-as-you-save 상환 방식을 쓰는 세계 첫 선박 개조 펀드"(주최 측 표현). 설비·설치·센서 비용의 최대 100%를 무담보 리스로 제공하고, 선주는 검증된 연료·규제 절감액에 연동해 상환, 리스 종료 시 명목 금액으로 소유권 이전. 운용 AIM Horizon Investments(싱가포르), GCMD가 촉매 지분과 탈탄소 자문, 일본정책투자은행(DBJ) 우선지분, DBS·ING 선순위 대출(원칙 합의). 절감량은 고빈도 센서와 on-off 시험 방법론으로 산정하고 독립 제3자가 검토·검증. 2030년까지 5억 달러, 약 200척 목표 | 구조가 가장 가깝다. 차이는 (1) FEET는 기관·적격 투자자 대상 사모 펀드이고 정산·검증 내역이 공개 원장에 남지 않는다, (2) 고빈도 센서 설치를 전제로 한다(ALPHA 데모는 noon report·EU MRV 자료 기반), (3) 한국 증권 제도·부산 사업자와의 연결이 없다. "해외에서 검증된 금융 구조를 한국 토큰증권 제도와 공개 검증 계층으로 옮긴다"는 서술의 근거로 쓸 수 있다 | [문헌-요약(발췌) 20] |
| Lloyd's Register Independent performance verification | ESD 선정 연구, ESD 공급사 독립 검토, 모형 기반 성능 평가, 해상 시운전 프로토콜 수립·계측·분석을 통한 ESD 성능 평가, 모형시험·시운전 입회. Silverstream 공기윤활과 Norsepower 로터세일의 독립 검증 수행 | 선급의 검증은 건별 자문 용역이다. 결과가 분배 실행과 연결되지 않는다. ALPHA에서는 검증기관 서명자 역할 | [문헌-요약(발췌) 22, 13, 21] |
| DNV WAPS 자문, DNV-RP-0686 | 풍력 보조 추진 설치 후 성능 검증(선상 계측, 운항 자료 분석, 시운전). 2025-03 성능 시험 권고 실무(RP) 공개 의견 수렴: 비슷한 운항·환경 조건에서 장치를 켜고 끄는 on/off 방식 + 독립 제3자 검증. 확정본 발행 여부는 확인 못함 | 로터세일 절감 검증 방법의 인용 근거. noon report 회귀 방식(Gold Standard)보다 정밀하나 센서와 시험 운용이 필요 | [문헌-요약(발췌) 22] |
| MMMCZCS "Energy efficiency technology benefit-tracking procedures" | 머스크 맥키니 몰러 센터가 낸 에너지 효율 기술 편익 추적 절차 문서(research/sources/eet-benefit-tracking.txt에 앞부분 보관). 이번 조사에서는 본문을 읽지 않았다 | Schedule II 프로토콜의 내용 후보. 재확인 대상 | 확인 못함(본문 미독) |
| Gold Standard 방법론 | 개조 효율 조치의 탄소 크레딧 산정(2절) | 크레딧 발행용이다. 당사자 간 현금 정산용이 아니다. ALPHA는 산정식만 빌린다 | [문헌-직접 4] |
| Carbon3(해운 인세팅) | 연료 전환, 풍력 보조, 효율 개조의 감축량을 검증인이 확인하고 기록해 선주·화주·대주가 몫만큼 주장하게 하는 book and claim 서비스. 개조는 연료 계량과 개조 전 기준선 비교로 산정 | Scope 3 감축 주장(인세트) 배분이 목적이고 연료비·배출권 절감액의 현금 분배가 아니다. 블록체인 사용 여부는 발췌에서 확인 못함 | [문헌-요약(발췌) 34] |
| 블록체인으로 해운 연료·탄소 절감을 정산하는 선례 | 이번 조사(검색 1회)에서 ESD 절감액을 온체인으로 검증·분배하는 가동 사례는 찾지 못했다. "선례가 없다"고 단정할 근거는 아니다 | "조사 범위에서 확인되지 않음"으로만 적을 수 있다 | 확인 못함 |
| DB증권·마리나체인 부산 탄소감축 STO 실증 | 2026-05 실증 착수가 보도됐다. 설비 절감량의 검증·분배 방식은 공개 자료에서 확인하지 못했다 | 같은 자산군을 다룬다. ALPHA는 검증·분배 계층만 만든다 | 확인 못함 |

<p>표 11. 유사 서비스·선례 비교</p>

## 8. 출처 목록

확인일은 모두 2026-12-08이다. "보관"은 research/sources/ 안의 파일명이다(원문 사본은 저장소에 넣지 않았다).

| 번호 | 문서 | URL | 보관·비고 |
|---|---|---|---|
| 1 | Rehmatulla & Smith (2020), Energy Policy | https://doi.org/10.1016/j.enpol.2020.111721 | s-rehmatulla.txt. 초록과 본문 발췌만 확인 |
| 2 | Schinas & Metzger (2019), Transportation Research Part D / 저자 요약(Kudos) | https://doi.org/10.1016/j.trd.2019.01.018 , https://www.growkudos.com/publications/10.1016%252Fj.trd.2019.01.018/reader | s-schinas.txt. 서지와 저자 요약만 확인 |
| 3 | Metzger (2021), WMU Journal of Maritime Affairs 21(1):3–23 | https://pmc.ncbi.nlm.nih.gov/articles/PMC8696244/ | metzger-2021-mbm-pays.txt. 전문 |
| 4 | Gold Standard, Methodology for Retrofit Energy Efficiency Measures in Shipping v2.0 (2021-11-13) | https://globalgoals.goldstandard.org/standards/422_V2.0_TC_EE_Shipping_Retrofit-Energy-Efficiency-Measures-in-Shipping.pdf | goldstandard-retrofit-shipping-full.txt. 전문(수식 기호 유실) |
| 5 | 규정 (EU) 2015/757(EU MRV) 통합본 2024-01-01, 위임규정 (EU) 2023/2776 | https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02015R0757-20240101 , https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32023R2776 | eu-mrv-2015-757-consolidated.txt, eu-mrv-delegated-2023-2776.txt. 2024-01-01 이후 개정 반영 여부는 확인 못함 |
| 6 | BIMCO ESD Retrofit Addendum 2026 공지(2026-10-21), 계약 소개 페이지 | https://www.bimco.org/news-insights/bimco-news/2026/10/21-retrofit-addendum/ , https://www.bimco.org/contractual-affairs/bimco-contracts/contracts/energy-saving-device-retrofitting-addendum-2026/ | bimco-esd-addendum-2026.txt. 조항 본문·해설서는 회원 전용 |
| 7 | BIMCO ETS – Emission Trading Scheme Allowances Clause for Time Charter Parties 2022 | https://www.bimco.org/contractual-affairs/bimco-clauses/current-clauses/etsa_clause/ | bimco-etsa-2022.txt. 조항 발췌 |
| 8 | 지침 (EU) 2023/959 (지침 2003/87/EC 개정, 3ga·3gb·3gc조) | https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32023L0959 | ets-directive-2023-959.txt. 전문 |
| 9 | ISO 19030-2:2016 개요 | https://www.iso.org/standard/63775.html | s-iso.txt. 표준 본문은 유료 |
| 10 | Søyland & Oftedal, "ISO 19030 – Motivation, Scope and Development", HullPIC 2016 | https://www.nordicenergy.org/app/uploads/2016/04/S%C3%B8yland-oftedal-paper_HullPIC2016.pdf | s-iso.txt. 발췌 |
| 11 | Purely Energy, EU ETS Carbon Allowance Prices | https://www.purelyenergy.co.uk/tools/carbon/eu-ets | 2026-12-04 정산가. 2차 게시 |
| 12 | OPIS, "EUAs Seen Range-Bound at €75–€90/mt for Six Months" | https://www.opis.com/resources/energy-market-news-from-opis/euas-seen-range-bound-at-e75-e90-mt-for-six-months-downside-risk-dominates-lewis/ | 검색 요약만 |
| 13 | Norsepower, "Rotor Sails Confirmed Savings Of 8.2% Fuel…Maersk Pelican" / Seatrade Maritime 보도 | https://www.norsepower.com/post/norsepower-rotor-sails-confirmed-savings-of-8-2-fuel-and-associated-co2-in-maersk-pelican-project/ , https://www.seatrade-maritime.com/alternative-fuels/maersk-tankers-to-continue-using-rotor-sails-after-8-2-fuel-savings-from-trial | s-norse.txt |
| 14 | ENGINE, "East of Suez Market Update 4 Dec" (2026-12-04) | https://www.engine.online/news/east-of-suez-market-update-4-dec-850b | 전문 열람 |
| 15 | 규정 (EU) 2023/1805 (FuelEU Maritime) 부속서 I | https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32023R1805 | fueleu-2023-1805.txt. 전문 |
| 16 | CarbonKeel, "EU MRV 2025: ship emissions and EU ETS cost by ship type"(2026-11-01), 선박 조회 안내 | https://carbonkeel.com/eu-mrv-emissions-data , https://carbonkeel.com/ship-emissions-lookup | THETIS-MRV 공개본의 2차 집계 |
| 17 | 로터세일 비용: CDE Almería(2019), Milken Institute Review(2022), Forbes España(2026-09-03), GeoGarage(2021) | https://www.cde.ual.es/en/mechanical-sails-can-help-decarbonise-the-oceans/ , https://www.milkenreview.org/articles/back-to-the-future-with-sailing-ships , https://forbes.es/en/nautik-magazine/1010537/maersk-will-install-its-first-rotor-sail-on-a-container-ship-in-2027/ | s-rotorcost.txt. 보도 인용 발언 |
| 18 | 팬오션 "국내 최초 로터 세일 도입"(2021-05-18), KR 웹진(2023-04-05), HD한국조선해양 Hi-Rotor | https://www.panocean.com/kor/NewsView?i=81 , https://www.krs.co.kr/kor/Webzine/View.aspx?WCDR=5681&WMDR=329 , https://www.hdksoe-sd.com/ko/product/green/rotor | s-krwaps.txt |
| 19 | 부산-로테르담 거리: Stowlines, Searoutes, VesselVector | https://stowlines.com/port-distance/busan-to-rotterdam , https://app.searoutes.com/app/calculator?ports=%2FKRPUS%2FNLRTM , https://vesselvector.com/distance/busan-to-rotterdam/ | s-dist.txt. 거리 계산기(공식 거리표 아님) |
| 20 | GCMD FEET 보도자료(2025-11-20), 사업 소개 | https://www.gcformd.org/worlds-first-vessel-retrofit-fund-pay-as-you-save/ , https://www.gcformd.org/projects/fund-for-energy-efficiency-technologies-feet/ | s-pays.txt, s-chain.txt |
| 21 | 공기윤활: Silverstream 논문(SCC 2016), Diamond Princess 보도자료(2018-08-14), LR Horizons(2025-07), Ship & Bunker 인터뷰(2022-07-21), Silverstream 글(2025-09-01) | https://conferences.ncl.ac.uk/media/sites/conferencewebsites/scc2016/1.3.2.pdf , https://silverstream-tech.com/news/silverstream-retrofits-air-lubrication-system-on-carnival-corporations-diamond-princess/ , https://www.lr.org/en/knowledge/horizons/july-2025/charting-silverstreams-innovative-journey-as-air-lubrication-comes-of-age/ , https://shipandbunker.com/news/world/932273-interview-silverstream-sees-up-to-7-fuel-savings-from-air-lubrication , https://silverstream-tech.com/news/fuel-savings-at-scale-how-als-is-boosting-profitability-for-chinese-cruise/ | s-als.txt, s-alscost.txt |
| 22 | LR Independent performance verification, DNV WAPS 자문, DNV-RP-0686 공지(2025-03-25) | https://www.lr.org/en/services/advisory/asset-performance/independent-performance-verification/ , https://www.dnv.com/maritime/insights/topics/waps-wind-assisted-propulsion-systems/advisory-services/ , https://www.dnv.com/news/2025/singapore-maritime-week-dnv-releases-recommended-practice-for-testing-performance-of-waps/ | s-classverif.txt |
| 23 | Smart Maritime Network, Standardised Vessel Dataset for Noon Reports v2.0 | https://smartmaritimenetwork.com/standardised-vessel-dataset-for-noon-reports/ | s-noon.txt |
| 24 | 환율: 서울외국환중개 오늘의 환율, 철강금속신문(2026-12-02), gyesan24(ECB 기준) | http://www.smbs.biz/ExRate/TodayExRate.jsp , https://www.snmnews.com/news/articleView.html?idxno=578235 , https://gyesan24.com/exchange-rate/eur/ | 검색 요약만 |
| 25 | PBCF·덕트: Hansen 외, SMP'11 / 김억규 외, 한국마린엔지니어링학회지 39(1), 2015 / Mewis, STG 2014 발표 | https://www.marinepropulsors.com/smp/files/downloads/smp11/Paper/TA2-1_Hansen.pdf , https://doi.org/10.5916/jkosme.2015.39.1.1 , https://friedrich-mewis.de/files/odd/img/Mewis/Mewis%20Duct%20Presentation/6%20Years%20Mewis%20Duct%2C%20STG%202014.pdf | s-duct.txt, s-mewis.txt |
| 26 | 축발전기: IMO GreenVoyage2050, Motorship(2021-01-29) | https://greenvoyage2050.imo.org/technology/shaft-generator/ , https://www.motorship.com/news/propulsion/shaft-generators-savings-considerations-and-the-business-case/ | s-sg2.txt, s-shaftgen.txt |
| 27 | 한국선급 EU MRV 안내, KR 웹진(2024-08-12), KR GEARs MRV, Admiral's Atlas | https://decarbonization.krs.co.kr/eng/Content/CF_View.aspx?MRID=996 , https://www.krs.co.kr/eng/Webzine/View.aspx?WCDR=6683&WMDR=381 , https://gears.krs.co.kr/www/index_MRV.html , https://admiralsatlas.com/en/companies/korean-register-busan-d-vs-20824-01-00/ | s-kr.txt |
| 28 | 디섹 Eco Retrofit, PANASIA BWTS Retrofit Guide Book | https://www.dsec.com/korea/02_business/business_06.php , https://worldpanasia.com/upload_files/catalogue/eng/Retrofit%20guide%20book%20-%20ENG.pdf | s-busanesd.txt |
| 29 | 2026 팬오션 지속가능경영보고서 | https://panocean.com/files/eng/2026_Pan%20Ocean_ESG%20Report_Eng.pdf | s-ship4.txt |
| 30 | 한국해양진흥공사 친환경 설비 개량 이차보전·특별보증, 해양수산부 공고 제2025-1161호 | https://www.kobc.or.kr/ebz/kor/contents.do?mId=0410020000 , https://www.mof.go.kr/doc/ko/selectDoc.do?bbsSeq=9&docSeq=63792&menuSeq=375 | s-kobc.txt, s-kobc2.txt |
| 31 | EMSA THETIS-MRV 안내와 공개 화면, data.europa.eu 데이터셋 | https://emsa.europa.eu/thetis-mrv.html , https://mrv.emsa.europa.eu/#public/emission-report , https://data.europa.eu/data/datasets/co2-emissions-data?locale=en | s-thetis.txt, s-ship1.txt |
| 32 | Seadex HMM 선대·HMM Algeciras, TonneMiles HMM Algeciras | https://seadex.ai/en/vessels/fleets/hmm , https://seadex.ai/en/vessels/hmm-algeciras , https://tonnemiles.com/ship/hmm-algeciras-9863297/ | seadex-hmm-fleet.txt, s-ship2.txt, s-ship3.txt. THETIS-MRV의 2차 가공 |
| 33 | MarinaNet 제품 페이지(마리나체인) | https://www.marinachain.io/en/solutions/marinanet | s-marina.txt |
| 34 | Carbon3, Maritime decarbonization and Scope 3 insetting | https://carbon3.net/solutions/sectors/maritime | s-chain.txt |

<p>표 12. 출처 목록</p>

## 9. 확인하지 못한 것과 재확인 대상

- Rehmatulla & Smith(2020), Schinas & Metzger(2019)의 전문과 권·쪽. 두 논문은 초록·발췌·저자 요약만 읽었다.
- Gold Standard Basic Model의 원 정의(Hull Coatings 방법론 v2.0 부록 A)와 식 2·3의 기호. 본 문서의 식은 변수 설명에서 복원한 것이다. v3 개정 여부.
- ISO 19030 기본 필터의 수치 문턱. 표준 본문은 유료다.
- BIMCO 부속서 조항 본문, Schedule II 서식, 해설서(회원 전용). ETSA 2022 조항 전체(발췌만 확인).
- EU MRV의 기항지 정의 조문, CH4·N2O의 CO2 환산 계수, 2024-01-01 이후 개정 반영 여부, LNG 기관 유형별 메탄 슬립 값, 환적항 목록.
- VLSFO의 통상 ISO 8217 등급(3.114와 3.151 중 어느 계수가 일반적인지), 부산 벙커 가격.
- EUA 가격의 ICE 원 자료, 유로-원·달러-원 환율의 원 자료(검색 요약 값이다).
- 설비 투자비 가운데 PBCF·덕트·축발전기, 축발전기의 실선 검증 절감률, 로터세일 국내 실증의 실측 결과.
- KOBC 이차보전 사업의 총규모·예산·실적·대상 설비 목록, 2026년 공고. 파나시아의 ESD 관련 사업과 소재지, 포스에스엠·마리나체인의 소재지.
- THETIS-MRV 원본 Excel과의 대조, 한국 관련 벌크선의 선박별 값.
- 블록체인 기반 해운 절감 정산 선례(검색 1회에 그쳤다), DNV-RP-0686 확정본, MMMCZCS 편익 추적 절차 문서의 본문.
- [문헌-요약]으로 표시한 모든 값은 다른 문서에 인용하기 전에 원문을 다시 열어 확인해야 한다.
