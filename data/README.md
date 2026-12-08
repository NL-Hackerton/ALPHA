# data: 모의 운항 데이터와 산정 기대값

이 폴더의 선박, 기준선 자료, 항차 자료는 모두 모의 데이터다. 실제 선박의 운항 기록이 아니며, `scripts/gen-data.ts`가 고정 시드의 난수로 만든다. 선명에는 "(모의)"를 붙였고, IMO 번호는 체크 디지트가 맞지 않는 7자리 수여서 실제 선박 번호와 겹치지 않는다. 실제 조사값은 `prices.json`의 가격·환율과 배출계수뿐이며, 출처는 `research/domain-esd.md`의 출처 번호로 적는다.

## 1. 파일

| 파일 | 내용 |
|---|---|
| `vessels.json` | 풀 "부산 그린 레트로핏 1호"의 선박 3척. 제원, 설비, 투자비([가정]), 연료 등급, 적재 상태별 기준선 곡선, 필터와 보수 계수 |
| `baseline/<imo>-laden.csv`, `baseline/<imo>-ballast.csv` | 개조 전 noon report. 만선과 공선 각 130일 이상 |
| `voyages/<imo>-<항차>.csv` | 개조 후 항차의 noon report 표 |
| `voyages/<imo>-<항차>.json` | EU MRV 9조 항차 요약, 프로그램 입력 단위의 noon report 배열, CSV 파일의 SHA-256 |
| `prices.json` | EUA·연료 가격과 환율, 출처, 원화 환산값 |
| `expected.json` | 항차별 산정 기대값. 프로그램 테스트와 웹 화면이 온체인 결과와 대조한다 |

<p>표 1. 파일 목록</p>

재생성과 검산 명령은 다음과 같다. 같은 명령은 항상 같은 바이트의 파일을 낸다.

```
pnpm install
pnpm gen:data     # data/ 아래 파일을 다시 만든다
pnpm check:data   # 파일을 읽어 회귀와 산정을 다시 하고 조건을 확인한다
```

## 2. 선박과 설비

| 선박(모의) | 선형 | 설비 | 생성에 쓴 절감률 | 절감률의 근거 | 연료 등급 |
|---|---|---|---|---|---|
| 알파 가람(모의), IMO 9900014 | Kamsarmax 벌크선 82,000 DWT | 로터세일 2기 | 8% | Maersk Pelican 1년 실증에서 선급이 검증한 8.2% (출처 13) | LFO |
| 알파 나래(모의), IMO 9900026 | Supramax 벌크선 58,000 DWT | 공기윤활 | 4% | 실선 해상 시운전의 순 절감 4.3%(공선)·3.8%(만선), 선급·수조 기관 독립 검증 (출처 21) | LFO |
| 알파 다솜(모의), IMO 9900038 | Handymax 벌크선 48,000 DWT | PBCF | 3.5% | 장착 전후 실선 시험의 축마력 감소 약 3.7%, 모형시험 약 3.5% (출처 25) | HFO |

<p>표 2. 선박과 설비. 출처 번호는 research/domain-esd.md 8절의 번호다</p>

- 설비 투자비(`device_capex_krw`)는 모두 [가정]이다. 근거 문구는 `device_capex_note_ko`에 있다. PBCF는 공개된 투자비 근거를 확인하지 못했다.
- 연료 등급은 [가정]이다. LFO는 벙커 인도서 등급이 ISO 8217 RMA~RMD인 VLSFO, HFO는 스크러버를 갖추고 RMG 380 등급 고유황유를 쓰는 경우로 보았다. EU MRV에는 VLSFO 구분이 없다.
- 용선자 지급 비율(`charterer_share_bps`)은 9000이다. Metzger(2021)의 pay-as-you-save 사례 조건인 "첫 6년 절감액의 90%가 금융사·공급자 몫"에 맞춘 값이다(research/domain-esd.md 2.1절, 출처 3).
- `roles`는 역할 이름이며 실제 기관을 가리키지 않는다.
- 항로 거리는 공개 거리 계산기 수준의 근삿값이다 [가정]. 항만 코드는 UN/LOCODE다.
- 규모 대조: 로터세일 선박의 만선 항차 한 건의 CO2 배출량은 약 1,900t이다. EU MRV 2025년 공개본의 벌크선 척당 연간 CO2 중앙값 2,401t(EU 관련 항차분, 출처 16)과 같은 자릿수다.

