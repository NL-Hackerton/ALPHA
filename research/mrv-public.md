# EU MRV 공개 배출 보고서(THETIS-MRV) 2025년 보고분 집계

작성일 2026-12-08. 이 문서의 모든 값은 아래 1절의 원본 Excel 한 개에서 직접 뽑았다. 2차 가공 사이트의 값은 쓰지 않았다. 계산값에는 [계산]을 붙이고 식을 적었다. 기계가 읽는 형태는 `data/mrv-public.json`에 있다.

## 1. 원본 파일

| 항목 | 값 |
|---|---|
| 공개 주체 | EMSA THETIS-MRV 공개 화면 (EU MRV 규정 2015/757 21조에 따른 공개) |
| 공개 화면 | https://mrv.emsa.europa.eu/#public/emission-report |
| 내려받은 주소 | https://mrv.emsa.europa.eu/api/public-emission-report/reporting-period-document/binary/2025/106 |
| 서버가 준 파일명 | `2025-v106-06122026-EU MRV Publication of information.xlsx` |
| 저장한 경로 | `research/sources/2025-v106-06122026-EU-MRV-Publication-of-information.xlsx` (빈칸만 붙임표로 바꿈. 원본 사본은 저장소에 넣지 않았다. 위 주소와 SHA-256으로 대조한다) |
| 보고 연도 | 2025 |
| 버전 | 106 (생성 시각 2026-12-06 05:14:35, 서버 표기) |
| 받은 날짜 | 2026-12-08 (한국 시각) |
| 크기 | 11,951,346바이트 |
| SHA-256 | `fb566e2f19643b8501fb8aee7b65e820433e881c661011addd4e2d6dc199da06` |

<p>표 1. 원본 파일의 식별 정보</p>

받은 방법은 다음과 같다. 공개 화면은 자바스크립트 앱(Ext JS)이다. `app.json`이 가리키는 `app.js`에서 공개 경로 `/api/public-emission-report/downloadable-files`(연도별 최신 버전 목록)와 `/api/public-emission-report/reporting-period-document/binary/{reportingPeriod}/{version}`을 찾았다. 목록 응답이 2025년 최신 버전을 106으로 알려 주어 그 주소를 curl로 받았다. 로그인과 보안문자는 필요하지 않았다. 버전 번호 없이 연도만 넣은 주소는 404를 돌려준다.

같은 목록 응답에 따르면 다른 연도의 최신 버전은 2024년 v257(2026-11-28), 2023년 v92(2026-09-29), 2022년 v241, 2021년 v219다. 파일은 수시로 다시 생성되므로 `research/domain-esd.md` 6절이 2차 자료에서 옮긴 v67(전체 연도 보고 17,386건, 부분 연도 보고 1,533건)과 건수가 다르다.

### 시트

| 시트 | 자료 행 수 | 내용 |
|---|---|---|
| `2025 Full ERs` | 17,528 | 2025년 전체 기간 보고. IMO 번호 중복 없음 |
| `2025 Partial ERs` | 1,535 | 연중 회사가 바뀐 선박의 부분 기간 보고. `Reporting Period` 열이 "2025 (1/1 - 11/4)" 같은 기간 표기 |

<p>표 2. 시트 목록</p>

두 시트 모두 머리글이 3줄(1행 묶음, 2행 소묶음, 3행 열 이름)이고 자료는 4행부터다. 열은 113개이며 두 시트의 열 이름이 같다. 이 문서의 집계는 모두 `2025 Full ERs` 시트만 썼다.

### 열 목록 (3행 열 이름, 괄호 안은 열 번호)

