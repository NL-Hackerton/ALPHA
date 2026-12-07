# ALPHA

선박 에너지 절감 설비가 실제로 아낀 연료비와 배출권 비용을 운항 데이터로 항차마다 검증하고, 검증된 절감액만 투자자와 선주에게 분배하는 Solana 검증·분배 계층이다.

부산 블록체인 해커톤 2026 · TRACK 01 Busan RWA 출품작이다.

| 항목 | 값 |
|---|---|
| 라이브 데모 | <!-- TODO-LIVE-URL --> 제출 전 입력 |
| 프로그램 ID | `AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen` ([Solana Explorer](https://explorer.solana.com/address/AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen?cluster=devnet)) <!-- TODO-DEVNET-DEPLOY --> |
| 클러스터 | Solana devnet(시연용). 이 문서의 실측값은 로컬 검증자에서 잰 값이다 |
| 데모 영상 | <!-- TODO-DEMO-VIDEO --> 제출 전 입력 |
| 피칭 영상 | <!-- TODO-PITCH-VIDEO --> 제출 전 입력 |
| 소개서 | <!-- TODO-DECK --> 제출 전 입력 |
| 프로그램 규격 | [docs/PROGRAM.md](docs/PROGRAM.md) |
| 트랜잭션 서명 표 | [docs/TX-LINKS.md](docs/TX-LINKS.md) |

라이브 데모는 지갑 설치 없이 `새 데모 시작` 버튼 하나로 시작한다. 방문자마다 풀이 새로 만들어지고, 투자자·데이터 제공자·검증기관·용선자·계좌관리기관 화면을 차례로 돌며 실제 트랜잭션을 보낸다([5절](#5-데모-따라-하기)).

<!-- TODO-SCREENSHOTS -->
| 개요 | 검증기관 |
|---|---|
| ![개요 화면](docs/images/overview.png) | ![검증기관 화면](docs/images/verify.png) |

이 저장소에서 모의인 것은 다음과 같다. 항차 운항 데이터(noon report), 선박명과 IMO 번호, 원화 토큰 tKRW, 역할 키(선주·용선자·데이터 제공자·검증기관·계좌관리기관)는 모두 시연용 모의다. 법률 검토와 현업 검증은 받지 않았다([11절](#11-한계와-범위-밖)).

## 목차

1. [문제와 구조](#1-문제와-구조)
2. [절감량 산정](#2-절감량-산정)
3. [분배](#3-분배)
4. [온체인 설계](#4-온체인-설계)
5. [데모 따라 하기](#5-데모-따라-하기)
6. [온체인 증거](#6-온체인-증거)
7. [데이터](#7-데이터)
8. [로컬 실행과 재현](#8-로컬-실행과-재현)
9. [devnet 배포 절차](#9-devnet-배포-절차)
10. [저장소 구조](#10-저장소-구조)
11. [한계와 범위 밖](#11-한계와-범위-밖)
12. [오픈소스와 AI 도구](#12-오픈소스와-ai-도구)
13. [참고 자료](#13-참고-자료)

## 1. 문제와 구조

정기용선에서는 에너지 절감 설비(로터세일, 공기윤활, PBCF 등)의 설치비를 선주가 내고, 그 설비가 줄인 연료비와 배출권 비용은 연료와 배출권을 부담하는 용선자에게 간다. BIMCO Energy Saving Device Retrofit Addendum 2026은 이 배분과 성능 평가 방법을 당사자가 Schedule II에 합의하도록 계약의 틀을 두었다. 합의한 방법대로 절감을 계산하고 그 결과대로 돈을 나누는 실행 부분은 당사자에게 남아 있다.

| 구분 | 내용 |
|---|---|
| ALPHA가 하는 일 | 항차별 절감량 검증(등록된 기준선과 제출된 운항보고로 프로그램이 계산한다) |
| | 검증된 절감액 가운데 약정분만 용선자에게서 받아 수수료, 준비금, 투자자, 선주로 분배 |
| | 분배 명부(보유 좌수)의 유지와 법적 장부 수량과의 총량 대사 |
| ALPHA가 하지 않는 일 | 증권의 발행, 유통, 계좌관리. 이 일은 인가받은 기관이 자기 원장에서 한다 |
| | 투자자 적격 판단. 계좌관리기관이 정한 결과를 명부에 반영할 뿐이다 |
| | 운항 데이터의 진위 확인. 원본 파일의 해시를 남겨 대조할 수 있게 할 뿐이다 |

Solana는 법적 토큰증권 계좌부가 아니다. 온체인의 ALPHA 단위는 증권이 아니라 법적 장부의 보유 수량을 비추는 분배 명부이며, 계좌관리기관이 `reconcile_supply`로 법적 장부 수량과 대사한다.

```mermaid
flowchart LR
  INV[투자자]
  OWN[선주]
  CHA[용선자]
  DP[데이터 제공자]
  VER[검증기관]
  AM[계좌관리기관]

  subgraph P[ALPHA 프로그램 · Solana]
    REG[분배 명부<br/>동결된 Token-2022 단위]
    VOY[항차 계정<br/>noon report · 산정 결과]
    VAULT[분배 금고 · 준비금 금고]
  end

  INV == "청약 대금 tKRW" ==> P
  P == "설비 대금(풀 활성화)" ==> OWN
  CHA == "검증된 절감액의 약정분" ==> VAULT
  VAULT == "투자자 몫(청구)" ==> INV
  VAULT == "선주 몫" ==> OWN

  DP -. "운항보고 제출" .-> VOY
  VER -. "승인 또는 반려" .-> VOY
  VOY -. "인정 절감량 · 지급액" .-> VAULT
  AM -. "적격 승인 · 청약과 명의 변경 반영 · 총량 대사" .-> REG
  REG -. "보유 좌수 비례" .-> VAULT
```

<p>그림 1. 돈의 흐름(굵은 선)과 데이터의 흐름(점선). 원화는 시험용 토큰 tKRW다</p>

## 2. 절감량 산정

산정은 `verify_voyage` 안에서 프로그램이 한다. 검증기관은 승인 여부와 가격만 넣고 절감량 숫자를 입력하지 않는다. 방법은 Gold Standard의 선박 개조 에너지 효율 방법론(기본 모형: 속력 회귀와 제외 필터)을 따르고, 보수 계수는 이 구현이 더한 장치다.

| 요소 | 내용 |
|---|---|
| 기준선 곡선 | 개조 전 noon report로 맞춘 속력-연료 곡선 `FC = a × V^n`을 16개 격자점(kg/일)으로 선박 계정에 고정한다. 만선과 공선 두 벌이다. 결정계수가 0.8 이하인 곡선은 등록이 거절된다 |
| 제외 조건 | 보퍼트 6 초과, 항해 23시간 미만, 유효 속력 범위 밖인 날은 기준선과 실제 양쪽에서 뺀다 |
| 자연 개선분 | `bau_bps` 100. 설비가 없어도 생겼을 개선분으로 보고 기준선에서 1%를 뺀다 |
| 보수 계수 | `uncertainty_bps`. 기준선 회귀 잔차에서 구한 90% 단측 하한까지 기준선을 낮춘다([data/README.md](data/README.md) 5절) |
| 지급액 | 연료비 절감액과 배출권 절감액의 합에 용선자 지급 비율(`charterer_share_bps`)을 곱한다 |

```
기준선(kg)        = Σ 통과한 날의 [곡선 보간값(속력) × 항해 시간 / 24]
보정 기준선       = floor(기준선 × (10000 − bau_bps) × (10000 − uncertainty_bps) / 10^8)
인정 절감량       = max(0, 보정 기준선 − 실제 소모량)
CO2 감축량        = floor(인정 절감량 × 배출계수 / 1000)
연료비 절감액     = floor(인정 절감량 × 연료 가격(원/t) / 1000)
배출권 절감액     = floor(CO2 감축량 × EU 적용 비율(bps) × EUA 가격(원/t) / 10^7)
지급액            = floor((연료비 절감액 + 배출권 절감액) × charterer_share_bps / 10000)
```

부동소수점은 쓰지 않는다. 곱은 `u128`로 올리고 나눗셈은 내림한다. 전체 식과 반올림 규칙은 [docs/PROGRAM.md](docs/PROGRAM.md) 4절에 있다.

### 검산 예시: 모의 항차 `9900014-1`

알파 가람(모의), 로터세일 2기, 만선, 리처즈베이 → 로테르담. 값은 `data/vessels.json`, `data/voyages/9900014-1.json`, `data/expected.json`에서 가져왔다.

| 단계 | 계산 | 값 |
|---|---|---|
| 입력 | noon report 25건 가운데 통과 20건, 제외 5건(기상 2, 시간 부족 2, 속력 범위 밖 1) | |
| 계수 | `bau_bps` 100, `uncertainty_bps` 166, `charterer_share_bps` 9000, LFO 배출계수 3.151, EU 적용 비율 5000(역외 → 역내) | |
| 가격(기준일 2026-12-04) | 연료 1,062,286원/t, EUA 119,780원/t | |
| 기준선 | 통과한 20일의 곡선 보간값 합 | 532,543 kg |
| 보정 기준선 | floor(532,543 × 9,900 × 9,834 / 10^8) | 518,465 kg |
| 실제 소모량 | 통과한 20일의 소모량 합 | 500,890 kg |
| 인정 절감량 | 518,465 − 500,890 | 17,575 kg |
| CO2 감축량 | floor(17,575 × 3,151 / 1,000) | 55,378 kg |
| 연료비 절감액 | floor(17,575 × 1,062,286 / 1,000) | 18,669,676원 |
| 배출권 절감액 | floor(55,378 × 5,000 × 119,780 / 10^7) | 3,316,588원 |
| 지급액 | floor((18,669,676 + 3,316,588) × 9,000 / 10,000) | 19,787,637원 |

<p>표 1. 모의 항차 9900014-1의 산정. 설비의 생성 절감률은 8%이고 인정 절감률은 기준선의 3.3%다. 자연 개선분과 보수 계수를 먼저 빼기 때문이다</p>

### 참조 구현과 교차 검증

| 구현 | 위치 | 연산 |
|---|---|---|
| 프로그램 | `programs/alpha/src/math.rs`(`voyage_totals`, `compute_saving`) | Rust `u128` 정수 |
| 참조 구현 | `scripts/lib/savings.ts`(`computeSavings`), 웹은 그 사본 `web/src/chain/reference/savings.ts` | TypeScript BigInt |

두 구현은 같은 순서의 정수 연산을 한다. `programs/alpha/tests/data_crosscheck.rs`가 `data/`의 선박 3척과 항차 7건을 프로그램에 그대로 넣고, 항차 계정에 저장된 11개 값이 `data/expected.json`(참조 구현의 결과)과 1 단위까지 같은지 비교한다. 웹 화면은 체인에서 읽은 값으로 참조 구현을 다시 돌려 "참조 구현 일치"를 표시한다.

## 3. 분배

`settle_voyage`는 용선자의 tKRW 계정에서 지급액을 받아 같은 트랜잭션에서 네 몫으로 나눈다. 투자자 몫은 분배 금고에 쌓이고 투자자가 `claim`으로 보유 좌수에 비례해 가져간다.

```
수수료   = floor(지급액 × fee_bps / 10000)
준비금   = min(floor((지급액 − 수수료) × reserve_bps / 10000), 준비금 목표까지 남은 금액)
투자자   = floor((지급액 − 수수료 − 준비금) × investor_bps / (investor_bps + owner_bps))
선주     = 지급액 − 수수료 − 준비금 − 투자자
```

데모 풀의 설정(수수료 2%, 준비금 5%, 투자자 80.75%, 선주 14.25%)으로 표 1의 지급액 19,787,637원을 나누면 수수료 395,752원, 준비금 969,594원, 투자자 15,658,947원, 선주 2,763,344원이다. 네 몫의 합은 지급액과 같다. 469,000좌가 팔린 풀에서 3,000좌를 가진 투자자의 청구액은 100,163원이다.

## 4. 온체인 설계

프로그램은 Anchor 1.1.2로 썼고 명령 12개, 계정 5종, 이벤트 13종, 오류 33종이다. 계정 필드, PDA 시드, 명령별 계정 표, 이벤트, 오류 코드는 [docs/PROGRAM.md](docs/PROGRAM.md)에 있다.

### 계정

| 계정 | 내용 |
|---|---|
| `Config` | 관리자, 계좌관리기관, 정산 토큰(tKRW) 민트, 수수료 계정과 비율. 프로그램당 하나 |
| `Pool` | 설비 풀. 1좌 가격, 목표 수량, 일반투자자 1인 한도, 분배 비율, 좌당 누적 분배액, 총량 대사 기록. 분배 명부 민트와 금고 세 개(청약, 분배, 준비금)의 권한자 |
| `Vessel` | 선박과 설비, 역할 키(선주, 용선자, 데이터 제공자, 검증기관), 기준선 곡선 두 벌, 필터와 계수, 누계 |
| `Voyage` | 항차 요약, noon report(최대 40건), 원본 파일 해시, 산정 결과, 분배 내역, 서명자와 시각 |
| `Investor` | 지갑별 적격 여부, 투자자 구분, 보유 좌수, 청구 가능액과 청구 누계 |

### 명령

| 명령 | 서명자 | 하는 일 |
|---|---|---|
| `initialize_config` | 관리자(프로그램 업그레이드 권한자) | 설정 계정을 만든다 |
| `create_pool` | 관리자 | 풀, 분배 명부 민트(Token-2022), 금고 세 개를 만든다 |
| `register_vessel` | 관리자 | 선박, 역할 키, 기준선 곡선, 필터와 계수를 등록한다 |
| `approve_investor` | 계좌관리기관 | 지갑의 적격 여부와 투자자 구분을 정한다. 다시 호출해 해제한다 |
| `subscribe` | 투자자 + 계좌관리기관 | 청약 대금을 청약 금고로 옮기고 명부에 좌수를 반영한다 |
| `activate_pool` | 관리자 | 청약을 닫고 청약 대금을 설비 대금 수령 계정으로 보낸다 |
| `submit_voyage` | 데이터 제공자 | 항차 요약과 noon report, 원본 파일 해시를 기록한다 |
| `verify_voyage` | 검증기관 | 승인하면 절감량과 지급액을 산정해 저장한다. 반려하면 사유 코드를 남긴다 |
| `settle_voyage` | 용선자 | 지급액을 입금하고 수수료, 준비금, 투자자, 선주로 나눈다 |
| `claim` | 투자자 | 보유 좌수에 비례한 분배금을 분배 금고에서 받는다 |
| `transfer_units` | 보내는 투자자 + 계좌관리기관 | 법적 장부의 명의 변경을 명부에 반영한다 |
| `reconcile_supply` | 계좌관리기관 | 법적 장부 수량과 명부 공급량을 비교해 기록한다 |

<p>표 2. 명령. 계정을 만드는 명령은 역할 서명자와 별도로 수수료·임대료를 내는 `payer`(릴레이어)를 받는다</p>

### 거절 사례

| 상황 | 오류 이름 |
|---|---|
| 일반투자자가 1인 한도를 넘겨 청약하거나 넘게 받는다 | `InvestorCapExceeded` (6003) |
| 목표 수량을 넘겨 청약한다 | `PoolFull` (6004) |
| 적격이 해제된 지갑으로 명의를 옮긴다 | `NotEligible` (6002) |
| 승인된 적 없는 지갑으로 명의를 옮긴다 | Anchor `AccountNotInitialized` (3012) |
| 지갑이 명부 단위를 Token-2022 프로그램으로 직접 보낸다 | Token-2022 `AccountFrozen` (17) |
| 항차를 순번을 건너뛰어 제출한다 | `InvalidVoyageNumber` (6020) |
| noon report 합계가 항차 요약과 1% 넘게 다르다 | `ReportMismatch` (6006) |
| 등록된 데이터 제공자·검증기관·용선자가 아닌 키로 서명한다 | `UnauthorizedProvider` (6005), `UnauthorizedVerifier` (6007), `UnauthorizedCharterer` (6012) |
| 검증되지 않은 항차를 정산한다 | `VoyageNotVerified` (6008) |
| 정산된 항차를 다시 정산한다 | `AlreadySettled` (6009) |
| 청구할 분배금이 없는데 청구한다 | `NothingToClaim` (6010) |
| 기준선 곡선의 결정계수가 0.8 이하다 | `BaselineFitTooWeak` (6028) |

<p>표 3. 주요 거절 사례. 전체 오류 표는 docs/PROGRAM.md 7절에 있다</p>

### 설계 선택

| 선택 | 이유 |
|---|---|
| Token-2022 기본 동결(DefaultAccountState = Frozen) | 명부 단위의 보유 계정은 만들어질 때부터 동결 상태다. 지갑끼리 직접 보낼 수 없으므로 명부는 프로그램 명령으로만 바뀐다 |
| Token-2022 영구 위임자(PermanentDelegate = 풀 PDA) | 명의 변경은 프로그램이 양쪽 계정을 잠깐 해동하고 영구 위임 권한으로 옮긴 뒤 다시 동결한다. 계좌관리기관의 공동 서명이 있어야 한다 |
| 투자자 구분 | `tier` 1은 일반투자자로 1인 한도(`investor_cap_krw`, 발행 총액의 5% 이내)가 적용된다. `tier` 2는 전문투자자로 한도가 없다. 구분은 계좌관리기관이 지정하며 프로그램은 근거를 확인하지 않는다 |
| 릴레이어 수수료 대납 | 트랜잭션 수수료와 계정 임대료는 릴레이어가 낸다. 투자자와 역할 키는 SOL 없이 서명만 한다 |
| 온체인 정수 산정 | 등록된 곡선과 제출된 보고에서 프로그램이 계산하므로 같은 입력이면 누구나 같은 값을 다시 계산할 수 있다 |
| 검증이 정산의 전제 | `settle_voyage`는 `Verified` 상태의 항차만 받는다. 인정 절감량이 0이면 지급액도 0이다 |

## 5. 데모 따라 하기

지갑 확장 프로그램과 SOL은 필요 없다. 투자자 키는 브라우저가 만들어 보관하고, 나머지 역할 키는 서버가 보관해 버튼을 누르면 그 역할로 서명한다. 화면 제목 옆의 `데모 역할 키로 서명` 태그가 이를 표시한다.

### 세션 풀의 구성

`새 데모 시작`을 누르면 방문자 전용 풀이 트랜잭션 9건으로 만들어진다(로컬 검증자에서 1.1초, 릴레이어 부담 0.044636 SOL).

| 항목 | 값 |
|---|---|
| 풀 | 모의 선박 3척(로터세일, 공기윤활, PBCF), 목표 471,000좌, 1좌 10,000원 |
| 선청약 | 전문투자자 463,500좌(한도 미적용), 일반투자자 B 2,500좌. 풀 잔여 5,000좌 |
| 방문자 | 일반투자자로 적격 승인된 지갑, tKRW 50,000,000원, 1인 한도 30,000,000원(3,000좌) |
| 상대 지갑 | 일반투자자 B(500좌까지 받을 수 있다), 적격 해제 지갑, 미승인 지갑 |
| 항차 | 미제출 상태의 모의 항차 7건. 용선자 계정에는 전 항차의 지급액만큼 tKRW가 들어 있다 |
| 유지 | 세션 쿠키는 7일간 유효하다. 세션 생성은 접속 주소당 하루 20회, 서버 전체로 시간당 30회까지다 |

세션이 없을 때는 기준 풀이 보인다. 기준 풀은 전 흐름을 미리 거친 조회용 풀로, 항차 7건 가운데 5건이 정산, 1건이 검증 후 미정산, 1건이 반려 상태다.

### 순서

| # | 화면 | 누를 것 | 볼 것 |
|---|---|---|---|
| 1 | 개요 `/` | 없음 | 기준 풀의 검증 절감 누계, 총량 대사, EU MRV 공개값(실제 공개 데이터) |
| 2 | 풀 표시줄 | `새 데모 시작` | 대화 상자의 풀 생성, 선박 등록, 적격 승인이 확정으로 바뀐다. 태그가 `내 풀`로 바뀐다 |
| 3 | 투자자 `/invest` | 수량 3,001좌로 `청약 반영` | 거절. 1인 한도 30,000,000원 초과(`InvestorCapExceeded`) |
| 4 | 투자자 | 수량 3,000좌로 `청약 반영` | 확정. 내 계정의 보유 좌수와 tKRW 잔액 |
| 5 | 계좌관리기관 `/registry` | `풀 활성화` | 풀 상태가 Active로 바뀌고 청약 대금이 선주 계정으로 나간다 |
| 6 | 데이터 제공자 `/report` | `운항보고 제출` | noon report 합과 항차 요약의 일치 표시, 제출 확정. 항차는 순번대로만 제출된다 |
| 7 | 용선자 `/settle` | `지급액 입금` | 거절. 검증되지 않은 항차(`VoyageNotVerified`) |
| 8 | 검증기관 `/verify` | `기준선 계수` 탭, `검증 승인` | 속력-연료 곡선, 승인 뒤 `절감량 산정` 탭의 기대 소모량·실제 소모량·인정 절감량·용선자 지급액, 참조 구현 일치 |
| 9 | 용선자 | `지급액 입금` | 정산 확정. 분배 결과의 수수료, 준비금, 투자자, 선주 금액 |
| 10 | 투자자 | `청구` 탭의 `청구` | 청구 확정. tKRW 잔액 증가 |
| 11 | 투자자 | `명의 변경 반영` 탭 | 일반투자자 B에게 100좌는 확정, 500좌는 받는 쪽 한도 초과, 적격 해제 지갑은 `NotEligible`, 미승인 지갑은 `AccountNotInitialized` |
| 12 | 투자자 | `지갑 직접 전송` | 거절. 동결된 계정(`AccountFrozen`) |
| 13 | 계좌관리기관 | `대사 실행`, `적격 승인`, `적격 해제` | 법적 장부 수량과 명부 공급량의 일치·불일치 기록, 명부의 적격 태그 |
| 14 | 기록 `/tx` | 없음 | 모든 트랜잭션의 서명, 결과, 수수료, 연산량, 탐색기 링크. 거절된 트랜잭션도 서명이 체인에 남는다 |

<p>표 4. 데모 순서. 화면 문구는 web/src의 것이다</p>

알파 나래(모의)의 항차 3은 공기윤활 압축기 고장 사례다. 항차 1~3을 차례로 제출한 뒤 항차 3을 승인하면 인정 절감량 0, 지급액 0원으로 확정된다.

화면 점검 기록은 [docs/QA-REPORT.md](docs/QA-REPORT.md)에 있다. 점검은 로컬 검증자에 한정된다.

## 6. 온체인 증거

세션 하나를 끝까지 진행한 트랜잭션 50건(성공 40건, 거절 10건)의 서명, 수수료, 연산량은 [docs/TX-LINKS.md](docs/TX-LINKS.md)에 있다. 이 표는 `pnpm e2e:<cluster>`의 실행 기록에서 `pnpm tx-links:<cluster>`가 만든다. 프로그램이 거절하는 트랜잭션도 사전 시뮬레이션 없이 보내 서명이 체인에 남는다. 결과를 바꿀 수 없는 반복 호출(정산된 항차의 재정산, 검증된 항차의 재검증 등)은 웹 서버가 보내기 전에 거부하며 트랜잭션이 생기지 않는다.

지금 표의 값은 로컬 검증자의 것이다. 로컬 서명은 공개 탐색기에서 열리지 않는다. devnet 실행 뒤 아래 표의 devnet 열과 `docs/TX-LINKS.md`를 바꾼다.

### 항차 한 건(`9900014-1`)의 네 단계

| 단계 | 명령 | 수수료(lamports) | 연산량(CU) | 로컬 검증자 서명 | devnet 서명 |
|---|---|---|---|---|---|
| 운항보고 제출 | `submit_voyage` | 10,000 | 54,247 | `5fM2qb68…YP8a` | <!-- TODO-DEVNET-TX --> 제출 전 입력 |
| 검증 승인 | `verify_voyage` | 10,000 | 48,381 | `bqk71gSd…RSSN` | <!-- TODO-DEVNET-TX --> 제출 전 입력 |
| 정산 | `settle_voyage` | 10,000 | 114,659 | `2czkpkNV…g23D` | <!-- TODO-DEVNET-TX --> 제출 전 입력 |
| 분배금 청구 | `claim` | 10,000 | 31,633 | `3QmRsiwk…q5up` | <!-- TODO-DEVNET-TX --> 제출 전 입력 |

### 거절 3종

| 상황 | 명령 | 오류 | 로컬 검증자 서명 | devnet 서명 |
|---|---|---|---|---|
| 한도 초과 청약 | `subscribe` | `InvestorCapExceeded` (6003) | `42p5F7Fs…9CLx` | <!-- TODO-DEVNET-TX --> 제출 전 입력 |
| 미검증 항차 정산 | `settle_voyage` | `VoyageNotVerified` (6008) | `2HC3By3T…NrpS` | <!-- TODO-DEVNET-TX --> 제출 전 입력 |
| 미적격 지갑 이전 | `transfer_units` | `NotEligible` (6002) | `4TWYUhxa…oUmj` | <!-- TODO-DEVNET-TX --> 제출 전 입력 |

<p>표 5·6. 서명의 전체 값과 탐색기 링크는 docs/TX-LINKS.md에 있다</p>

### 실측 비용

| 항목 | 값 | 측정 |
|---|---|---|
| `verify_voyage`(noon report 25건의 절감량 산정) | 10,000 lamports, 48,381 CU | 로컬 검증자 |
| `settle_voyage`(4자 분배) | 10,000 lamports, 114,659 CU | 로컬 검증자 |
| 검증과 정산의 합 | 20,000 lamports(0.000020 SOL), 163,040 CU | 로컬 검증자 |
| `verify_voyage`(noon report 최대 40건) | 57,495 CU | LiteSVM 테스트 |
| `submit_voyage`(noon report 40건) 트랜잭션 크기 | 705바이트(한도 1,232바이트) | LiteSVM 테스트 |
| 세션 생성(트랜잭션 9건) | 1.1초, 0.044636 SOL(수수료와 계정 임대료) | 로컬 검증자 |
| 항차 1건 흐름(세션 생성과 거절 시연 포함) | 0.050070 SOL | 로컬 검증자 |
| 세션 완주(항차 7건 제출·검증·정산, 청구 2회 포함 50건) | 0.085077 SOL | 로컬 검증자 |

<p>표 7. 실측 비용. 수수료 10,000 lamports는 서명 2개(릴레이어와 역할 키)의 기본 수수료다. 계정을 찾는 연산 때문에 연산량은 실행마다 수천 CU 범위에서 달라질 수 있다</p>

## 7. 데이터

| 구분 | 파일 | 내용 |
|---|---|---|
| 실제 공개 데이터 | `data/mrv-public.json` | EMSA THETIS-MRV 2025년 보고분 공개본(v106, 2026-12-08 받음)의 집계. 전체 보고 17,528척, 한국선급(Korean Register) 검증 선박 369척의 연료 1,012,030t과 EU ETS 대상 CO2 1,692,873t, 벌크선 4,886척의 분포, 표본 5척. 집계 방법과 원본의 SHA-256은 [research/mrv-public.md](research/mrv-public.md)에 있다 |
| 실제 조사값 | `data/prices.json` | EUA 84.01유로/t(2026-12-04 정산가), 싱가포르 VLSFO 801달러/t과 HSFO 606달러/t(2026-12 월중 평균), 환율. 출처는 파일 안과 [data/README.md](data/README.md) 표 5에 있다 |
| 모의 데이터 | `data/vessels.json`, `data/baseline/*.csv`, `data/voyages/*` | 선박 3척, 개조 전 기준선 자료, 개조 후 항차 7건의 noon report. 선명에 "(모의)"를 붙였고 IMO 번호는 체크 디지트가 맞지 않는 수다 |
| 산정 기대값 | `data/expected.json` | 참조 구현이 항차마다 낸 결과. 프로그램 테스트와 웹 화면이 대조한다 |

EU MRV 공개본에는 선박별 연간 합계만 있고 항차별·일별 값이 없다. 그래서 공개값은 규모의 근거로만 쓰고, 항차 운항보고는 모의로 만들었다. 가격 기준일(2026-12-04)은 모든 모의 항차에 같은 값을 쓴다. 모의 항차의 운항 시기와 가격 기준일은 맞춘 것이 아니다.

| 명령 | 하는 일 |
|---|---|
| `pnpm gen:data` | `scripts/gen-data.ts`가 고정 시드로 `data/` 아래 모의 파일을 다시 만든다. 같은 명령은 같은 바이트를 낸다 |
| `pnpm check:data` | 파일을 읽어 회귀와 산정을 다시 하고 조건을 확인한다(307개 확인) |
| `pnpm sync:data` | IDL, 데이터, 참조 구현을 `web/src/chain/`으로 복사한다. `--check`를 붙이면 사본이 낡았는지만 본다 |

`data/mrv-public.json`을 만드는 스크립트는 저장소에 없다. 원본 Excel에서 뽑은 방법은 `research/mrv-public.md`에 글로 적었다.

## 8. 로컬 실행과 재현

### 필요한 도구

| 도구 | 확인한 버전 |
|---|---|
| Rust | 1.89.0(`rust-toolchain.toml`이 고정) |
| Solana CLI(Agave) | 3.1.10(`cargo-build-sbf` 3.1.10, platform-tools v1.52) |
| Anchor CLI | 1.1.2 |
| Node.js | v26.14.0. 테스트와 스크립트가 TypeScript 파일을 직접 실행한다 |
| pnpm | 10.33.0 |

### 빌드와 테스트

```bash
pnpm install                 # 루트 스크립트의 의존성
pnpm --dir web install       # 웹 앱의 의존성

anchor build                 # target/deploy/alpha.so, target/idl/alpha.json
cargo test -p alpha          # 프로그램 테스트 52건(LiteSVM이 alpha.so를 읽는다)
pnpm check:data              # 모의 데이터와 참조 구현 검산
pnpm sync:data --check       # 웹 쪽 사본이 최신인지 확인
pnpm --dir web test          # 웹 테스트 12건
pnpm typecheck               # 루트 스크립트의 형 검사
```

새로 받은 저장소에서는 프로그램 키 파일이 없어 `anchor build`가 `target/deploy/alpha-keypair.json`을 새로 만든다. 빌드와 테스트, 로컬 검증자 실행은 소스에 적힌 프로그램 ID를 쓰므로 그대로 된다(추적 파일만 복사한 폴더에서 `anchor build`와 `cargo test -p alpha`를 돌려 확인했다).

| 테스트 | 건수 | 내용 |
|---|---|---|
| `programs/alpha/src/` 단위 테스트 | 17 | 산정식과 분배식의 손 계산 대조, 경계값 |
| `tests/data_crosscheck.rs` | 1 | 모의 항차 7건의 온체인 산정값과 참조 구현 기대값의 일치 |
| `tests/flow.rs` | 10 | 청약부터 청구, 이전, 대사까지의 흐름과 금액 |
| `tests/rejections.rs` | 24 | 거절 경로와 입력 검증 |
| `web`(`node --test`) | 12 | 표시 형식, 풀 ID 검증, 세션 토큰, 호출 한도와 세션 한도, 요청 출처 검사 |

<p>표 8. 테스트. `cargo test -p alpha`는 52건, `pnpm --dir web test`는 12건이 통과한다</p>

### 로컬 검증자와 웹 앱

```bash
pnpm localnet                # 터미널 1: 프로그램을 올린 로컬 검증자(127.0.0.1:8899). 켜 둔다
pnpm setup:localnet          # 터미널 2: 역할 키, tKRW 민트, 설정 계정, web/.env.local
pnpm seed:localnet           # 기준 풀 생성(전 흐름을 거친 조회용 풀)
pnpm e2e:localnet            # 세션 하나를 끝까지 실행(트랜잭션 50건, 확인 363개)
pnpm tx-links:localnet       # docs/TX-LINKS.md 생성
pnpm --dir web dev           # http://localhost:3000
```

- `pnpm localnet`은 시작할 때마다 원장을 지운다. 다시 띄운 뒤에는 `pnpm setup:localnet`과 `pnpm seed:localnet`을 다시 돌린다.
- 역할 키와 환경 파일은 git에서 빠진 `.private/` 아래와 `web/.env.local`에 만들어진다. 없으면 스크립트가 새로 만든다.
- 운영 빌드는 `pnpm --dir web build` 뒤 `pnpm --dir web start`다.

## 9. devnet 배포 절차

`scripts/deploy-devnet.sh`(`pnpm deploy:devnet`)가 배포와 초기화를 한 번에 한다.

| 순서 | 명령 | 하는 일 |
|---|---|---|
| 1 | `anchor build` | 프로그램 빌드 |
| 2 | `pnpm deploy:devnet` | 배포자 잔액 확인(프로그램 임대료의 2배 + 0.5 SOL), `solana program deploy`, 이어서 `pnpm setup:devnet`(역할 키, tKRW 민트, `initialize_config`) |
| 3 | `pnpm seed:devnet` | 기준 풀 생성 |
| 4 | `pnpm e2e:devnet`, `pnpm tx-links:devnet` | 전 흐름 실행과 `docs/TX-LINKS.md` 갱신 |
| 5 | 웹 앱 호스팅 | `setup:devnet`이 만든 환경 변수(`ALPHA_CLUSTER`, `ALPHA_RPC_URL`, `ALPHA_SETTLEMENT_MINT`, `ALPHA_REFERENCE_POOL_ID`, `ALPHA_SESSION_SECRET`, 역할 키)를 호스팅 환경에 넣는다. 설정은 [docs/DEPLOY.md](docs/DEPLOY.md)에 있다 |

- 스크립트는 `.private/keys/` 아래의 배포자 키(`deployer.json`), 프로그램 키(`alpha-program-keypair.json`), 관리자 키(`roles/admin.json`)를 읽는다. 이 파일들은 저장소에 없다. 다른 사람이 같은 프로그램 ID로 배포할 수는 없으며, 자기 키로 배포하려면 `programs/alpha/src/lib.rs`의 `declare_id!`, `Anchor.toml`, 두 셸 스크립트의 `PROGRAM_ID`를 자기 프로그램 주소로 바꿔야 한다.
- `initialize_config`는 프로그램 업그레이드 권한자만 호출할 수 있어, 배포 때 업그레이드 권한을 관리자 키로 두고 곧바로 초기화한다.
- `ALPHA_RPC_URL` 환경 변수로 RPC 주소를 바꾼다. 기본값은 공개 devnet 주소다.

## 10. 저장소 구조

| 경로 | 내용 |
|---|---|
| `programs/alpha/` | Solana 프로그램(Anchor). `src/math.rs`가 산정식과 분배식, `src/instructions/`가 명령 12개, `tests/`가 LiteSVM 테스트 |
| `web/` | Next.js 웹 앱. `src/app/`이 역할 화면과 API, `src/chain/`이 체인 계층(IDL, 조회, 트랜잭션 조립, 참조 구현), `src/server/`가 세션과 호출 한도 |
| `scripts/` | 데이터 생성(`gen-data.ts`), 사본 동기화(`sync-data.ts`), 클러스터 준비(`setup-cluster.ts`, `seed-reference.ts`), 전 흐름 실행(`e2e.ts`), 서명 표 생성(`tx-links.ts`), 로컬 검증자와 devnet 배포 셸 스크립트 |
| `data/` | EU MRV 공개값 집계, 가격, 모의 선박·기준선·항차, 산정 기대값. 설명은 `data/README.md` |
| `docs/` | 프로그램 규격(`PROGRAM.md`), 서명 표(`TX-LINKS.md`), 화면 점검 기록(`QA-REPORT.md`), 웹 앱 배포 설정(`DEPLOY.md`), 소개서 디자인 기준(`design-reference.md`), 영상 대본(`scripts/`) |
| `research/` | 도메인 근거와 출처(`domain-esd.md`), EU MRV 공개본 집계 기록(`mrv-public.md`) |
| `deck/` | 소개서 장표를 HTML에서 PDF로 만드는 빌드 |
| `video/` | 데모 영상 녹화와 합성, 피칭 영상 내레이션과 합성 스크립트 |
| `assets/` | 데모 영상 배경 음악의 생성 기록 |

## 11. 한계와 범위 밖

| 항목 | 내용 |
|---|---|
| 법률 검토 전 | 구조와 용어(분배 명부, 계좌관리기관, 일반투자자·전문투자자 구분, 1인 한도)는 법률 자문을 받지 않았다. Solana는 법적 토큰증권 계좌부가 아니며, 온체인 단위는 증권이 아니다 |
| 현업 검증 전 | 선사, 용선자, 선급, 증권사 실무자의 검토를 받지 않았다. 등장하는 기관 역할은 구조 설명용이며 협의된 곳은 없다 |
| 항차 데이터 모의 | 선박, 기준선, 항차 운항보고는 고정 시드로 만든 모의다. 잡음의 크기와 일별 절감률 변동은 시연용 가정이며 실선 계측값이 아니다 |
| 원화 토큰 모의 | tKRW는 관리자 키가 발행하는 시험용 토큰이다. 실제 원화나 예금과 연결되지 않는다 |
| 역할 키를 서버가 보관 | 데모에서는 선주·용선자·데이터 제공자·검증기관·계좌관리기관·관리자 키를 웹 서버가 보관하고 버튼으로 서명한다. 실제 운영에서는 각 기관이 자기 키로 서명해야 한다 |
| 감사받지 않은 프로그램 | 보안 감사를 받지 않은 시제품이며 devnet 시연용이다 |
| 운항 데이터의 진위 | noon report의 진위는 온체인에서 확인하지 않는다. `report_hash`로 원본 파일과 대조할 수 있을 뿐이다 |
| 가격 | 외부 가격 오라클이 없다. `verify_voyage`의 연료·EUA 가격은 검증기관이 넣은 값을 그대로 쓴다 |
| 변경 불가 항목 | 설정 계정을 고치는 명령이 없다. 선박의 역할 키, 기준선, 계수는 등록 뒤 바꿀 수 없다 |
| 없는 명령 | 준비금 인출, 풀 종료, 활성화되지 않은 풀의 청약 환불, 강제이전, 분배 금고의 내림 잔액 회수 |
| 전문투자자 | 보유 한도가 없어 한 지갑이 발행 물량 전부를 보유할 수 있다. 해당 여부는 계좌관리기관의 지정을 따른다 |
| 점검 범위 | 화면 점검과 이 문서의 실측값은 로컬 검증자에서 얻었다 |

프로그램의 한계 전체는 [docs/PROGRAM.md](docs/PROGRAM.md) 9절에 있다.

## 12. 오픈소스와 AI 도구

### 사용한 오픈소스

| 대상 | 버전 | 라이선스 | 쓴 곳 |
|---|---|---|---|
| Anchor(`anchor-lang`, `anchor-spl`, `@anchor-lang/core`) | 1.1.2 | Apache-2.0(`@anchor-lang/core`는 MIT OR Apache-2.0) | 프로그램 프레임워크, 클라이언트 |
| SPL Token-2022, Associated Token Account(`anchor-spl` 경유), `@solana/spl-token` | 0.4.15 | Apache-2.0 | 분배 명부 민트, 토큰 계정, 명령 빌더 |
| `@solana/web3.js` | 1.99.0 | MIT | RPC와 트랜잭션 |
| LiteSVM | 0.10.0 | Apache-2.0 | 프로그램 테스트 실행기 |
| Next.js, React | 16.4.5, 19.2.3 | MIT | 웹 앱 |
| IBM Carbon(`@carbon/react`, `@carbon/icons-react`) | 1.122.1, 11.93.0 | Apache-2.0 | 화면 구성 요소 |
| IBM Plex Sans KR, IBM Plex Mono | 1.1.0, 2.5.0 | OFL-1.1 | 글꼴 |
| SWR | 2.5.1 | MIT | 화면의 조회 갱신 |
| TypeScript, tsx | 5.9, 4.20 | Apache-2.0, MIT | 스크립트 실행 |
| Playwright, puppeteer-core | 1.63.0, 24 | Apache-2.0 | 영상 녹화, 소개서 PDF 출력 |

`solana-developers/program-examples`(MIT)에서 Token-2022 확장 민트의 초기화 순서와 LiteSVM 테스트의 틀을 참고했다. 코드를 복사하지 않았다. 다른 해커톤 수상작의 코드는 쓰지 않았다.

이 저장소의 코드는 MIT 라이선스다([LICENSE](LICENSE)).

### AI 도구 활용 내역

| 쓰임 | 도구 | 비고 |
|---|---|---|
| 코드 작성 보조 | AI 코딩 도구 <!-- TODO-AI-TOOLS --> | 프로그램, 웹 앱, 스크립트, 문서의 작성과 검토에 썼다. 산정 결과는 손 계산 테스트와 교차 검증 테스트로 확인했다 |
| 피칭 영상 내레이션 | ElevenLabs 음성 합성(`eleven_v4`) | 대본은 `docs/scripts/pitch.md`, 제작 기록은 `video/README.md` |
| 데모 영상 배경 음악 | Suno(v6) | 생성 기록은 `assets/music/PROMPTS.md`. 영상에 쓴 곡은 제출 전에 확정한다 <!-- TODO-MUSIC --> |

## 13. 참고 자료

출처 전체와 확인 수준(원문 확인, 발췌 확인)은 [research/domain-esd.md](research/domain-esd.md) 8절에 있다.

| 자료 | 쓴 곳 |
|---|---|
| [BIMCO Energy Saving Device Retrofit Addendum 2026 공지](https://www.bimco.org/news-insights/bimco-news/2026/10/21-retrofit-addendum/) | 정기용선 중 설비 설치의 비용·절감 배분과 Schedule II 성능 평가 틀 |
| [Gold Standard, Methodology for Retrofit Energy Efficiency Measures in Shipping v2.0](https://globalgoals.goldstandard.org/standards/422_V2.0_TC_EE_Shipping_Retrofit-Energy-Efficiency-Measures-in-Shipping.pdf) | 기준선 회귀, 제외 필터, 적합도 요건, 자연 개선분 |
| [규정 (EU) 2015/757(EU MRV) 통합본](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02015R0757-20240101) | 항차별 모니터링 항목, 연료 등급별 배출계수 |
| [지침 (EU) 2023/959(EU ETS 해운 편입)](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32023L0959) | 역내 100%·역외 50% 적용, 비용 상환 청구권(3gc조) |
| [EMSA THETIS-MRV 공개 배출 보고서](https://mrv.emsa.europa.eu/#public/emission-report) | 규모 근거(2025년 보고분 v106) |
| [Metzger (2021), WMU Journal of Maritime Affairs 21(1)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8696244/) | pay-as-you-save 사례의 지급 비율 |