## 3. 생성 규칙

난수는 `scripts/lib/prng.ts`의 mulberry32이며, 선박과 항차마다 고정된 문자열 시드에서 따로 뽑는다.

### 3.1 개조 전 기준선 자료

- 만선 항해와 공선 항해를 번갈아 잇고, 항해 사이에 3~8일의 정박을 둔다. 적재 상태별로 130일 이상이 될 때까지 만든다.
- 하루 소모량(t) = `F13 × (V / 13)^n × 시간 / 24 × 기상 계수 × (1 + σ × 정규 난수)`. F13은 13노트에서의 24시간 소모량이다.

| 선박 | 만선 F13 (t/일) | 만선 n | 공선 F13 (t/일) | 공선 n | σ |
|---|---|---|---|---|---|
| 9900014 | 29.00 | 3.05 | 24.65 | 2.95 | 4.0% |
| 9900026 | 25.00 | 2.85 | 21.50 | 2.78 | 3.5% |
| 9900038 | 21.00 | 2.78 | 18.27 | 2.72 | 3.0% |

<p>표 3. 생성에 쓴 속력-연료 관계. 공선은 같은 속력에서 만선보다 12~18% 적게 소모한다</p>

- 지시 속력은 3~6일마다 선박별 통상 운항 범위 안에서 새로 뽑고, 날마다 표준편차 0.25노트의 변동을 더한다.
- 보퍼트 계급은 2~8이며 전날 값이 이어지는 경향을 둔다. 기상 계수는 보퍼트 3 이하 1.000, 4는 1.010, 5는 1.025, 6은 1.045, 7은 1.090, 8은 1.160이다. 보퍼트 7 이상인 날은 속력도 0.6~1.2노트 줄인다.
- 출발일과 도착일은 5~22시간이고, 항해 중에도 3% 확률로 15~22.5시간인 날을 둔다.
- 속력 열은 거리 ÷ 시간(대지속력)이다.

### 3.2 개조 후 항차

- noon report는 매일 12:00 UTC에 한 건이고, 마지막 행은 도착 시각의 보고다. 항로 거리를 다 갈 때까지 만들므로 도착 일시는 속력에서 정해진다.
- 하루 소모량 = 3.1절의 식(해당 적재 상태) × (1 − 절감률). 로터세일은 바람에 따라 일별 절감률이 평균의 0.5~1.5배로, 나머지 설비는 0.9~1.1배로 달라진다.
- 항차마다 보퍼트 7 이상인 날, 23시간 미만인 출발일·도착일, 유효 속력 범위 밖인 날을 한두 건씩 넣었다. 그 밖의 날은 보퍼트 6 이하다.
- `9900026-3`은 공기윤활 압축기 고장 사례다. 실제 절감률을 0.2%로 두어 인정 절감량이 0이 된다.
- 공선 항차의 cargo carried는 0이다.

## 4. 파일 형식

### 4.1 noon report CSV

| 열 | 단위 | 자릿수 | 비고 |
|---|---|---|---|
| `date`(기준선), `date_utc`(항차) | UTC | 기준선은 날짜, 항차는 보고 시각(분) | |
| `distance_nm` | 해리 | 0.1 | 보고 구간의 항해 거리 |
| `hours` | 시간 | 0.1 | 보고 구간의 항해 시간 |
| `speed_kn` | 노트 | 0.01 | distance_nm ÷ hours |
| `beaufort` | 보퍼트 계급 | 정수 | |
| `me_fuel_t` | t | 0.01 | 주기관 추진용 소모량 |