- Ship (1~8): `IMO Number`, `Name`, `Ship type`, `Reporting Period`, `Technical efficiency`, `Port of Registry`, `Home Port`, `Ice Class`
- Company (9~10): `IMO Number`, `Name`
- DoC (11~12): `DoC issue date`, `DoC expiry date`
- Verifier (13~18): `Verifier Name`, `Verifier Address`, `Verifier City`, `Verifier Country`, `Verifier Accreditation number`, `Verifier NAB`
- Monitoring methods (19~23): `A`, `B`, `C`, `D`, `D` (해당하면 "Yes")
- Fuel consumption (24~28): `Total fuel consumption [m tonnes]`, `Total fuel benefitting from a derogation in accordance with Part C, point 1.2, of Annex II to Regulation (EU) 2015/757 (voluntary) [m tonnes]`, `Fuel consumptions assigned to On laden [m tonnes]`, `Fuel consumptions assigned to Cargo heating [m tonnes]`, `Fuel consumptions assigned to Dynamic positioning [m tonnes]`
- CO₂ Emissions (29~38): `Total CO₂ emissions [m tonnes]`, `CO₂ emissions from all voyages between ports under a MS jurisdiction [m tonnes]`, `CO₂ emissions from all voyages which departed from ports under a MS jurisdiction [m tonnes]`, `CO₂ emissions from all voyages to ports under a MS jurisdiction [m tonnes]`, `CO₂ emissions which occurred within ports under a MS jurisdiction at berth [m tonnes]`, `CO₂ emissions which occurred within ports under a MS jurisdiction [m tonnes]`, `CO₂ emissions assigned to On laden [m tonnes]`, `CO₂ emissions assigned to Passenger transport [m tonnes]`, `CO₂ emissions assigned to Freight transport [m tonnes]`, `CO2 emissions to be reported under Directive 2003/87/EC [m tonnes]`
- CH₄ Emissions (39~48), N₂O Emissions (49~58): CO₂ 묶음과 같은 10개 구성(Total, between, departed, to, at berth, within ports, On laden, Passenger, Freight, Directive 2003/87/EC)
- CO₂eq Emissions (59~69): 같은 10개 구성에 `CO₂eq emissions benefitting from a derogation ... (voluntary) [m tonnes]` 추가
- Distance and time (70~72): `Distance through ice [n miles]`, `Time spent at sea [hours]`, `Time spent at sea through ice [hours]`
- Average energy efficiency (73~111): `Fuel consumption per distance [kg / n mile]`(73), 같은 값의 `on laden voyages`(74), `Fuel consumption per transport work` 5종(mass, volume, dwt, pax, freight)과 각각의 `on laden voyages`(75~84), `Fuel consumption per time spent at sea [m tonnes / hour]`(85), `CO₂ emissions per distance [kg CO₂ / n mile]`(86)부터 같은 13개 구성(86~98), `CO₂eq emissions per distance [kg CO₂eq / n mile]`(99)부터 같은 13개 구성(99~111)
- Additional voluntary reporting (112~113): `Additional information to facilitate the understanding of the reported average operational energy efficiency indicators`, `Average density of the cargo transported [m tonnes / m³]`

파일에 없는 열: 총 항해 거리, 연료 종류별 소모량, 총톤수·재화중량, 건조 연도, 기국. 값이 없는 칸은 "N/A", 0으로 나눈 칸은 "Division by zero!"로 적혀 있다.

### 이 문서가 쓰는 유도값 [계산]

- 항해 거리(해리) = `Total fuel consumption [m tonnes]` × 1,000 ÷ `Fuel consumption per distance [kg / n mile]`. 총 거리 열이 없어서 역산했다. 해리당 연료 값이 소수 둘째 자리까지만 실려 있어 반올림 오차가 있다.
- 평균 속력(노트) = 위 항해 거리 ÷ `Time spent at sea [hours]`.
- 사분위수는 Python `statistics.quantiles(n=4, method='inclusive')`로 구했다.

## 2. 집계 (가): Korean Register가 검증한 선박

조건: 2025년 보고분, 파일 v106, 시트 `2025 Full ERs`, `Verifier Name` = "Korean Register". 이 369행의 검증기관 주소는 모두 "36, Myeongji ocean city 9-ro, Gangseo gu, Busan", 인정 번호는 D-VS-20824-01-00, 인정기구는 DAkkS로 적혀 있다.