<p>표 4. noon report CSV 열. Gold Standard 방법론의 모니터링 항목 REEM 5~11에 대응한다</p>

### 4.2 항차 JSON

- `eu_mrv`: 규정 (EU) 2015/757 9조 1항의 항차별 항목이다. port of departure, port of arrival(UN/LOCODE와 항명), 출발·도착 일시(UTC), distance travelled, time spent at sea, cargo carried, 연료 종류별 소모량과 배출계수, CO2 배출량, transport work를 담는다. 연료는 주기관 추진용만 넣었다.
- `loading_condition`: `"laden"` 또는 `"ballast"`. `program_input.loading_condition`은 프로그램 값 0(Laden) 또는 1(Ballast)이다.
- `eu_coverage_bps`: 역내 항차 10000, 역외 항차 5000.
- `program_input`: `submit_voyage` 인자와 같은 이름·단위다. `noon_reports`의 한 건은 `speed_centikn`(0.01노트), `hours_x10`(0.1시간), `fuel_10kg`(10kg), `beaufort`다. CSV의 자릿수가 이 단위와 같아 변환에서 값이 달라지지 않는다.
- `program_input.report_hash`: 같은 이름의 CSV 파일 전체의 SHA-256(16진수)이다.
- 항차 합계(`fuel_consumed_kg`, `hours_at_sea_x10`, `distance_nm_x10`)는 정수화한 noon report의 합이다. 그래서 프로그램의 제출 검증(연료 합계와 시간 합계가 각각 항차 값의 1% 이내)을 통과한다.
- `mock_generation`: 생성에 쓴 실제 절감률과 시나리오다. 산정에는 쓰지 않는다.

### 4.3 vessels.json

선박마다 `baseline` 배열에 곡선 두 개가 있다. 인덱스 0이 만선(Laden), 1이 공선(Ballast)이다. 곡선 하나의 필드는 `min_speed_centikn`, `step_centikn`, `fuel_kg_per_day`(16개), `fit_a_micro`, `fit_n_milli`, `fit_r2_bps`, `baseline_days`다. `max_beaufort`(6), `min_hours_x10`(230), `bau_bps`(100), `uncertainty_bps`, `charterer_share_bps`는 선박당 하나다. `baseline_stats`에는 회귀의 소수 값(R², 잔차 상대 표준편차, 속력 범위, 적재 상태별 보수 계수)을 둔다.

### 4.4 prices.json

| 항목 | 값 | 기준일 | 출처 |
|---|---|---|---|
| EUA | 84.01 유로/t | 2026-12-04 정산가 | 출처 11, https://www.purelyenergy.co.uk/tools/carbon/eu-ets |
| 유로-원 | 1,425.78 | 2026-12-07 매매기준율 | 출처 24, http://www.smbs.biz/ExRate/TodayExRate.jsp |
| 싱가포르 VLSFO | 801 달러/t | 2026-12 월중 평균(12-04까지) | 출처 14, https://www.engine.online/news/east-of-suez-market-update-4-dec-850b |
| 싱가포르 HSFO | 606 달러/t | 2026-12 월중 평균(12-04까지) | 출처 14, 같은 글 |
| 달러-원 | 1,326.20 | 2026-12-02 | 출처 24, https://www.snmnews.com/news/articleView.html?idxno=578235 |

<p>표 5. 가격과 환율. research/domain-esd.md 표 6의 값이다</p>

원화 환산값은 가격 × 환율을 원 단위로 반올림한 정수다. `eua_price_krw_per_tonne` = 119,780, `fuel_price_krw_per_tonne.LFO` = 1,062,286(VLSFO), `fuel_price_krw_per_tonne.HFO` = 803,677(HSFO). `price_date`는 20261204다.

배출계수는 EU MRV 규정 부속서 I의 기본값(tCO2/t)이다: HFO 3.114, LFO 3.151, MDO·MGO 3.206, LNG 2.750(research/domain-esd.md 표 5, 출처 5).