| 항목 | 값 | 쓴 열 |
|---|---|---|
| 척수 | 369척 (전체 17,528척의 2.1% [계산]) | `Verifier Name` |
| 그중 연료 소모량이 0인 보고 | 8척 | `Total fuel consumption [m tonnes]` |
| 연간 총 연료 소모량 | 1,012,030.29 t | `Total fuel consumption [m tonnes]`의 합 |
| 연간 총 CO2 | 3,077,495.71 t | `Total CO₂ emissions [m tonnes]`의 합 |
| 연간 총 CO2eq | 3,218,912.98 t | `Total CO₂eq emissions [m tonnes]`의 합 |
| EU ETS 대상 CO2 | 1,692,873.37 t (총 CO2의 55.0% [계산]) | `CO2 emissions to be reported under Directive 2003/87/EC [m tonnes]`의 합 |
| 배출권 비용 추정, ETS 대상 전량 [계산] | 1,692,873.37 × 84.01유로 = 약 1억 4,222만 유로 = 약 2,027.7억 원 (× 1,425.78원) | 위 값 |
| 배출권 비용 추정, 2025년분 제출 비율 70% 적용 [계산] | 위 값 × 0.7 = 약 9,955만 유로 = 약 1,419.4억 원 | 위 값 |
| 부분 기간 보고(`2025 Partial ERs`) | 24건 (위 합계에 넣지 않음) | `Verifier Name` |

<p>표 3. Korean Register 검증 선박의 2025년 보고분 합계</p>

선종별 척수(`Ship type` 열): General cargo ship 93, Bulk carrier 56, Container ship 48, Vehicle carrier 48, Chemical tanker 37, Oil tanker 33, LNG carrier 26, Gas carrier 12, Other ship types 10, Ro-ro ship 3, Refrigerated cargo carrier 3. 합 369.

읽을 때 주의할 점은 다음과 같다.

- EUA 84.01유로와 환율 1,425.78원은 `research/domain-esd.md` 3절의 값(2026-12-04 정산가, 2026-12-07 매매기준율)이다. 2025년 배출분의 실제 제출 시점 가격이 아니므로 규모 추정이다.
- EU ETS 지침 3gb조는 2025년 보고 배출량의 70%에만 배출권 제출 의무를 둔다(`research/sources/ets-directive-2023-959.txt`). ETS 대상 열의 값이 이 70%를 적용하기 전인지는 파일에 설명이 없다. 다만 값이 0이 아닌 14,377행 가운데 11,389행에서 이 열이 "역내 항차 + 0.5 × (출발 항차 + 도착 항차) + 정박 중"과 1% 안에서 일치했다 [계산]. 이 결과로 70% 적용 전 값으로 보았다 [가정]. 그래서 두 가지 추정을 함께 실었다.
- 이 369척의 CO2eq ETS 대상 열 합계는 CO2 ETS 대상 열 합계와 같다(1,692,873.37 t).
- 전체 17,528척의 합은 연료 49,090,544.51 t, CO2 151,959,974.24 t, ETS 대상 CO2 88,789,629.93 t이다.
- 회사명(`Company` 묶음의 `Name` 열) 상위는 HMM Company Limited 26척, POS SM Co Ltd 26척, G-Marine Service Co Ltd 25척, Cido Shipping Korea Co., Ltd. 21척, HMM Ocean Service Co Ltd 20척, SK shipping Co Ltd 12척, KLCSM CO., LTD. 10척, H-LINE SHIPPING CO., LTD. 10척이다.

## 3. 집계 (나): Bulk carrier 전체

조건: 2025년 보고분, 파일 v106, 시트 `2025 Full ERs`, `Ship type` = "Bulk carrier". 4,886척이다. 이 가운데 1,138척은 연료 소모량이 0으로 보고되었다. 아래 분포는 연료 소모량이 0보다 큰 3,748척으로 구했다. 거리와 속력은 해리당 연료와 해상 시간이 모두 있는 3,744척으로 구했다.

| 항목 | 1사분위 | 중앙값 | 3사분위 | 척수 | 쓴 열 또는 식 |
|---|---|---|---|---|---|
| 연간 연료 소모량 (t) | 600.53 | 1,029.09 | 1,600.75 | 3,748 | `Total fuel consumption [m tonnes]` |
| 연간 CO2 (t) | 1,890.55 | 3,229.23 | 5,025.24 | 3,748 | `Total CO₂ emissions [m tonnes]` |
| EU ETS 대상 CO2 (t) | 896.97 | 1,653.99 | 2,673.81 | 3,748 | `CO2 emissions to be reported under Directive 2003/87/EC [m tonnes]` |
| 연간 항해 거리 (해리) [계산] | 7,213.61 | 12,553.63 | 19,372.92 | 3,744 | 연료 × 1,000 ÷ 해리당 연료 |
| 연간 해상 시간 (h) | 694.48 | 1,193.11 | 1,860.86 | 3,744 | `Time spent at sea [hours]` |
| 해리당 연료 (kg/해리) | 70.68 | 83.00 | 96.28 | 3,748 | `Fuel consumption per distance [kg / n mile]` |
| 평균 속력 (노트) [계산] | 9.86 | 10.67 | 11.26 | 3,744 | 항해 거리 ÷ 해상 시간 |
| 평균 속력, 6~18노트만 (노트) [계산] | 9.92 | 10.69 | 11.27 | 3,670 | 같음 |

<p>표 4. Bulk carrier의 2025년 보고분 분포</p>

- 평균 속력이 6노트 미만인 선박이 71척, 18노트 초과가 3척이다.
- 연료 0 보고를 포함한 4,886척 전체의 중앙값은 연료 753.96 t, CO2 2,379.75 t이다. `research/domain-esd.md` 6절의 "벌크선 척당 CO2 중앙값 2,401t"(v67, 2차 자료)은 이쪽 정의에 가깝다.
- 해상 시간 중앙값 1,193시간은 1년(8,760시간)의 13.6%다 [계산]. 이 값이 EU 관련 항차만의 합이라는 점을 보여 준다.
- Korean Register 검증 벌크선 56척의 합은 연료 62,027.78 t, CO2 194,252.52 t, ETS 대상 CO2 90,792.85 t이다. 연료가 0보다 큰 54척의 중앙값은 연료 954.72 t, CO2 2,988.56 t이다.
- 부분 기간 보고 시트의 Bulk carrier는 540건이며 위 분포에 넣지 않았다.

## 4. 표본 선박: Korean Register 검증 벌크선

고른 규칙: `Verifier Name` = "Korean Register"이고 `Ship type` = "Bulk carrier"인 56척 가운데 연료가 0보다 크고, 유도 평균 속력이 6~18노트이며, ETS 대상 CO2가 0보다 큰 46척을 연료 소모량이 큰 순서로 늘어놓고 앞의 5척을 골랐다. 모두 2025년 보고분, 파일 v106, 시트 `2025 Full ERs`의 값이다.

| 선명 | IMO 번호 | 선종 | 회사명 (파일 표기) | 연료 (t) | CO2 (t) | ETS 대상 CO2 (t) | 해상 시간 (h) | 해리당 연료 (kg/해리) | 거리 (해리) [계산] | 평균 속력 (노트) [계산] | 기술 효율 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| GIANT ACE | 9501851 | Bulk carrier | KLCSM CO., LTD. | 4,421.41 | 13,780.94 | 8,257.96 | 2,546.0 | 170.20 | 25,978 | 10.20 | EEXI 2.4 gCO₂/t·nm |
| PAN CONCORD | 9966855 | Bulk carrier | POS SM Co Ltd | 2,574.87 | 8,086.57 | 4,101.95 | 2,696.4 | 84.14 | 30,602 | 11.35 | EEDI 2.86 gCO₂/t·nm |
| WOOYANG IVY | 9782326 | Bulk carrier | Korea Shipmanagers Co Ltd | 2,398.57 | 7,474.02 | 4,217.55 | 3,522.1 | 64.91 | 36,952 | 10.49 | EEDI 3.6 gCO₂/t·nm |
| SM NEW ORLEANS | 9842499 | Bulk carrier | KLCSM CO., LTD. | 2,153.11 | 6,742.15 | 3,457.01 | 2,236.2 | 99.65 | 21,607 | 9.66 | EEDI 3.63 gCO₂/t·nm |
| SM HARMONY1 | 9842528 | Bulk carrier | KLCSM CO., LTD. | 2,037.06 | 6,358.00 | 3,490.63 | 2,194.1 | 93.07 | 21,887 | 9.98 | EEDI 3.63 gCO₂/t·nm |

<p>표 5. Korean Register 검증 벌크선 표본 5척 (보고 연도 2025, 검증기관 Korean Register)</p>