## 5. 회귀와 보수 계수

회귀는 `scripts/lib/fit.ts`에 있고 적재 상태별로 따로 한다.

1. 필터: 보퍼트가 6을 넘는 날과 항해 시간이 23시간 미만인 날을 뺀다.
2. 남은 날의 소모량을 24시간으로 환산한다: `y = me_fuel_t × 1000 × 24 / hours` (kg/일). 설명 변수는 속력 `V = speed_kn` 하나다.
3. `ln y = ln a + n × ln V`를 최소제곱으로 맞춘다. n을 1/1000 단위로 반올림한 뒤(`fit_n_milli`) 그 n을 고정하고 a를 다시 구해 10^-6 단위로 반올림한다(`fit_a_micro`, kg/일 기준). 그래서 기록된 두 정수만으로 곡선이 그대로 재현된다.
4. 결정계수는 로그가 아닌 원 단위에서 구한다: `R² = 1 − Σ(y − ŷ)² / Σ(y − ȳ)²`. `fit_r2_bps = floor(R² × 10000)`. R²가 0.8을 넘지 않으면 생성이 오류로 멈춘다(Gold Standard 방법론의 적합도 요건).
5. 잔차의 상대 표준편차: `s = sqrt( Σ((y − ŷ) / ŷ)² / (N − 2) )`.
6. 유효 속력 범위는 회귀에 쓴 속력의 최소와 최대다. `baseline_days`는 회귀에 쓴 날 수 N이다.

보수 계수는 다음 식으로 정한다.

```
uncertainty_bps = ceil(1.645 × s / sqrt(20) × 10000)
```

유효일이 20일인 항차를 기준으로 삼는다. 일별 오차가 서로 독립이면 20일 평균의 상대 표준오차는 `s / sqrt(20)`이고, 1.645는 표준정규분포의 단측 90% 분위수다. 곧 기준선 합계를 90% 단측 신뢰 하한으로 낮추는 비율이다. 올림을 써서 하한보다 덜 깎이는 일이 없게 한다. 선박 값은 만선과 공선의 값 중 큰 쪽이다. 이 계수는 방법론에 없는 추가 보수 장치이며 당사자가 합의해 정하는 값이다. 유효일이 20일보다 적은 항차는 이 계수보다 실제 오차가 크다.

온체인 곡선은 다음과 같이 만든다.

```
span   = v_max − v_min                       (센티노트, 유효 속력 범위)
step   = floor(span / 15)
min    = v_min + ceil((span − 15 × step) / 2)
f[i]   = round(a × ((min + i × step) / 100)^n)   i = 0..15   (kg/일, 정수)
```

step이 정수 센티노트가 되도록 격자를 유효 범위 안쪽으로 줄인다. 격자의 최대 속력은 `min + 15 × step`이며 회귀에 쓴 속력의 최대를 넘지 않는다. 격자 사이 선형 보간과 거듭제곱 식의 차이는 항차 합계에서 0.1% 이내다(`pnpm check:data`가 확인한다).

## 6. 산정의 정수 연산 순서

`scripts/lib/savings.ts`의 `computeSavings(vessel, voyage, prices)`가 참조 구현이다. 모든 곱은 정확한 정수 곱이고 나눗셈은 내림이다. 프로그램(`verify_voyage`)은 이 순서를 그대로 따른다.

```
curve = vessel.baseline[loading_condition]          0 = laden, 1 = ballast
s_0   = curve.min_speed_centikn
step  = curve.step_centikn
f[]   = curve.fuel_kg_per_day
s_max = s_0 + 15 × step

noon report마다 위에서부터 처음 걸리는 사유 하나로 제외한다.
  beaufort > max_beaufort                  → weather
  hours_x10 < min_hours_x10                → short_hours
  speed < s_0 또는 speed > s_max           → speed_out_of_range

통과한 날 k:
  offset = speed_k − s_0
  j      = floor(offset / step)
  within = offset mod step
  num_k  = (f[j] × step + (f[j+1] − f[j]) × within) × hours_x10_k
           (within = 0이면 f[j] × step × hours_x10_k. speed = s_max일 때 j = 15이고 f[16]은 읽지 않는다)

baseline_fuel_kg     = floor( Σ num_k / (step × 240) )
actual_fuel_kg       = Σ fuel_10kg_k × 10
adjusted_baseline_kg = floor( baseline_fuel_kg × (10000 − bau_bps) × (10000 − uncertainty_bps) / 10^8 )
creditable_saving_kg = max(0, adjusted_baseline_kg − actual_fuel_kg)
avoided_co2_kg       = floor( creditable_saving_kg × ef_milli / 1000 )
fuel_saving_krw      = floor( creditable_saving_kg × fuel_price_krw_per_tonne / 1000 )
ets_saving_krw       = floor( avoided_co2_kg × eu_coverage_bps × eua_price_krw_per_tonne / 10^7 )
payable_krw          = floor( (fuel_saving_krw + ets_saving_krw) × charterer_share_bps / 10000 )
```

- 일별 기준선은 `보간값 × hours_x10 / 240`이다. 모든 날의 분모가 `step × 240`으로 같으므로 분자를 먼저 더하고 마지막에 한 번만 내림한다.
- 각 줄은 앞 줄에서 내림해 저장한 정수를 입력으로 쓴다. 저장된 값만으로 다음 값을 다시 계산할 수 있다.
- `ef_milli`는 연료 등급의 배출계수 × 1000이다(HFO 3114, LFO 3151, MDO·MGO 3206, LNG 2750).
- 연료 가격은 항차의 `fuel_grade`로 `prices.fuel_price_krw_per_tonne`에서 고른다.
- 결과에는 `valid_days`, `excluded_days`, 제외 사유별 개수(`excluded_reasons`), 날짜별 판정(`day_status`), 적용한 배출계수와 가격이 함께 들어 있다. 사유별 개수와 날짜별 판정은 참조 구현만 내는 값이다.

`expected.json`의 `voyages[].result`가 이 함수의 결과 전부다. `creditable_rate_bps`는 `floor(creditable_saving_kg × 10000 / baseline_fuel_kg)`로 화면 표시용이다.

## 7. 읽을 때 주의할 점

- 인정 절감률은 설비 절감률보다 작다. BAU 1%와 보수 계수를 기준선에서 먼저 빼기 때문이다.
- 절감률이 낮은 설비(공기윤활 4%, PBCF 3.5%)는 차감분(약 2.1~2.5%)과 일별 잡음에 비해 여유가 작다. 유효일이 적은 항차에서는 실제로 절감이 있어도 인정 절감량이 0에 가까워질 수 있다. 이 모의 데이터의 시드에서는 정상 항차 6건이 모두 0보다 크다.
- 기상 계수, 잡음의 크기, 절감률의 일별 변동은 시연용으로 정한 값이며 실선 계측값이 아니다.

## 8. 스크러버 선박과 가격차 방식

두 번째 풀 "부산 스크러버 리스 1호(모의)"의 선박 1척과 항차 3건이다. 값의 근거는 `research/domain-scrubber.md`이고, 아래에서 [가정]으로 적은 값은 시연용으로 정한 값이다. 기존 선박 3척과 항차 7건의 값은 이 추가로 바뀌지 않는다(`vessels.json`의 `vessels`, `expected.json`의 `voyages`는 그대로이고 스크러버 자료는 별도 키에 있다).