- 선적항(`Port of Registry`)은 차례로 Panama, Panama, JEJU, MAJURO, MAJURO다.
- 정박 중 CO2(`... at berth` 열)는 차례로 447.11, 117.34, 230.78, 156.97, 89.13 t이다.
- 선박별 배출권 비용 추정 [계산], ETS 대상 CO2 × 84.01유로 × 1,425.78원: GIANT ACE 약 9.89억 원, PAN CONCORD 약 4.91억 원, WOOYANG IVY 약 5.05억 원, SM NEW ORLEANS 약 4.14억 원, SM HARMONY1 약 4.18억 원. 70% 제출 비율을 적용하면 각각 0.7배다.
- 회사명은 파일에 적힌 그대로다. KLCSM이 대한해운 계열, POS SM이 팬오션 계열 선박관리회사라는 관계는 이 파일로 확인되지 않는다 [확인 못함].
- 파일에는 재화중량이 없어 선형(케이프사이즈 등)은 알 수 없다. GIANT ACE의 해리당 연료가 다른 4척의 약 2배인 까닭도 이 파일만으로는 설명되지 않는다.

뺀 선박과 이유(56척 가운데 10척):

| 선명 | IMO 번호 | 뺀 이유 |
|---|---|---|
| LIA M | 9525625 | 유도 평균 속력 2.76노트(연료 5.15 t, 해상 시간 2.9 h, 해리당 연료 643.75 kg). 6노트 미만 |
| ANDROUSA | 9586356 | 연료·CO2·해상 시간이 모두 0 |
| CAPETAN COSTAS S | 9595735 | 연료·CO2·해상 시간이 모두 0 |
| SEA NOVA, PACIFIC DIVA, KORONI, GLOBAL BRIGHT, GEORGIA ATH, ATLANTIC BONANZA, PACIFIC APEX | 9734719, 9883106, 9586344, 9714240, 9625475, 9952505, 9916226 | 총 CO2는 있으나 ETS 대상 CO2 열이 0. 값이 온전하지 않다고 보았다 |

<p>표 6. 표본에서 뺀 Korean Register 검증 벌크선</p>

Korean Register 검증 벌크선의 회사명에는 POS SM Co Ltd, POS MARITIME YC S.A., KLCSM CO., LTD., Korea Shipmanagers Co Ltd, HMM Ocean Service Co Ltd, DORIKO Limited, Synergy Korea Co Ltd, Cido Shipping Korea Co., Ltd. 등이 있다. 선적항이 JEJU인 선박은 WOOYANG IVY, WOOYANG BELOS, SJ BUSAN, SN SERENITY, WOOYANG DANDY, MAPLE HARBOUR, DK IONE 등이다.

## 5. 이 공개값의 뜻과 한계

- EU 관련 항차만의 합이다. 열 구성이 EU 회원국 항만 사이의 항차, 회원국 항만에서 출발한 항차, 회원국 항만에 도착한 항차, 회원국 항만 안으로 나뉘어 있다. 17,528행 가운데 17,491행에서 총 CO2가 이 네 값의 합과 1% 안에서 일치했다 [계산]. 선박의 전 세계 연간 운항 값이 아니며, 표본 선박의 해상 시간이 연 2,200~3,500시간에 그치는 것도 이 때문이다.
- 항차별·일별 값은 공개되지 않는다. 선박 한 척에 연간 합계 한 행만 있다. 항차별 출발·도착 항만, 날짜, 화물량, 정오 보고 수준의 값은 이 파일에 없다. 따라서 이 자료로 설비 설치 전후의 절감량을 계산할 수 없다. ALPHA에서는 "연간 규모가 이 정도"라는 근거로만 쓴다.
- 연료 종류 구분은 공개되지 않는다. 연료는 `Total fuel consumption [m tonnes]` 한 열의 합계뿐이며 HFO·LFO·MGO·LNG별 소모량과 배출계수는 없다. 표본 5척의 CO2 ÷ 연료는 3.12~3.14로 중유 계열의 계수 범위에 든다 [계산].
- 총 항해 거리 열이 없다. 이 문서의 거리와 평균 속력은 연료와 해리당 연료에서 역산한 값이다. 해리당 연료는 정박 중 연료까지 포함한 총 연료를 거리로 나눈 값으로 보이므로 [가정] 항해 중 연료 효율보다 높게 나온다.
- 화물량과 운송량이 없다. 운송량당 연료 지표(g/t·해리 등)는 실려 있으나 그 분모는 공개되지 않는다.
- 선박 제원이 거의 없다. 기술 효율(EEDI·EIV·EEXI 가운데 하나와 값), 선적항, 빙해 등급만 있다.
- 0 보고가 많다. Bulk carrier 4,886척 가운데 1,138척이 연료 0이다. 전체에서 총 CO2는 있는데 ETS 대상 CO2가 0인 보고도 1,048척이다. 중앙값은 0 보고를 넣는지에 따라 CO2 3,229 t과 2,380 t으로 갈린다.
- 검증된 보고서의 값이지만 파일은 계속 갱신된다. 2025년분은 2026-12-06에 v106이 생성되었다. 인용할 때 버전과 받은 날짜를 함께 적어야 한다.
- 회사는 EU MRV상 책임 회사(주로 ISM 관리회사)다. 선주나 용선주가 아닐 수 있다.

## 6. 해상 일평균 소모량과 편입 기준 후보 수

조건: 2025년 보고분, 파일 v106, 시트 `2025 Full ERs`. JSON의 `daily_fuel_at_sea` 키에 같은 값이 있다.

### 쓴 열과 식

- 연료: `Total fuel consumption [m tonnes]`. 해상 시간: `Time spent at sea [hours]`. 두 열 모두 파일에 있다.
- 연료는 총량 한 열뿐이고 항해 중 소모와 항만 내 소모가 나뉘어 있지 않다. CO2는 `Total CO₂ emissions [m tonnes]`와 `CO₂ emissions which occurred within ports under a MS jurisdiction [m tonnes]`로 나뉘어 있다. 그래서 항해분 연료를 CO2 비중으로 추정했다 [계산].
- 해상 일평균 소모량(항해분 추정, t/일) = 연료 × (총 CO2 − 항만 내 CO2) ÷ 총 CO2 ÷ (해상 시간 ÷ 24) [계산]. 항해 중과 항만 내의 배출계수가 같다고 둔 값이다 [가정].
- 비교용으로 총 연료 기준(연료 ÷ (해상 시간 ÷ 24))도 함께 냈다. 이 값은 항만 내 소모가 분자에 들어가 더 크게 나온다.
- 제외: 연료·해상 시간·총 CO2 가운데 하나라도 0이거나 빈 보고, 해상 시간이 24시간 미만인 보고.

### 한국선급 검증 369척의 분포

369척 가운데 0 보고 8척과 해상 시간 24시간 미만 2척을 빼고 359척으로 구했다. 이 359척의 EU 관련 연료 합은 1,012,011.30 t이다. 항만 내 CO2 비중의 중앙값은 3.4%다.

| 항목 | 항해분 추정 | 총 연료 기준 |
|---|---|---|
| 1사분위 (t/일) | 16.88 | 17.74 |
| 중앙값 (t/일) | 24.05 | 25.71 |
| 3사분위 (t/일) | 40.14 | 41.60 |
| 일 20 t 이상 | 229척 (63.8%), EU 관련 연료 826,373.90 t (81.7%) | 249척, 864,214.05 t |
| 일 30 t 이상 | 139척 (38.7%), 653,833.64 t (64.6%) | 145척, 667,050.29 t |
| 일 40 t 이상 | 90척 (25.1%), 549,458.32 t (54.3%) | 97척, 563,983.26 t |

<p>표 7. 한국선급 검증 선박의 해상 일평균 소모량 (보고 연도 2025, 359척. 괄호 안 비율은 359척과 그 연료 합 대비 [계산])</p>

### 편입 기준의 역산

소개서의 편입 기준은 풀 5척, 설비비 척당 200만 달러, 실제 절감률 8%, 10년 IRR 6% 이상이다. `deck/calc.mjs`의 비율 분배 식(인정 절감률, 척당 지급분, 투자자 현금흐름, IRR)을 그대로 옮겨 풀 IRR이 6%가 되는 연간 연료 소모량을 이분법으로 구했다 [계산]. 전제는 `deck/data/figures.json`의 값이다: 유효일 비율 75.37%, 기준선 추세 1%, 보수 계수 1.66%, 연료 1,062,286원/t, 배출권 119,780원/t, 배출계수 3.151, EU 항차 비중 0.4, 적용 비율 0.5, 용선자 지급 비율 90%, 수수료 2%, 준비금 5%, 투자자 몫 85%, 환율 1,326.2원/달러.

- 최소 연간 연료 소모량: 10,490.05 t (해상 일 소모량 × 연 해상일).
- 같은 식에 12,210 t과 7,500 t을 넣으면 IRR 9.31%와 −0.44%가 나와 `deck/data/figures.json`의 두 선박 전제 값과 일치한다.
- 일 소모량으로 바꾸면 연 300 해상일에서 34.97 t/일, 연 250 해상일에서 41.96 t/일이다 [계산].