| 파일·키 | 내용 |
|---|---|
| `vessels.json`의 `price_spread_pool` | 풀 이름, 설비비 합, 스크러버 선박 1척 |
| `voyages/9900041-<항차>.csv` | noon report 표. 열 `scrubber_on`(1 가동, 0 미가동)이 하나 더 있다 |
| `voyages/9900041-<항차>.json` | 항차 요약과 프로그램 입력. `noon_reports[].beaufort`의 최상위 비트 0x80이 스크러버 미가동 표시다 |
| `expected.json`의 `price_spread_voyages` | `computePriceSpreadSavings`의 결과 |
| `prices.json`의 `price_spread`, `price_spread_krw_per_tonne` | VLSFO와 HSFO의 가격차(표시용) |

<p>표 6. 스크러버 자료의 위치</p>

풀의 온체인 이름은 32바이트 한도 때문에 "부산 스크러버 리스 1호"이고, "(모의)"가 붙은 이름은 `display_name_ko`에 있다.

### 8.1 선박과 설비

| 항목 | 값 | 근거 |
|---|---|---|
| 선박 | 알파 라온(모의), IMO 9900041(체크 디지트가 맞지 않는 모의 번호), Capesize 벌크선 180,000 DWT | 스크러버는 대형 벌크선 중심으로 장착된다(조사 문서 5절) |
| 설비 | 배기가스 세정장치(스크러버), `device_kind_code` 3 | 이 값이면 프로그램이 가격차 방식으로 산정한다 |
| 설비비 | 3,970,000,000원 [가정] | 개조 설치비 300만 달러 × 1,326.20원을 천만 원 단위로 내린 값. 공개 문헌의 개조 비용은 MR 탱커 약 250만 달러, VLCC 400만~450만 달러이고 케이프사이즈는 그 사이 크기다(조사 문서 표 1). 2023년 이후의 선종별 1차 자료는 확인하지 못했다 |
| 등가 보정 계수(`bau_bps`) | 420 (4.2%) [가정] | 1 − (40.5 ÷ 41.0) × (1 − 0.03). 저위발열량 비는 EU 기본값(HFO 40.5, LFO 41.0 MJ/kg)이고, 스크러버 구동의 추가 소모는 문헌 범위 1.5~3%의 상단 3%를 썼다. 추가 소모를 2%로 보면 3.2%이므로 4.2%는 절감액을 덜 인정하는 쪽이다 |
| 계량 오차 계수(`uncertainty_bps`) | 100 (1%) [가정] | 연료 유량계의 계량 오차로 둔 값 |
| 일 최대 소모량(`daily_max_fuel_kg`) | 75,000 kg/일 [가정] | 주기관 약 16,800 kW가 전부하로 24시간 돌 때의 소모량(175 g/kWh 기준 약 70.6 t)을 올림한 값. 프로그램은 구간마다 소모량 ≤ 일 최대 소모량 × 항해 시간 ÷ 24를 검사해 넘는 보고를 거절한다. 이 자료의 최대 구간 소모량은 24시간 환산 46.4 t이다 |
| 용선자 지급 비율(`charterer_share_bps`) | 5000 (50%) [가정] | 가격차 이익의 배분에는 표준 관행이 없다. 용선료 프리미엄 방식과 이익 분배 방식이 모두 있고, 50:50은 한 선사 대표의 공개 발언으로 확인되는 조건이다(조사 문서 4절) |
| 연료 | 가동 구간 HSFO, 미가동 구간 규제 적합유(VLSFO) [가정] | 항차의 연료 등급은 주 연료인 HFO로 적는다 |

<p>표 7. 스크러버 선박의 값과 근거</p>

풀의 목표 조달액은 설비비와 같은 3,970,000,000원(좌당 10,000원, 397,000좌)이다. 그 밖의 조건(1인 한도, 준비금·투자자·선주 비율, 전문투자자 선청약과 일반투자자 구성)은 첫 풀과 같다.

### 8.2 항차

| 항차 | 구간 | 시나리오 | 미가동 구간 |
|---|---|---|---|
| 9900041-1 | Ponta da Madeira → Rotterdam, 만선 | 전 구간 가동 | 없음 |
| 9900041-2 | Rotterdam → Saldanha Bay, 공선 | 일부 구간 미가동 | 출항 뒤 3일(개방형 세정수 배출이 금지된 항만·연안 해역 통과), 항해 중 3일(세정수 펌프 정비) [가정] |
| 9900041-3 | Saldanha Bay → Rotterdam, 만선 | 스크러버 고장 | 전 구간. 지급액 0 |

<p>표 8. 스크러버 항차</p>

- 하루 소모량은 3.1절의 식(절감률 없음)으로 만든다. 스크러버는 소모량을 줄이지 않는다. 속력-연료 관계는 13노트에서 만선 46.0 t/일(n 3.0), 공선 39.5 t/일(n 2.9), 잡음 3% [가정].
- 미가동 구간은 `scrubber_on` 0으로 적고 그 구간의 소모량은 규제 적합유로 본다. EU MRV 요약의 `fuel_consumed`에 HFO와 LFO를 나눠 적는다.
- 항로 거리는 근삿값이다 [가정].

### 8.3 산정식

`scripts/lib/savings.ts`의 `computePriceSpreadSavings(vessel, noon_reports, { vlsfo_price_krw_per_tonne, hsfo_price_krw_per_tonne })`가 참조 구현이고 프로그램의 `verify_voyage`가 같은 순서를 따른다. 가격은 `prices.json`의 `fuel_price_krw_per_tonne.LFO`(VLSFO, 1,062,286원/t)와 `HFO`(HSFO, 803,677원/t)다.

```
구간마다 위에서부터 처음 걸리는 사유 하나로 제외한다.
  hours_x10 < min_hours_x10          → short_hours
  beaufort & 0x80 ≠ 0                → scrubber_off

Q (actual_fuel_kg)   = Σ fuel_10kg × 10                    (통과한 구간의 고유황유)
대체 연료비            = floor( Q × VLSFO × (10000 − bau_bps) / 10^7 )
실제 연료비            = floor( Q × HSFO / 1000 )
차이                  = floor( max(0, Q × VLSFO × (10000 − bau_bps) − Q × HSFO × 10000) / 10^7 )
fuel_saving_krw      = floor( 차이 × (10000 − uncertainty_bps) / 10000 )
payable_krw          = floor( fuel_saving_krw × charterer_share_bps / 10000 )
creditable_saving_kg = floor( Q × (10000 − uncertainty_bps) / 10000 )     (표시용)
```

- 대체 연료비와 실제 연료비는 표시용 값이다. 절감액은 두 값을 따로 내림한 뒤 빼지 않고, 차이를 먼저 구해 한 번만 내림한다. 그래서 두 표시값의 차가 `차이`보다 1원 클 수 있다.
- 소모량에 가격차를 그대로 곱하면 발열량 차이와 스크러버 구동 소모만큼 과대 계상된다. 등가 보정 계수는 대체 연료비 쪽에만 적용한다.
- 가격차는 고정값이 아니다. 2020년 이후 톤당 67.5달러(2020-11)에서 420.5달러(2022-05) 사이를 움직였다(조사 문서 3절). 이 자료의 가격차는 195달러/t(258,609원/t)이고, 가격차가 닫히거나 뒤집히면 절감액은 0이다.
- CO2 회피량과 배출권 절감액은 0이다. 스크러버는 CO2를 줄이지 않는다.

`expected.json`의 기대값은 다음과 같다.

| 항차 | 유효 / 제외 구간 | Q (kg) | 대체 연료비(원) | 실제 연료비(원) | 절감액(원) | 지급액(원) |
|---|---|---|---|---|---|---|
| 9900041-1 | 13 / 2 | 525,330 | 534,612,574 | 422,195,638 | 111,292,766 | 55,646,383 |
| 9900041-2 | 13 / 7 | 512,620 | 521,677,989 | 411,980,903 | 108,600,114 | 54,300,057 |
| 9900041-3 | 0 / 22 | 0 | 0 | 0 | 0 | 0 |

<p>표 9. 스크러버 항차의 기대값</p>