| 기준 | 한국선급 검증 359척 | 그 선박의 EU 관련 연료 합 |
|---|---|---|
| 일 34.97 t 이상 (연 300 해상일 가정) | 120척 (33.4%) | 621,080.30 t (61.4%) |
| 일 41.96 t 이상 (연 250 해상일 가정) | 83척 (23.1%) | 519,293.45 t (51.3%) |

<p>표 8. 해상 일평균 소모량 기준 후보 수 (항해분 추정 기준. 총 연료 기준으로는 131척과 86척)</p>

선종별 분해(항해분 추정, 한국선급 검증):

| 선종 | 척수 | 중앙값 (t/일) | 20 t 이상 | 30 t 이상 | 40 t 이상 | 후보 (300일) | 후보 (250일) |
|---|---|---|---|---|---|---|---|
| General cargo ship | 93 | 15.98 | 29 | 0 | 0 | 0 | 0 |
| Bulk carrier | 53 | 20.69 | 28 | 6 | 3 | 4 | 2 |
| Container ship | 48 | 59.37 | 45 | 43 | 41 | 42 | 40 |
| Vehicle carrier | 48 | 36.90 | 48 | 41 | 10 | 32 | 6 |
| Chemical tanker | 33 | 19.45 | 15 | 3 | 1 | 1 | 1 |
| Oil tanker | 33 | 28.80 | 25 | 15 | 8 | 12 | 7 |
| LNG carrier | 26 | 55.51 | 24 | 24 | 24 | 24 | 24 |
| Gas carrier | 10 | 31.44 | 9 | 5 | 2 | 4 | 2 |
| Other ship types | 9 | 19.42 | 3 | 0 | 0 | 0 | 0 |
| Ro-ro ship | 3 | 33.18 | 3 | 2 | 1 | 1 | 1 |
| Refrigerated cargo carrier | 3 | 18.68 | 0 | 0 | 0 | 0 | 0 |
| 합 | 359 | 24.05 | 229 | 139 | 90 | 120 | 83 |

<p>표 9. 선종별 해상 일평균 소모량과 후보 수 (한국선급 검증, 보고 연도 2025)</p>

- 후보는 컨테이너선, 자동차운반선, LNG 운반선에 몰려 있다. 연 300 해상일 가정의 120척 가운데 이 세 선종이 98척이다 [계산]. 벌크선은 53척 가운데 4척이다.
- 전체 모집단: 17,528척 가운데 0 보고 2,115척과 24시간 미만 46척을 뺀 15,367척의 중앙값은 21.22 t/일(1사분위 13.90, 3사분위 32.72)이다. 일 20 t 이상 8,406척, 30 t 이상 4,344척, 40 t 이상 2,803척이며, 후보는 연 300 해상일 가정 3,480척(22.6%), 연 250 해상일 가정 2,600척(16.9%)이다. 벌크선은 3,723척 가운데 159척과 39척이다.

### 한계

- 이 자료는 EU 관련 항차만 보고한다. 선박의 연간 전체 연료 소모량과 연 해상일은 알 수 없다. 편입 기준은 연간 전체 소모량에 걸리므로 위 수는 편입 기준을 통과하는 선박 수가 아니다. 연 해상일을 300일이나 250일로 가정했을 때의 "일평균 소모량 기준 후보 수"다.
- EU 관련 항차에서 보고된 연료만으로 10,490.05 t을 넘는 선박은 한국선급 검증 369척 가운데 14척, 전체 17,528척 가운데 1,091척이다. 이 선박들은 연 해상일 가정 없이도 기준 연료량을 넘는다.
- 일평균 소모량은 EU 관련 항차에서의 속력과 적재 상태를 반영한다. 다른 항로에서의 소모량과 다를 수 있다.
- 역산은 선박 5척이 모두 같은 소모량이라고 둔 값이다. EU 항차 비중 0.4와 유효일 비율 등 전제는 선박마다 다르지만 고정값을 썼다 [가정].
- 연료 종류가 공개되지 않아 LNG 운반선처럼 LNG를 연료로 쓰는 선박도 톤수 그대로 셌다. 소개서의 식은 VLSFO 가격과 배출계수 3.151을 쓰므로 이런 선박의 금액은 다르게 나온다.
- 설비가 해당 선종에 설치 가능한지는 이 자료로 판단할 수 없다.
- 연료 가격이나 환율 전제가 바뀌면 최소 연간 연료 소모량과 후보 수도 바뀐다.

## 7. 재현

`data/mrv-public.json`은 `scripts/mrv-aggregate.py`가 원본 Excel 한 개에서 만든다. 원본 Excel은 저장소에 넣지 않았으므로 먼저 내려받는다.

1. 원본을 받는다. 로그인은 필요하지 않다. 저장할 위치는 자유롭게 정한다.

   ```sh
   curl -L -A "Mozilla/5.0" -o thetis-mrv-2025-v106.xlsx \
     "https://mrv.emsa.europa.eu/api/public-emission-report/reporting-period-document/binary/2025/106"
   ```

2. 받은 파일의 SHA-256이 아래 값과 같은지 확인한다. 크기는 11,951,346바이트다.

   ```sh
   shasum -a 256 thetis-mrv-2025-v106.xlsx
   # fb566e2f19643b8501fb8aee7b65e820433e881c661011addd4e2d6dc199da06
   ```

3. 집계한다. 받은 파일의 위치를 인자로 넘긴다. `uv`가 있어야 하며 `openpyxl`은 실행할 때만 일회성으로 받는다.

   ```sh
   pnpm mrv:aggregate thetis-mrv-2025-v106.xlsx
   # 같은 명령: uv run --with openpyxl python scripts/mrv-aggregate.py thetis-mrv-2025-v106.xlsx
   ```

- 결과는 `data/mrv-public.json`에 쓰인다. 다른 위치에 쓰려면 `--out <경로>`를 붙인다.
- 6절의 편입 기준 역산은 `deck/data/figures.json`의 현금흐름 전제를 읽는다(다른 파일을 쓰려면 `--figures <경로>`). 읽은 전제는 JSON의 `daily_fuel_at_sea.inclusion_criterion.premises`에 그대로 남는다. 이 전제가 바뀌면 결과 JSON도 달라진다.
- 스크립트는 입력 파일의 SHA-256이 위 값과 다르면 집계하지 않고 끝낸다. 쓰는 열의 이름이 기대와 다를 때도 끝낸다. EMSA가 같은 연도의 파일을 다시 생성하면 버전 번호가 올라가고 값이 달라지기 때문이다. v106이 내려간 뒤에는 `/api/public-emission-report/downloadable-files`가 알려 주는 최신 버전을 받아 스크립트의 버전, SHA-256, 생성일, 받은 날짜 상수를 함께 고쳐야 한다. v106 주소가 그 뒤에도 열리는지는 확인하지 못했다.
- 2026-12-08에 받은 v106으로 스크립트를 돌린 결과는 저장소의 `data/mrv-public.json`과 바이트 단위로 같았다(`cmp`로 확인, JSON의 SHA-256 `32f0c620fc246c18e2e570f2f969004c3bf33a29ce5a1631a6fe3b4c9275cb69`).
- JSON의 `source.retrieved`(받은 날짜)와 `source.file_name_local`은 스크립트의 상수이며 실행한 날짜나 인자로 넘긴 위치를 따르지 않는다.
- EUA 84.01유로와 환율 1,425.78원도 스크립트의 상수다.

## 8. 출처

1. EMSA THETIS-MRV, "2025-v106-06122026-EU MRV Publication of information.xlsx", 보고 연도 2025, 버전 106, 2026-12-06 생성, 2026-12-08 받음. https://mrv.emsa.europa.eu/api/public-emission-report/reporting-period-document/binary/2025/106 (공개 화면 https://mrv.emsa.europa.eu/#public/emission-report). 저장소에는 넣지 않았다.
2. EMSA THETIS-MRV 공개 API, `/api/public-emission-report/downloadable-files` 응답(연도별 최신 버전과 생성 시각), 2026-12-08 조회.
3. EU ETS 지침 개정 2023/959, 3ga조(적용 범위 50%·100%)와 3gb조(2024년 40%, 2025년 70%, 2026년부터 100%). `research/sources/ets-directive-2023-959.txt`.
4. EUA 84.01유로/tCO2, 환율 1,425.78원/유로: `research/domain-esd.md` 3절의 값을 그대로 썼다.
