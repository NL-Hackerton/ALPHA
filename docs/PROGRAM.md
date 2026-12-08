# Tidemark 프로그램 명세

이 문서는 Solana 프로그램 `alpha`의 호출 규격이다. 웹 클라이언트는 이 문서와 IDL(`target/idl/alpha.json`, `target/types/alpha.ts`)만으로 모든 명령을 호출할 수 있다.

## 1. 개요

| 항목 | 값 |
|---|---|
| 프로그램 ID | `AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen` (localnet·devnet 공통) |
| 프로그램 키페어 | `target/deploy/alpha-keypair.json`, 사본 `.private/keys/alpha-program-keypair.json`(git 제외) |
| 도구 | solana-cli 4.4.2(Agave, `cargo-build-sbf` 4.5.0·platform-tools v1.57·SBF용 Rust 1.95.0), anchor-cli 1.1.2(IDL 생성), `anchor-lang`·`anchor-spl` `=1.1.2`, 호스트 rustc 1.100.0(`rust-toolchain.toml`), LiteSVM 0.18.3(dev 의존성). release 프로필은 `opt-level = "z"`다 |
| 빌드 | `pnpm build:program`(`scripts/build-program.sh`: `cargo build-sbf --arch v3` → `anchor idl build` → `e_flags` 확인) → `target/deploy/alpha.so`, `target/idl/alpha.json`, `target/types/alpha.ts` |
| SBPF 판 | v3(ELF `e_flags` = 3). devnet이 SBPF v0~v2 프로그램의 배포·업그레이드를 받지 않아(SIMD-0500) v3로 빌드한다. `anchor build`(1.1.2)는 platform-tools v1.52를 고정해 v3를 내지 못하므로 쓰지 않는다 |
| 테스트 | `pnpm build:program` 뒤 `cargo test -p alpha`(LiteSVM이 `target/deploy/alpha.so`를 읽는다. `data_crosscheck`는 `data/`의 JSON을 읽는다) |
| 소스 | `programs/alpha/src/`(`lib.rs`, `state.rs`, `errors.rs`, `events.rs`, `math.rs`, `instructions/*.rs`) |

<p>표 1. 프로그램 개요</p>

`pnpm build:program`은 빌드 전에 `.private/keys/alpha-program-keypair.json`을 `target/deploy/alpha-keypair.json`으로 복사한다. `cargo build-sbf`를 직접 부를 때 이 복사를 빠뜨리면 새 키가 만들어져 배포 주소가 `declare_id!`와 달라진다.

Solana는 법적 토큰증권 계좌부가 아니다. 이 프로그램은 증권의 현금흐름이 실제 절감에서 나왔는지 검증하고 분배를 실행·공시하는 계층이며, 온체인 수량은 `reconcile_supply`로 법적 장부 수량과 대사한다.

이 문서는 풀이 발행하는 Token-2022 토큰을 "명부 단위", 그 민트를 "분배 명부 민트"라고 부른다. `security_mint` 같은 필드 이름은 초기 명명을 따른 것이며 이 토큰은 증권이 아니라 법적 장부 수량을 비추는 분배 명부의 단위다.

### 1.1 단위

- 금액: 원 단위 정수(`u64`). 정산 토큰 tKRW는 소수 0자리여야 한다.
- 비율: bps(`u16`, 10000 = 100%).
- 속력: 0.01노트(`centikn`). 시간: 0.1시간(`x10`). 연료: kg. noon report의 연료만 10 kg 단위(`fuel_10kg`).
- 시각: unix 초(`i64`). `price_date`만 `YYYYMMDD` 정수(`u32`).
- 부동소수점은 쓰지 않는다. 곱셈은 `u128`로 올리고 나눗셈은 내림한다. 넘침은 `MathOverflow`로 거절한다.

### 1.2 역할과 서명

| 역할 | 저장 위치 | 서명하는 명령 |
|---|---|---|
| admin | `Config.admin` | `initialize_config`, `create_pool`, `register_vessel`, `activate_pool` |
| account_manager(계좌관리기관) | `Config.account_manager` | `approve_investor`, `subscribe`(공동), `transfer_units`(공동), `reconcile_supply` |
| 투자자 | `Investor.wallet` | `subscribe`, `claim`, `transfer_units` |
| data_provider | `Vessel.data_provider` | `submit_voyage` |
| verifier | `Vessel.verifier` | `verify_voyage` |
| charterer | `Vessel.charterer` | `settle_voyage` |
| payer(릴레이어) | 저장하지 않는다 | 계정을 만드는 명령의 임대료 지불 |

<p>표 2. 역할</p>

- 계정을 만드는 명령(`initialize_config`, `create_pool`, `register_vessel`, `approve_investor`, `submit_voyage`)은 역할 서명자와 별도로 `payer`(서명, 가변)를 받는다. 트랜잭션 수수료 지불자도 릴레이어로 두면 역할 키와 투자자 키는 SOL 잔액이 0이어도 된다. `payer`는 역할 키와 같은 키여도 된다.
- `subscribe`와 `transfer_units`는 계좌관리기관이 법적 장부의 결과를 반영하는 명령이라 투자자와 `account_manager`가 함께 서명한다.
- 나머지 명령은 계정을 만들지 않는다. `settle_voyage`의 선주 tKRW 계정과 `claim`의 투자자 tKRW 계정은 미리 있어야 하며, 클라이언트가 같은 트랜잭션의 앞 명령(`createAssociatedTokenAccountIdempotent`)으로 만든다.

### 1.3 PDA 시드

| 계정 | 시드 | 비고 |
|---|---|---|
| Config | `["config"]` | 프로그램당 하나 |
| Pool | `["pool", pool_id(u64 LE)]` | 분배 명부 민트의 민트 권한·동결 권한·영구 위임자, 금고 세 개의 소유자 |
| 분배 명부 민트 | `["mint", pool]` | Token-2022, 소수 0자리 |
| 청약 금고 | `["sub_vault", pool]` | tKRW 토큰 계정 |
| 분배 금고 | `["vault", pool]` | tKRW 토큰 계정 |
| 준비금 금고 | `["reserve", pool]` | tKRW 토큰 계정 |
| Vessel | `["vessel", pool, imo(u32 LE)]` | |
| Voyage | `["voyage", vessel, voyage_no(u32 LE)]` | `voyage_no`는 1부터 |
| Investor | `["investor", pool, wallet]` | |
| 투자자 명부 단위 계정 | ATA(`wallet`, Token-2022 프로그램, 분배 명부 민트) | 항상 동결 상태 |

<p>표 3. PDA 시드. 프로그램 ID는 모두 `alpha`이고 ATA만 Associated Token 프로그램이다</p>

### 1.4 명부 단위의 동결 규칙

분배 명부 민트는 DefaultAccountState(Frozen)와 PermanentDelegate(pool PDA) 확장을 가진다. 보유 계정은 만들어질 때부터 동결 상태이고 프로그램 명령 안에서만 잠깐 해동된다(`subscribe`: 해동 → 민트 → 동결, `transfer_units`: 양쪽 해동 → 영구 위임자 권한 이전 → 양쪽 동결). 지갑이 Token-2022 프로그램에 직접 보낸 `transfer_checked`는 Token-2022 오류 `AccountFrozen`(`Custom(17)`, 0x11)으로 실패한다.

### 1.5 상태 전이

- Pool: `Subscribing` →(`activate_pool`)→ `Active`. `Closed`는 예약된 값이며 이 값으로 바꾸는 명령은 없다.
- Voyage: `Submitted` →(`verify_voyage` 승인)→ `Verified` →(`settle_voyage`)→ `Settled`. `Submitted` →(`verify_voyage` 반려)→ `Rejected`(종료 상태. 고친 보고는 다음 항차 번호로 다시 낸다).

## 2. 계정 구조체

Anchor 계정이며 앞 8바이트가 판별자다. 필드는 표의 순서대로 Borsh로 직렬화된다. `String`과 `Vec`은 실제 길이만큼만 쓰이지만 계정은 최대 크기로 할당된다.

### `Config` — 139바이트(판별자 8바이트 포함)

| 필드 | 형 | 바이트 | 비고 |
|---|---|---|---|
| `admin` | `pubkey` | 32 |  |
| `account_manager` | `pubkey` | 32 |  |
| `settlement_mint` | `pubkey` | 32 |  |
| `fee_vault` | `pubkey` | 32 |  |
| `fee_bps` | `u16` | 2 |  |
| `bump` | `u8` | 1 |  |

### `Pool` — 306바이트(판별자 8바이트 포함)

| 필드 | 형 | 바이트 | 비고 |
|---|---|---|---|
| `pool_id` | `u64` | 8 |  |
| `name` | `string` | 36 | 길이 4바이트 + 최대 32바이트 |
| `security_mint` | `pubkey` | 32 |  |
| `subscription_vault` | `pubkey` | 32 |  |
| `vault` | `pubkey` | 32 |  |
| `reserve_vault` | `pubkey` | 32 |  |
| `proceeds_recipient` | `pubkey` | 32 |  |
| `unit_price_krw` | `u64` | 8 |  |
| `target_units` | `u64` | 8 |  |
| `sold_units` | `u64` | 8 |  |
| `investor_cap_krw` | `u64` | 8 | 1인 한도(원) |
| `investor_bps` | `u16` | 2 |  |
| `owner_bps` | `u16` | 2 |  |
| `reserve_bps` | `u16` | 2 |  |
| `reserve_target_krw` | `u64` | 8 |  |
| `acc_per_unit` | `u128` | 16 | 1좌당 누적 분배액 × 1e12 |
| `total_distributed_krw` | `u64` | 8 | 분배 금고로 들어간 금액 누계 |
| `registry_supply` | `u64` | 8 | 마지막 대사 때 입력된 법적 장부 수량 |
| `reconciled_at` | `i64` | 8 | 마지막 대사 시각(unix 초, 0 = 미실시) |
| `supply_matches` | `bool` | 1 |  |
| `status` | `PoolStatus` | 1 |  |
| `vessel_count` | `u32` | 4 |  |
| `bump` | `u8` | 1 |  |
| `mint_bump` | `u8` | 1 |  |

### `Vessel` — 442바이트(판별자 8바이트 포함)

| 필드 | 형 | 바이트 | 비고 |
|---|---|---|---|
| `pool` | `pubkey` | 32 |  |
| `imo` | `u32` | 4 |  |
| `name` | `string` | 36 | 길이 4바이트 + 최대 32바이트 |
| `device_kind` | `u8` | 1 | 설비 분류 코드(0~3). 3 = 스크러버이고 이 값이면 가격차 방식으로 산정한다(4.2절). 0~2는 기준선 방식이며 프로그램이 뜻을 구분하지 않는다 |
| `owner` | `pubkey` | 32 |  |
| `charterer` | `pubkey` | 32 |  |
| `data_provider` | `pubkey` | 32 |  |
| `verifier` | `pubkey` | 32 |  |
| `baseline` | `[BaselineCurve; 2]` | 164 | [0] 만선, [1] 공선. 스크러버 선박은 `baseline[0].fuel_kg_per_day[15]`에 일 최대 소모량(kg/24시간)을 두고 나머지는 0이다 |
| `max_beaufort` | `u8` | 1 |  |
| `min_hours_x10` | `u8` | 1 |  |
| `bau_bps` | `u16` | 2 | 기준선 방식: 개조가 없어도 일어났을 개선분. 가격차 방식: 등가 보정 계수(발열량 차이와 스크러버 구동 소모) |
| `uncertainty_bps` | `u16` | 2 | 기준선 방식: 기준선 불확도 보수 계수. 가격차 방식: 계량 오차 보수 계수 |
| `protocol_hash` | `[u8; 32]` | 32 | Schedule II 문서 SHA-256 |
| `charterer_share_bps` | `u16` | 2 |  |
| `voyage_count` | `u32` | 4 |  |
| `saved_fuel_kg` | `u64` | 8 | 검증된 `creditable_saving_kg` 누계. 가격차 방식 항차는 더하지 않는다 |
| `avoided_co2_kg` | `u64` | 8 | 가격차 방식 항차는 더하지 않는다 |
| `settled_krw` | `u64` | 8 | 정산된 `payable_krw` 누계 |
| `bump` | `u8` | 1 |  |

### `Voyage` — 614바이트(판별자 8바이트 포함)

| 필드 | 형 | 바이트 | 비고 |
|---|---|---|---|
| `vessel` | `pubkey` | 32 |  |
| `voyage_no` | `u32` | 4 |  |
| `departure_port` | `[u8; 5]` | 5 |  |
| `arrival_port` | `[u8; 5]` | 5 |  |
| `departure_ts` | `i64` | 8 |  |
| `arrival_ts` | `i64` | 8 |  |
| `distance_nm_x10` | `u32` | 4 |  |
| `hours_at_sea_x10` | `u32` | 4 |  |
| `cargo_tonnes` | `u32` | 4 |  |
| `loading_condition` | `LoadingCondition` | 1 |  |
| `fuel_grade` | `FuelGrade` | 1 |  |
| `fuel_consumed_kg` | `u64` | 8 | 제공자가 신고한 항차 총 소모량(합계 검증용, 산정에는 쓰지 않는다) |
| `eu_coverage_bps` | `u16` | 2 |  |
| `noon_reports` | `Vec<NoonReport>` | 244 | 길이 4바이트 + 최대 40 × 6바이트 |
| `report_hash` | `[u8; 32]` | 32 | 원본 운항보고 파일 SHA-256 |
| `status` | `VoyageStatus` | 1 |  |
| `reason_code` | `u16` | 2 | 검증기관이 정한 사유 코드 |
| `valid_days` | `u8` | 1 |  |
| `excluded_days` | `u8` | 1 |  |
| `baseline_fuel_kg` | `u64` | 8 |  |
| `adjusted_baseline_kg` | `u64` | 8 |  |
| `actual_fuel_kg` | `u64` | 8 | 필터를 통과한 날의 소모량 합. 가격차 방식: 대상 소모량 Q(스크러버가 가동된 유효 구간의 고유황유 소모량 합) |
| `creditable_saving_kg` | `u64` | 8 | 기준선 방식: 인정 절감 연료량. 가격차 방식: 계량 오차를 뺀 인정 대상 소모량(절감 연료가 아니다. 화면은 방식에 따라 라벨을 바꿔 읽는다) |
| `avoided_co2_kg` | `u64` | 8 |  |
| `fuel_saving_krw` | `u64` | 8 |  |
| `ets_saving_krw` | `u64` | 8 |  |
| `payable_krw` | `u64` | 8 |  |
| `emission_factor_x1000` | `u16` | 2 | 산정에 쓴 배출계수 |
| `fuel_price_krw_per_tonne` | `u64` | 8 |  |
| `eua_price_krw_per_tonne` | `u64` | 8 |  |
| `price_date` | `u32` | 4 | YYYYMMDD |
| `fee_krw` | `u64` | 8 | 정산 때 기록되는 분배 내역 |
| `reserve_krw` | `u64` | 8 |  |
| `investors_krw` | `u64` | 8 |  |
| `owner_krw` | `u64` | 8 |  |
| `submitted_by` | `pubkey` | 32 |  |
| `verified_by` | `pubkey` | 32 |  |
| `settled_by` | `pubkey` | 32 |  |
| `submitted_at` | `i64` | 8 |  |
| `verified_at` | `i64` | 8 |  |
| `settled_at` | `i64` | 8 |  |
| `bump` | `u8` | 1 |  |

### `Investor` — 123바이트(판별자 8바이트 포함)

| 필드 | 형 | 바이트 | 비고 |
|---|---|---|---|
| `pool` | `pubkey` | 32 |  |
| `wallet` | `pubkey` | 32 |  |
| `eligible` | `bool` | 1 |  |
| `tier` | `u8` | 1 | 1 = 일반투자자(1인 한도 적용), 2 = 전문투자자(한도 미적용) |
| `subscribed_krw` | `u64` | 8 | 청약 누계(이전으로는 바뀌지 않는다) |
| `units` | `u64` | 8 | 보유 수량(명부 단위 잔액과 같다) |
| `reward_debt` | `u128` | 16 | 마지막 확정 시점의 `units × acc_per_unit / 1e12` |
| `claimable_krw` | `u64` | 8 | 확정됐지만 아직 청구하지 않은 분배액 |
| `claimed_krw` | `u64` | 8 |  |
| `bump` | `u8` | 1 |  |

### 보조 형

- `BaselineCurve`(struct, 82바이트): `min_speed_centikn: u16`, `step_centikn: u16`, `fuel_kg_per_day: [u32; 16]`, `fit_a_micro: u64`, `fit_n_milli: u16`, `fit_r2_bps: u16`, `baseline_days: u16`
- `NoonReport`(struct, 6바이트): `speed_centikn: u16`, `hours_x10: u8`, `fuel_10kg: u16`, `beaufort: u8`. `beaufort`의 최상위 비트(0x80)는 "스크러버 미가동" 표시다. 스크러버 선박(`device_kind = 3`)의 운항보고에만 쓸 수 있고 아래 7비트가 보퍼트 값(0~12)이다
- `PoolStatus`(enum, 1바이트): Subscribing = 0, Active = 1, Closed = 2
- `VoyageStatus`(enum, 1바이트): Submitted = 0, Verified = 1, Settled = 2, Rejected = 3
- `FuelGrade`(enum, 1바이트): Hfo = 0, Lfo = 1, MdoMgo = 2, Lng = 3
- `LoadingCondition`(enum, 1바이트): Laden = 0, Ballast = 1
- `CreatePoolArgs`(struct, 82바이트 이하): `pool_id: u64`, `name: string`, `unit_price_krw: u64`, `target_units: u64`, `investor_cap_krw: u64`, `investor_bps: u16`, `owner_bps: u16`, `reserve_bps: u16`, `reserve_target_krw: u64`
- `RegisterVesselArgs`(struct, 373바이트 이하): `imo: u32`, `name: string`, `device_kind: u8`, `owner: pubkey`, `charterer: pubkey`, `data_provider: pubkey`, `verifier: pubkey`, `baseline: [BaselineCurve; 2]`, `max_beaufort: u8`, `min_hours_x10: u8`, `bau_bps: u16`, `uncertainty_bps: u16`, `protocol_hash: [u8; 32]`, `charterer_share_bps: u16`
- `SubmitVoyageArgs`(struct, 330바이트 이하): `voyage_no: u32`, `departure_port: [u8; 5]`, `arrival_port: [u8; 5]`, `departure_ts: i64`, `arrival_ts: i64`, `distance_nm_x10: u32`, `hours_at_sea_x10: u32`, `cargo_tonnes: u32`, `loading_condition: LoadingCondition`, `fuel_grade: FuelGrade`, `fuel_consumed_kg: u64`, `eu_coverage_bps: u16`, `report_hash: [u8; 32]`, `noon_reports: Vec<NoonReport>`

`BaselineCurve`의 격자점 j(0~15)는 속력 `min_speed_centikn + j × step_centikn`에서의 24시간 소모량 `fuel_kg_per_day[j]`다. `fit_a_micro`(a × 1e6), `fit_n_milli`(n × 1000), `baseline_days`(적합에 쓴 일수)는 회귀식 `FC = a × V^n`의 대조용 기록이며 산정에 쓰이지 않는다. `fit_r2_bps`는 등록 조건 검사에만 쓰인다.

## 3. 명령

계정은 표의 순서대로 넘긴다. "서명"과 "가변"은 IDL의 `signer`, `writable`과 같다. 설명이 없는 `config`, `pool`, `vessel`, `voyage`, `investor`는 표 3의 PDA다.

### 3.1 `initialize_config`

Config를 만든다. 프로그램의 업그레이드 권한자만 호출할 수 있고 그 서명자(`admin`)가 운영자가 된다. 검사: `program`의 ProgramData 주소가 `program_data`와 같고 `program_data.upgrade_authority_address`가 `admin`과 같아야 한다(아니면 `UnauthorizedAdmin`. 업그레이드 권한이 없는 프로그램은 초기화할 수 없다). `fee_bps > 10000`이면 `InvalidSplit`, 정산 민트의 소수 자릿수가 0이 아니면 `InvalidParameter`, 정산 민트가 Token-2022 소유이고 확장이 하나라도 있으면 `UnsupportedSettlementMint`(구 SPL Token 민트는 그대로 통과). 이벤트 `ConfigInitialized`.

- 인자: `account_manager: pubkey`, `fee_bps: u16`

| # | 계정 | 서명 | 가변 | 주소·설명 |
|---|---|---|---|---|
| 0 | `admin` | O |  | 프로그램 업그레이드 권한자. 이후 운영자 키 |
| 1 | `payer` | O | O | 수수료·임대료 지불자(릴레이어) |
| 2 | `config` |  | O | PDA ["config"] |
| 3 | `settlement_mint` |  |  | tKRW 민트. 소수 0자리, Token-2022면 확장 없음 |
| 4 | `fee_vault` |  |  | 수수료를 받을 tKRW 토큰 계정(소유자 임의, 미리 생성) |
| 5 | `token_program` |  |  | tKRW 민트의 소유 프로그램(SPL Token 또는 Token-2022) |
| 6 | `system_program` |  |  | `11111111111111111111111111111111` |
| 7 | `program` |  |  | 이 프로그램 `AZqaZWK4qHdZume7GsxDLTVqXMCr2VbCqyPJoa2Tjfen` |
| 8 | `program_data` |  |  | 프로그램의 ProgramData 계정. PDA [프로그램 ID], 소유 프로그램 `BPFLoaderUpgradeab1e11111111111111111111111` |

### 3.2 `create_pool`

Pool, 분배 명부 민트, 금고 세 개를 만든다. 분배 명부 민트는 계정 생성 → DefaultAccountState(Frozen) 초기화 → PermanentDelegate(pool) 초기화 → `initialize_mint2`(소수 0, 민트 권한·동결 권한 = pool) 순서로 CPI한다. `investor_bps + owner_bps + reserve_bps`가 10000이 아니거나 `reserve_bps`가 10000이면 `InvalidSplit`. `unit_price_krw`나 `target_units`가 0이면 `InvalidAmount`, 이름이 32바이트를 넘으면 `NameTooLong`. 저장되는 `investor_cap_krw` = `min(args.investor_cap_krw, target_units × unit_price_krw × 5%)`. 이벤트 `PoolCreated`. 계정 여섯 개를 만들므로 컴퓨트 한도 기본값(200,000 CU) 안에서 돌지만 여유를 두려면 한도 명령을 앞에 붙인다.

- 인자: `args: CreatePoolArgs`

| # | 계정 | 서명 | 가변 | 주소·설명 |
|---|---|---|---|---|
| 0 | `admin` | O |  |  |
| 1 | `payer` | O | O | 수수료·임대료 지불자(릴레이어) |
| 2 | `config` |  |  | PDA ["config"] |
| 3 | `pool` |  | O | PDA ["pool", args.pool_id] |
| 4 | `security_mint` |  | O | PDA ["mint", pool]. 이 명령이 만든다(Token-2022) |
| 5 | `settlement_mint` |  |  | tKRW 민트(`config.settlement_mint`) |
| 6 | `subscription_vault` |  | O | PDA ["sub_vault", pool]. 청약 금고. 이 명령이 만든다 |
| 7 | `vault` |  | O | PDA ["vault", pool]. 분배 금고. 이 명령이 만든다 |
| 8 | `reserve_vault` |  | O | PDA ["reserve", pool]. 준비금 금고. 이 명령이 만든다 |
| 9 | `proceeds_recipient` |  |  | 설비 대금을 받을 tKRW 토큰 계정(미리 생성) |
| 10 | `token_program` |  |  | tKRW 민트의 소유 프로그램(SPL Token 또는 Token-2022) |
| 11 | `token_2022_program` |  |  | `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb` |
| 12 | `system_program` |  |  | `11111111111111111111111111111111` |

### 3.3 `register_vessel`

선박, 설비, 기준선 곡선 두 벌(`baseline[0]` = 만선, `baseline[1]` = 공선), 필터, 역할 키를 등록한다. 풀이 Subscribing이 아니면 `PoolNotOpen`. 곡선마다 `step_centikn > 0`, 마지막 격자 속력이 u16 범위 이내, `fuel_kg_per_day`가 순증가(같은 값도 거절)가 아니면 `InvalidBaselineCurve`, `fit_r2_bps ≤ 8000`이면 `BaselineFitTooWeak`. `max_beaufort > 12`, bps 값이 10000 초과면 `InvalidParameter`. `device_kind`는 프로그램이 해석하지 않는 분류 코드다. 이벤트 `VesselRegistered`. `device_kind`는 0~3만 받는다(그 밖은 `InvalidParameter`). `device_kind = 3`(스크러버)이면 가격차 방식 선박으로 등록된다. 이때 곡선 검사와 `fit_r2_bps` 검사를 하지 않고, `baseline[0].fuel_kg_per_day[15]`에 일 최대 소모량(kg/24시간, 0보다 커야 한다)을 넣으며 나머지 곡선 칸은 0으로 채운다. `max_beaufort`도 쓰이지 않고, `min_hours_x10`, `bau_bps`(등가 보정 계수), `uncertainty_bps`(계량 오차 계수), `charterer_share_bps`만 산정에 쓰인다.

- 인자: `args: RegisterVesselArgs`

| # | 계정 | 서명 | 가변 | 주소·설명 |
|---|---|---|---|---|
| 0 | `admin` | O |  |  |
| 1 | `payer` | O | O | 수수료·임대료 지불자(릴레이어) |
| 2 | `config` |  |  | PDA ["config"] |
| 3 | `pool` |  | O | PDA ["pool", pool.pool_id] |
| 4 | `vessel` |  | O | PDA ["vessel", pool, args.imo] |
| 5 | `system_program` |  |  | `11111111111111111111111111111111` |

### 3.4 `approve_investor`

Investor 계정과 명부 단위 ATA를 만든다(둘 다 이미 있으면 `eligible`, `tier`만 갱신한다. 적격 철회는 `eligible = false`로 다시 호출한다). `tier`는 1(일반투자자, 1인 한도 `investor_cap_krw` 적용) 또는 2(전문투자자, 한도 미적용)이고 그 밖의 값은 `InvalidTier`다. `tier = 1`로 지정할 때 그 투자자의 보유액(`units × unit_price_krw`)이 한도를 넘으면 `InvestorCapExceeded`다(한도를 넘게 보유한 전문투자자를 일반투자자로 낮출 수 없다). ATA는 민트의 DefaultAccountState 때문에 동결 상태로 생긴다. 이벤트 `InvestorApproved`.

- 인자: `eligible: bool`, `tier: u8`

| # | 계정 | 서명 | 가변 | 주소·설명 |
|---|---|---|---|---|
| 0 | `account_manager` | O |  |  |
| 1 | `payer` | O | O | 수수료·임대료 지불자(릴레이어) |
| 2 | `config` |  |  | PDA ["config"] |
| 3 | `pool` |  |  | PDA ["pool", pool.pool_id] |
| 4 | `wallet` |  |  | 승인 대상 지갑(서명 불필요) |
| 5 | `investor` |  | O | PDA ["investor", pool, wallet]. 없으면 만든다 |
| 6 | `security_mint` |  |  | 분배 명부 민트(`pool.security_mint`) |
| 7 | `investor_token` |  | O | `wallet`의 명부 단위 ATA(Token-2022). 없으면 만든다 |
| 8 | `token_2022_program` |  |  | `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb` |
| 9 | `associated_token_program` |  |  | `ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL` |
| 10 | `system_program` |  |  | `11111111111111111111111111111111` |

### 3.5 `subscribe`

`units × unit_price_krw`만큼 tKRW를 청약 금고로 옮기고 명부 단위을 해동 → 민트 → 동결한다. 투자자와 계좌관리기관이 함께 서명한다. 검사 순서: `config.account_manager` 일치(`UnauthorizedAccountManager`) → 적격(`NotEligible`) → 풀 상태 Subscribing(`PoolNotOpen`) → `units > 0`(`InvalidAmount`) → `sold_units + units ≤ target_units`(`PoolFull`) → `subscribed_krw + 금액 ≤ investor_cap_krw` 그리고 `(units 보유 + units) × unit_price_krw ≤ investor_cap_krw`(`InvestorCapExceeded`). 한도 검사는 `tier = 1`(일반투자자)에만 적용하고 `tier = 2`(전문투자자)는 건너뛴다. Investor 계정이 없는 지갑은 Anchor 오류 `AccountNotInitialized`(3012)로 실패한다. 이벤트 `Subscribed`.

- 인자: `units: u64`

| # | 계정 | 서명 | 가변 | 주소·설명 |
|---|---|---|---|---|
| 0 | `wallet` | O |  | 투자자 |
| 1 | `account_manager` | O |  | `config.account_manager` |
| 2 | `config` |  |  | PDA ["config"] |
| 3 | `pool` |  | O | PDA ["pool", pool.pool_id] |
| 4 | `investor` |  | O | PDA ["investor", pool, wallet] |
| 5 | `security_mint` |  | O | 분배 명부 민트(`pool.security_mint`) |
| 6 | `investor_token` |  | O | ATA(지갑, Token-2022, 분배 명부 민트). 투자자의 명부 단위 ATA |
| 7 | `settlement_mint` |  |  | tKRW 민트(`config.settlement_mint`) |
| 8 | `payer_token` |  | O | 투자자의 tKRW 토큰 계정(소유자 = `wallet`) |
| 9 | `subscription_vault` |  | O | `pool.subscription_vault` |
| 10 | `token_program` |  |  | tKRW 민트의 소유 프로그램(SPL Token 또는 Token-2022) |
| 11 | `token_2022_program` |  |  | `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb` |
| 12 | `associated_token_program` |  |  | `ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL` |

### 3.6 `activate_pool`

청약을 닫고 풀을 Active로 바꾼 뒤 청약 금고 잔액 전부를 `proceeds_recipient`로 보낸다. 풀이 Subscribing이 아니면 `PoolNotOpen`, `sold_units`가 0이면 `NothingSold`. 이벤트 `PoolActivated`.

- 인자: 없음

| # | 계정 | 서명 | 가변 | 주소·설명 |
|---|---|---|---|---|
| 0 | `admin` | O |  |  |
| 1 | `config` |  |  | PDA ["config"] |
| 2 | `pool` |  | O | PDA ["pool", pool.pool_id] |
| 3 | `settlement_mint` |  |  | tKRW 민트(`config.settlement_mint`) |
| 4 | `subscription_vault` |  | O | `pool.subscription_vault` |
| 5 | `proceeds_recipient` |  | O | `pool.proceeds_recipient` |
| 6 | `token_program` |  |  | tKRW 민트의 소유 프로그램(SPL Token 또는 Token-2022) |

### 3.7 `submit_voyage`

항차 요약과 noon report를 기록한다. 검사: 서명자 = `vessel.data_provider`(`UnauthorizedProvider`), `voyage_no = vessel.voyage_count + 1`(`InvalidVoyageNumber`), noon report 1~40개(`InvalidReportCount`), `arrival_ts > departure_ts`(`InvalidTimeRange`), `eu_coverage_bps ∈ {0, 5000, 10000}`(`InvalidCoverage`), `beaufort ≤ 12`(`InvalidBeaufort`), `|Σ fuel_10kg × 10 − fuel_consumed_kg| × 100 ≤ fuel_consumed_kg` 그리고 `|Σ hours_x10 − hours_at_sea_x10| × 100 ≤ hours_at_sea_x10`(`ReportMismatch`). `report_hash`는 원본 운항보고 파일의 SHA-256이다. `departure_port`, `arrival_port`는 UN/LOCODE 5글자 ASCII다. 이벤트 `VoyageSubmitted`. 스크러버 선박은 구간별로 `beaufort`에 0x80을 더해 "스크러버 미가동"을 표시할 수 있고 보퍼트 검사는 아래 7비트에 적용한다. 스크러버 선박의 항차는 추가로 `fuel_grade = Hfo`(`InvalidFuelGrade`), 구간별 일 최대 소모량(`FuelExceedsDailyMax`), 구간 시간 합 ≤ 항차 기간(`ReportMismatch`)을 검사한다(4.2절). 기준선 방식 선박의 운항보고에 이 비트가 있으면 값이 12를 넘으므로 `InvalidBeaufort`로 거절된다. 합계 검증에는 미가동 구간의 연료와 시간도 포함된다.

- 인자: `args: SubmitVoyageArgs`

| # | 계정 | 서명 | 가변 | 주소·설명 |
|---|---|---|---|---|
| 0 | `data_provider` | O |  | `vessel.data_provider` |
| 1 | `payer` | O | O | 수수료·임대료 지불자(릴레이어) |
| 2 | `vessel` |  | O | PDA ["vessel", vessel.pool, vessel.imo] |
| 3 | `voyage` |  | O | PDA ["voyage", vessel, args.voyage_no]. 이 명령이 만든다 |
| 4 | `system_program` |  |  | `11111111111111111111111111111111` |

### 3.8 `verify_voyage`

서명자 = `vessel.verifier`(`UnauthorizedVerifier`), 항차 상태 Submitted(`InvalidVoyageStatus`). `approve = false`면 Rejected와 `reason_code`를 저장하고 `VoyageRejected`를 낸다(가격 인자는 쓰지 않는다). `approve = true`면 4절의 식으로 산정해 Voyage에 저장하고 Verified로 바꾸며 `vessel.saved_fuel_kg`, `vessel.avoided_co2_kg` 누계를 올리고 `VoyageVerified`를 낸다. `fuel_price_krw_per_tonne`가 0이면 `InvalidPrice`. `price_date`는 가격 기준일 `YYYYMMDD` 정수이며 프로그램은 저장만 한다. `reason_code`는 승인 때도 저장된다(보통 0). 스크러버 선박의 항차는 4.2절의 가격차 방식으로 산정한다. 이때 `fuel_price_krw_per_tonne` 인자는 저유황유(VLSFO) 가격, `eua_price_krw_per_tonne` 인자는 고유황유(HSFO) 가격으로 해석하고 둘 다 항차에 기록한다. 둘 다 0보다 커야 하고(`InvalidPrice`), 가격차가 없거나 뒤집히면 지급액이 0이다. 인자의 개수와 형은 방식과 무관하게 같다.

- 인자: `approve: bool`, `reason_code: u16`, `fuel_price_krw_per_tonne: u64`, `eua_price_krw_per_tonne: u64`, `price_date: u32`

| # | 계정 | 서명 | 가변 | 주소·설명 |
|---|---|---|---|---|
| 0 | `verifier` | O |  | `vessel.verifier` |
| 1 | `vessel` |  | O | PDA ["vessel", vessel.pool, vessel.imo] |
| 2 | `voyage` |  | O | PDA ["voyage", vessel, voyage.voyage_no] |

### 3.9 `settle_voyage`

서명자 = `vessel.charterer`(`UnauthorizedCharterer`), 풀 Active(`PoolNotActive`), 항차 Verified(Submitted·Rejected면 `VoyageNotVerified`, Settled면 `AlreadySettled`). `payable_krw`를 용선자 tKRW 계정에서 수수료 금고, 준비금 금고, 분배 금고, 선주 계정으로 나눠 보낸다(5절). 0원인 몫은 전송하지 않는다. `payable_krw = 0`인 항차도 Settled로 닫힌다. `owner_token`이 없으면 Anchor 오류 `AccountNotInitialized`(3012, 로그에 계정 이름 `owner_token`)로 실패하므로 클라이언트가 같은 트랜잭션 앞에 ATA 생성(idempotent) 명령을 둔다. 이벤트 `VoyageSettled`.

- 인자: 없음

| # | 계정 | 서명 | 가변 | 주소·설명 |
|---|---|---|---|---|
| 0 | `charterer` | O |  | `vessel.charterer` |
| 1 | `config` |  |  | PDA ["config"] |
| 2 | `pool` |  | O | PDA ["pool", pool.pool_id] |
| 3 | `vessel` |  | O | PDA ["vessel", pool, vessel.imo] |
| 4 | `voyage` |  | O | PDA ["voyage", vessel, voyage.voyage_no] |
| 5 | `settlement_mint` |  |  | tKRW 민트(`config.settlement_mint`) |
| 6 | `charterer_token` |  | O | 용선자의 tKRW 토큰 계정(소유자 = `charterer`) |
| 7 | `fee_vault` |  | O | `config.fee_vault` |
| 8 | `reserve_vault` |  | O | `pool.reserve_vault` |
| 9 | `vault` |  | O | `pool.vault` |
| 10 | `owner_token` |  | O | 선주의 tKRW 토큰 계정(소유자 = `vessel.owner`, 미리 생성) |
| 11 | `token_program` |  |  | tKRW 민트의 소유 프로그램(SPL Token 또는 Token-2022) |

### 3.10 `claim`

`units × acc_per_unit / 1e12 − reward_debt + claimable_krw`를 분배 금고에서 투자자 tKRW 계정으로 보낸다. 0이면 `NothingToClaim`. `recipient_token`이 없으면 `AccountNotInitialized`(3012)이므로 클라이언트가 앞 명령으로 만든다. 이벤트 `Claimed`.

- 인자: 없음

| # | 계정 | 서명 | 가변 | 주소·설명 |
|---|---|---|---|---|
| 0 | `wallet` | O |  | 투자자 |
| 1 | `pool` |  |  | PDA ["pool", pool.pool_id] |
| 2 | `investor` |  | O | PDA ["investor", pool, wallet] |
| 3 | `settlement_mint` |  |  | tKRW 민트(`vault.mint`) |
| 4 | `vault` |  | O | `pool.vault` |
| 5 | `recipient_token` |  | O | 투자자의 tKRW 토큰 계정(소유자 = `wallet`, 미리 생성) |
| 6 | `token_program` |  |  | tKRW 민트의 소유 프로그램(SPL Token 또는 Token-2022) |

### 3.11 `transfer_units`

보내는 투자자와 계좌관리기관이 함께 서명한다. 검사 순서: `config.account_manager` 일치(`UnauthorizedAccountManager`) → `units > 0`(`InvalidAmount`) → 받는 쪽 적격(`NotEligible`) → 보내는 쪽 잔량(`InsufficientUnits`) → 받는 쪽 `(units + 받는 수량) × unit_price_krw ≤ investor_cap_krw`(`InvestorCapExceeded`). 한도 검사는 받는 쪽이 `tier = 1`일 때만 한다. 양쪽의 분배 누적액을 `claimable_krw`에 확정한 뒤 양쪽 해동 → 영구 위임자(pool PDA) 권한의 `transfer_checked` → 양쪽 동결을 한다. 보내는 쪽과 받는 쪽 Investor가 같으면 `SelfTransfer`다(검사 순서의 맨 앞, 계좌관리기관 검사 다음). 풀 상태와 무관하게 호출할 수 있다. `subscribed_krw`는 바뀌지 않는다. 이벤트 `UnitsTransferred`.

- 인자: `units: u64`

| # | 계정 | 서명 | 가변 | 주소·설명 |
|---|---|---|---|---|
| 0 | `wallet` | O |  | 보내는 투자자 |
| 1 | `account_manager` | O |  | `config.account_manager` |
| 2 | `config` |  |  | PDA ["config"] |
| 3 | `pool` |  |  | PDA ["pool", pool.pool_id] |
| 4 | `from_investor` |  | O | PDA ["investor", pool, wallet]. 보내는 쪽 Investor |
| 5 | `to_investor` |  | O | PDA ["investor", pool, to_investor.wallet]. 받는 쪽 Investor |
| 6 | `security_mint` |  |  | 분배 명부 민트(`pool.security_mint`) |
| 7 | `from_token` |  | O | ATA(지갑, Token-2022, 분배 명부 민트). 보내는 쪽 명부 단위 ATA |
| 8 | `to_token` |  | O | ATA(지갑, Token-2022, 분배 명부 민트). 받는 쪽 명부 단위 ATA |
| 9 | `token_2022_program` |  |  | `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb` |
| 10 | `associated_token_program` |  |  | `ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL` |

### 3.12 `reconcile_supply`

계좌관리기관이 법적 장부의 수량을 넣으면 분배 명부 민트 공급량과 비교해 `registry_supply`, `supply_matches`, `reconciled_at`을 기록한다. 불일치도 오류가 아니라 기록이다. 이벤트 `SupplyReconciled`.

- 인자: `registry_supply: u64`

| # | 계정 | 서명 | 가변 | 주소·설명 |
|---|---|---|---|---|
| 0 | `account_manager` | O |  |  |
| 1 | `config` |  |  | PDA ["config"] |
| 2 | `pool` |  | O | PDA ["pool", pool.pool_id] |
| 3 | `security_mint` |  |  | 분배 명부 민트(`pool.security_mint`) |

### 3.13 트랜잭션 크기와 컴퓨트

- noon report 40개(최대)를 담은 `submit_voyage` 트랜잭션은 릴레이어와 데이터 제공자 두 서명 기준 705바이트로 한도 1232바이트 안에 든다(테스트 `forty_noon_reports_fit_in_one_transaction`). 최대 개수 40은 낮추지 않았다.
- noon report 40개 항차의 `verify_voyage`는 58,252 CU를 쓴다(SBPFv3·`opt-level = "z"` 빌드, LiteSVM 0.18.3 실측). 기본 한도 200,000 CU 안이다.

## 4. 절감량 산정식(`verify_voyage`)

구현은 `programs/alpha/src/math.rs`의 순수 함수 `voyage_totals`, `compute_saving`이다. 모든 중간값은 `u128`, 나눗셈은 내림이다. 웹·데이터 쪽 참조 구현(TypeScript BigInt)은 아래 순서를 그대로 따라야 1 단위까지 같은 값이 나온다.

곡선은 항차의 `loading_condition`으로 고른다: `curve = vessel.baseline[loading_condition]`(0 = Laden, 1 = Ballast). 아래에서 `step = curve.step_centikn`, `s_j = curve.min_speed_centikn + j × step`, `f[j] = curve.fuel_kg_per_day[j]`다.

noon report마다 필터를 적용한다. 하나라도 걸린 날은 기준선과 실제 양쪽 합에서 빠지고 `excluded_days`에 센다.

```
beaufort > vessel.max_beaufort
hours_x10 < vessel.min_hours_x10
speed_centikn < s_0  또는  speed_centikn > s_15
```

통과한 날 k(`valid_days`에 센다):

```
j      = (speed_k − s_0) / step            (내림. speed_k = s_15이면 구간 14의 끝점과 같은 값 f[15] × step)
num_k  = (f[j] × step + (f[j+1] − f[j]) × (speed_k − s_j)) × hours_x10_k
```

항차 합계와 그 뒤 식:

```
baseline_fuel_kg     = floor( Σ_k num_k / (step × 240) )
adjusted_baseline_kg = floor( baseline_fuel_kg × (10000 − bau_bps) × (10000 − uncertainty_bps) / 100_000_000 )
actual_fuel_kg       = Σ_k fuel_10kg_k × 10
creditable_saving_kg = max(0, adjusted_baseline_kg − actual_fuel_kg)
avoided_co2_kg       = floor( creditable_saving_kg × ef_milli / 1000 )
fuel_saving_krw      = floor( creditable_saving_kg × fuel_price_krw_per_tonne / 1000 )
ets_saving_krw       = floor( avoided_co2_kg × eu_coverage_bps × eua_price_krw_per_tonne / 10_000_000 )
payable_krw          = floor( (fuel_saving_krw + ets_saving_krw) × charterer_share_bps / 10000 )
```

- 반올림 규칙: 기준선은 일별로 나누지 않고 분자를 모두 더한 뒤 한 번만 나눈다. 그 뒤 각 줄은 한 번씩 내림하고, 다음 줄은 앞 줄의 저장된 정수값을 입력으로 쓴다. 따라서 Voyage에 저장된 값은 앞 단계의 저장값만으로 다시 계산할 수 있다.
- `ef_milli`(`emission_factor_x1000`): Hfo 3114, Lfo 3151, MdoMgo 3206, Lng 2750.
- 통과한 날이 0이면 모든 결과가 0이고 항차는 Verified가 된다. 절감이 음수면 `creditable_saving_kg` 이하가 모두 0이다.
- `fuel_consumed_kg`(신고 총량)는 `submit_voyage`의 합계 검증에만 쓰이고 산정에는 `actual_fuel_kg`가 쓰인다.
- 넘침 한계: `num_k ≤ 2^32 × 2^16 × 2^8`이고 40일 합도 `u128`에 든다. 결과가 `u64`를 넘으면 `MathOverflow`다.

손 계산 예(테스트 `verify_stores_hand_calculated_results`): 만선 곡선 `min 1000, step 50, f = [11662, 13500, 15522, 17736, 20152, 22777, 25621, 28693, 32000, 35552, 39359, 43427, 47767, 52387, 57295, 62500]`, `max_beaufort 6`, `min_hours_x10 230`, `bau_bps 100`, `uncertainty_bps 300`, `charterer_share_bps 7000`, Hfo, `eu_coverage_bps 5000`, 연료 850,000원/t, EUA 105,000원/t.

| 일 | 속력 | 시간 | 연료(10 kg) | 보퍼트 | 결과 | 기준선(kg) |
|---|---|---|---|---|---|---|
| 1 | 1400 | 240 | 2900 | 3 | 통과 | 32000 |
| 2 | 1320 | 240 | 2400 | 4 | 통과 | 25621 + 3072 × 20/50 = 26849.8 |
| 3 | 1475 | 235 | 3100 | 5 | 통과 | (35552 + 3807 × 25/50) × 235/240 = 36675.18 |
| 4 | 1400 | 240 | 3300 | 7 | 기상 제외 | |
| 5 | 1350 | 120 | 1400 | 2 | 시간 부족 | |
| 6 | 950 | 240 | 900 | 2 | 속력 범위 밖(아래) | |
| 7 | 1760 | 240 | 6400 | 1 | 속력 범위 밖(위) | |
| 8 | 1750 | 240 | 5800 | 0 | 통과 | 62500 |

<p>표 4. 손 계산 예의 noon report</p>

결과: `valid_days 4`, `excluded_days 4`, `baseline_fuel_kg 158024`(158024.98 내림), `adjusted_baseline_kg 151750`, `actual_fuel_kg 142000`, `creditable_saving_kg 9750`, `avoided_co2_kg 30361`, `fuel_saving_krw 8287500`, `ets_saving_krw 1593952`, `payable_krw 6917016`.

### 4.1 참조 구현 기대값 대조

테스트 `programs/alpha/tests/data_crosscheck.rs`가 `data/vessels.json`의 선박을 모두 등록하고 `data/voyages/*.json`의 `program_input`을 그대로 `submit_voyage`에 넣은 뒤 `data/expected.json`의 가격으로 `verify_voyage`를 호출해, Voyage 계정의 `valid_days`, `excluded_days`, `baseline_fuel_kg`, `adjusted_baseline_kg`, `actual_fuel_kg`, `creditable_saving_kg`, `avoided_co2_kg`, `fuel_saving_krw`, `ets_saving_krw`, `payable_krw`, `emission_factor_x1000`이 기대값과 같은지 항차마다 비교한다. 데이터 파일을 바꾸면 이 테스트가 참조 구현(`scripts/lib/savings.ts`)과 프로그램의 차이를 잡는다. 항차를 더하려면 `vessels.json`의 `voyages` 목록, `voyages/<키>.json`, `expected.json`에 같은 키로 넣으면 된다.

### 4.2 가격차 방식(스크러버)

`vessel.device_kind = 3`인 선박의 항차에 적용한다. 스크러버는 연료를 줄이지 않고 값싼 고유황유(HSFO)를 쓸 수 있게 하는 설비다. 절감액은 같은 일을 저유황유(VLSFO)로 했을 때의 연료비(대체 연료비)에서 스크러버 가동 중 실제로 쓴 고유황유의 연료비(실제 연료비)를 뺀 값이다. 소모량에 가격차를 그대로 곱하면 발열량 차이와 스크러버 구동 소모만큼 과대 계상되므로, 대체 연료비 쪽에 등가 보정 계수를 적용한다. 구현은 `math.rs`의 `price_spread_totals`, `compute_price_spread_saving`이고 참조 구현은 `scripts/lib/savings.ts`의 `computePriceSpreadSavings`다. 방식 구분에 새 계정 필드나 새 인자를 쓰지 않으므로 계정 레이아웃, 명령의 계정 순서와 인자, IDL의 형은 기준선 방식과 같다.

`verify_voyage` 인자의 해석: `fuel_price_krw_per_tonne` = VLSFO 가격, `eua_price_krw_per_tonne` = HSFO 가격(둘 다 원/t). 두 값 모두 같은 이름의 Voyage 필드와 `VoyageVerified` 이벤트에 기록된다. 둘 다 0보다 커야 한다(아니면 `InvalidPrice`). 가격차가 없거나 뒤집히면 절감액이 0이고 검증은 통과한다.

입력 검사(`register_vessel`, `submit_voyage`):

- 일 최대 소모량(kg/24시간)을 `baseline[0].fuel_kg_per_day[15]`(만선 곡선의 마지막 격자 칸)에 넣어 등록한다. 가격차 방식은 곡선을 쓰지 않으므로 이 칸을 물리 상한으로 쓰며 계정 레이아웃은 그대로다. 스크러버 선박은 이 값이 0보다 커야 등록된다(`InvalidParameter`). 나머지 곡선 칸은 0으로 둔다.
- `submit_voyage`는 모든 구간(미가동 구간 포함)에서 `fuel_10kg × 10 × 240 ≤ 일 최대 소모량 × hours_x10`을 검사한다(`fuel ≤ 일 최대 소모량 × 시간 ÷ 24`를 나눗셈 없이 쓴 것). 넘으면 `FuelExceedsDailyMax`(6033). 지급액이 신고 소모량에 비례하므로 엔진이 그 시간에 태울 수 있는 양으로 구간마다 막는다. 이 값이 0인 선박(상한이 생기기 전에 등록된 스크러버 선박)은 검사를 건너뛴다.
- 항차의 `fuel_grade`는 `Hfo`(값 0)여야 한다(`InvalidFuelGrade`, 6034).
- 구간 시간의 합이 항차 기간을 넘지 않아야 한다: `Σ hours_x10 × 360 × 100 ≤ (arrival_ts − departure_ts) × 101`(구간별 반올림을 감안한 1% 허용). 넘으면 `ReportMismatch`. 이 검사는 가격차 방식에만 있다.

운항보고 구간(noon report)마다 다음 순서로 제외 여부를 정한다. 풍력 필터와 속력 범위 필터는 적용하지 않는다.

```
hours_x10 < vessel.min_hours_x10        항해 시간 부족
beaufort & 0x80 ≠ 0                     스크러버 미가동(규제 적합유를 태운 구간이라 가격차 이익이 없다)
```

통과한 구간 k와 그 뒤 식. 모든 중간값은 `u128`, 나눗셈은 내림이고 각 줄은 한 번만 내림한다. 곱셈을 모두 한 뒤 나눈다.

```
Q (actual_fuel_kg)   = Σ_k fuel_10kg_k × 10
VLSFO, HSFO          = fuel_price_krw_per_tonne, eua_price_krw_per_tonne
차액(원)              = floor( max(0, Q × VLSFO × (10000 − bau_bps) − Q × HSFO × 10000) / 10_000_000 )
fuel_saving_krw      = floor( 차액 × (10000 − uncertainty_bps) / 10000 )
payable_krw          = floor( fuel_saving_krw × charterer_share_bps / 10000 )
creditable_saving_kg = floor( Q × (10000 − uncertainty_bps) / 10000 )

표시용(저장하지 않음, 금액 식에 쓰지 않음):
대체 연료비(원)        = floor( Q × VLSFO × (10000 − bau_bps) / 10_000_000 )
실제 연료비(원)        = floor( Q × HSFO / 1000 )
```

차액은 두 연료비를 각각 내림해 빼지 않고, 나누기 전의 차이를 한 번만 내림한다. 각각 내림하면 차액이 1원 커질 수 있다. 따라서 표시용 대체 연료비 − 실제 연료비는 차액과 같거나 1원 크다.

- `bau_bps`는 이 방식에서 등가 보정 계수다. 같은 일을 하는 데 필요한 저유황유가 고유황유보다 적다는 점(발열량 차이)과 스크러버 구동에 드는 추가 소모를 합친 몫이다. `uncertainty_bps`는 계량 오차 보수 계수다.
- 대체 연료비와 실제 연료비는 계정에 저장하지 않는다. `Voyage.actual_fuel_kg`(Q), `Voyage.fuel_price_krw_per_tonne`(VLSFO), `Voyage.eua_price_krw_per_tonne`(HSFO), `Vessel.bau_bps`, `Vessel.uncertainty_bps`로 위 식을 그대로 다시 계산하면 저장된 `fuel_saving_krw`가 나온다. 참조 구현은 표시용 두 값을 `substitute_cost_krw`, `actual_cost_krw`로 함께 돌려준다.
- `creditable_saving_kg`는 계량 오차를 뺀 인정 대상 소모량이며 금액 식에는 들어가지 않는다(표시용).
- 하루 중 일부만 스크러버를 가동한 구간은 데이터 제공자가 미가동으로 표시한다. 그 구간의 소모량 전부가 대상에서 빠지므로 절감액이 작게 나오는 쪽이다(보수적).
- 계량 오차 계수(`uncertainty_bps`)는 연료 유량계로 잰 소모량을 전제한 가정이다. 탱크 측심으로 잰 소모량이면 오차가 더 크므로 계수도 더 커야 한다.

| 항목 | 기준선 방식 | 가격차 방식 |
|---|---|---|
| `Vessel.bau_bps` | 개조 없이도 일어났을 개선분 | 등가 보정 계수(발열량 차이 + 스크러버 구동 소모) |
| `Vessel.uncertainty_bps` | 기준선 불확도 보수 계수 | 계량 오차 보수 계수 |
| `Vessel.baseline`, `max_beaufort` | 사용 | `baseline[0].fuel_kg_per_day[15]`만 일 최대 소모량(kg/24시간)으로 사용 |
| `Voyage.fuel_grade` | 배출계수 선택 | `Hfo`만 허용 |
| `verify_voyage`의 `fuel_price_krw_per_tonne` | 연료 가격(0 불가) | VLSFO 가격(0 불가) |
| `verify_voyage`의 `eua_price_krw_per_tonne` | 배출권 가격(0 가능) | HSFO 가격(0 불가) |
| `NoonReport.beaufort` | 0~12 | 아래 7비트 0~12, 0x80 = 스크러버 미가동 |
| `Voyage.valid_days` / `excluded_days` | 필터 통과 / 제외 일수 | 가동·유효 구간 수 / 제외 구간 수 |
| `Voyage.baseline_fuel_kg`, `adjusted_baseline_kg` | 기준선, 조정 기준선 | 0 |
| `Voyage.actual_fuel_kg` | 통과한 날의 소모량 | 대상 소모량 Q(가동 유효 구간의 고유황유) |
| `Voyage.creditable_saving_kg` | 인정 절감 연료량 | 계량 오차를 뺀 인정 대상 소모량 |
| `Voyage.avoided_co2_kg`, `ets_saving_krw`, `emission_factor_x1000` | 산정값 | 0(스크러버는 CO₂를 줄이지 않는다) |
| `Voyage.fuel_saving_krw` | 연료 절감액 | 가격차 절감액 |
| `Voyage.fuel_price_krw_per_tonne` | 연료 가격 | VLSFO 가격 |
| `Voyage.eua_price_krw_per_tonne` | 배출권 가격 | HSFO 가격 |
| `Vessel.saved_fuel_kg`, `avoided_co2_kg` 누계 | 검증 때 증가 | 증가하지 않음 |
| `Vessel.settled_krw`, 정산·분배·청구·명부 | 같음 | 같음 |

<p>표 4-2. 필드와 인자의 방식별 해석</p>

주의: 가격차 방식은 새 필드를 두지 않고 기존 필드와 인자를 방식에 따라 다르게 해석한다. 계정과 이벤트를 읽는 쪽은 먼저 `Vessel.device_kind`(3이면 가격차 방식)를 확인한 뒤 위 표대로 값을 해석해야 한다. 확인하지 않으면 HSFO 가격을 배출권 가격으로, 대상 소모량을 통과한 날의 소모량으로 잘못 읽게 된다.

- 전 구간이 미가동이면 `valid_days`, `actual_fuel_kg`, `creditable_saving_kg`, `payable_krw`가 모두 0이고 항차는 Verified가 된다. `settle_voyage`는 0원 항차를 그대로 닫는다.
- `VoyageVerified` 이벤트의 형은 같다. 가격차 방식에서는 `baseline`에 등록된(쓰이지 않는) 곡선이 실리고, `eua_price_krw_per_tonne`에 HSFO 가격이 실리며, CO₂·배출권 결과 필드가 0이다.
- 검산 예(테스트 `scrubber_voyage_verifies_settles_and_distributes`): VLSFO 1,062,286원/t, HSFO 803,677원/t(606달러/t × 1,326.2원), `bau_bps 500`, `uncertainty_bps 100`, `charterer_share_bps 8000`, `min_hours_x10 230`. 구간 5개 가운데 유효 3개(30,000 + 29,000 + 31,000 kg), 시간 부족 1개, 미가동 1개.

```
Q                    = 90,000 kg
대체 연료비            = 90000 × 1062286 × 9500 / 10_000_000 = 90,825,453원
실제 연료비            = 90000 × 803677 / 1000               = 72,330,930원
fuel_saving_krw      = (90825453 − 72330930) × 9900 / 10000 = 18309577.77 → 18,309,577원
payable_krw          = 18309577 × 8000 / 10000              = 14647661.6  → 14,647,661원
creditable_saving_kg = 90000 × 9900 / 10000                 = 89,100 kg
```

  보정 없이 `Q × (VLSFO − HSFO)`로 계산하면 23,274,810원이 되어 위 대체·실제 연료비의 차 18,494,523원보다 약 26% 크다.
- 참조 구현 대조: `programs/alpha/tests/fixtures/price_spread_vectors.json`에 입력 7건(정상, 40구간 일부 미가동, 전 구간 미가동, 가격차 역전, 손익분기 경계, 한 번 내림 경계, 소액 반올림)과 `computePriceSpreadSavings`가 낸 결과가 있고, 테스트 `price_spread.rs`의 `on_chain_results_equal_reference_vectors`가 온체인 결과와 필드별로 비교한다.

### 4.3 업그레이드 호환

가격차 방식은 배포된 프로그램의 업그레이드로 더해졌다. Config, Pool, Vessel, Voyage, Investor의 레이아웃과 크기, 명령의 계정 순서와 인자, 오류 번호는 바뀌지 않았다. 테스트 `programs/alpha/tests/upgrade.rs`가 이전 빌드(`tests/fixtures/alpha-v1.so`)로 풀·선박·항차를 만들고 일부만 검증·정산한 뒤 프로그램 코드를 현재 빌드로 바꿔, 상태 계정이 바이트 단위로 그대로이고 남은 항차의 검증·정산·청구 값이 이전 기대값과 같은지 확인한다. 이전 빌드에서 `device_kind = 3`은 뜻 없는 분류 코드였으므로, 그 값으로 등록된 선박이 있었다면 업그레이드 뒤 가격차 방식으로 바뀐다(배포본의 선박은 0~2만 쓴다). 상한이 없는 기존 스크러버 선박의 호환은 테스트 `scrubber_vessel_without_daily_maximum_is_not_bounded`가 확인한다.

## 5. 분배(`settle_voyage`, `claim`, `transfer_units`)

구현은 `math.rs`의 `split_payable`과 `state.rs`의 `Investor::checkpoint`, `Investor::set_units`다.

```
fee          = floor( payable_krw × config.fee_bps / 10000 )
net          = payable_krw − fee
to_reserve   = min( floor( net × pool.reserve_bps / 10000 ), max(0, pool.reserve_target_krw − 준비금 금고 잔액) )
rest         = net − to_reserve
to_investors = floor( rest × investor_bps / (investor_bps + owner_bps) )
to_owner     = rest − to_investors
acc_per_unit += floor( to_investors × 1e12 / sold_units )
```

- 내림으로 생기는 잔액은 `to_owner`에 들어가므로 네 몫의 합은 항상 `payable_krw`와 같다.
- 투자자 청구액 = `floor(units × acc_per_unit / 1e12) − reward_debt + claimable_krw`.
- 수량이 바뀌는 명령(`subscribe`, `transfer_units`)은 먼저 `claimable_krw += floor(units × acc_per_unit / 1e12) − reward_debt`로 확정하고, 수량을 바꾼 뒤 `reward_debt = floor(새 units × acc_per_unit / 1e12)`로 둔다.
- `acc_per_unit`과 투자자별 청구액의 내림 때문에 분배 금고에는 정산 한 번에 투자자 수 미만의 원 단위 잔액이 남을 수 있다. 금고 잔액은 항상 청구 가능액 합계 이상이다.

손 계산 예(테스트 `full_flow_*`): `fee_bps 100`, `reserve_bps 1000`, `investor_bps 6000`, `owner_bps 3000`, `reserve_target_krw 800000`, `payable_krw 6917016`, 판매 80좌(A 50, B 30). 1차 정산: 수수료 69,170 / 준비금 684,784 / 투자자 4,108,708 / 선주 2,054,354. A 청구 2,567,942. A가 B에게 10좌 이전(40:40, B의 확정액 1,540,765). 2차 정산(준비금 여유 115,216): 수수료 69,170 / 준비금 115,216 / 투자자 4,488,420 / 선주 2,244,210. A 청구 2,244,210, B 청구 3,784,975. 분배 금고 잔액 1원.

## 6. 이벤트

모든 상태 변경 명령은 Anchor 이벤트(`emit!`, 로그 `Program data:`)를 하나 낸다. `VoyageVerified`는 입력, 사용한 곡선, 필터 값과 결과, 계수, 가격, 산정 결과를 모두 담는다.

| 이벤트 | 내는 명령 | 필드 |
|---|---|---|
| `ConfigInitialized` | `initialize_config` | `admin: pubkey`, `account_manager: pubkey`, `settlement_mint: pubkey`, `fee_vault: pubkey`, `fee_bps: u16` |
| `PoolCreated` | `create_pool` | `pool: pubkey`, `pool_id: u64`, `name: string`, `security_mint: pubkey`, `subscription_vault: pubkey`, `vault: pubkey`, `reserve_vault: pubkey`, `proceeds_recipient: pubkey`, `unit_price_krw: u64`, `target_units: u64`, `investor_cap_krw: u64`, `investor_bps: u16`, `owner_bps: u16`, `reserve_bps: u16`, `reserve_target_krw: u64` |
| `VesselRegistered` | `register_vessel` | `pool: pubkey`, `vessel: pubkey`, `imo: u32`, `name: string`, `device_kind: u8`, `owner: pubkey`, `charterer: pubkey`, `data_provider: pubkey`, `verifier: pubkey`, `baseline: [BaselineCurve; 2]`, `max_beaufort: u8`, `min_hours_x10: u8`, `bau_bps: u16`, `uncertainty_bps: u16`, `protocol_hash: [u8; 32]`, `charterer_share_bps: u16` |
| `InvestorApproved` | `approve_investor` | `pool: pubkey`, `investor: pubkey`, `wallet: pubkey`, `token_account: pubkey`, `eligible: bool`, `tier: u8` |
| `Subscribed` | `subscribe` | `pool: pubkey`, `wallet: pubkey`, `units: u64`, `amount_krw: u64`, `investor_units: u64`, `investor_subscribed_krw: u64`, `sold_units: u64` |
| `PoolActivated` | `activate_pool` | `pool: pubkey`, `sold_units: u64`, `proceeds_krw: u64`, `proceeds_recipient: pubkey` |
| `VoyageSubmitted` | `submit_voyage` | `vessel: pubkey`, `voyage: pubkey`, `voyage_no: u32`, `data_provider: pubkey`, `departure_port: [u8; 5]`, `arrival_port: [u8; 5]`, `departure_ts: i64`, `arrival_ts: i64`, `distance_nm_x10: u32`, `hours_at_sea_x10: u32`, `cargo_tonnes: u32`, `loading_condition: LoadingCondition`, `fuel_grade: FuelGrade`, `fuel_consumed_kg: u64`, `eu_coverage_bps: u16`, `noon_report_count: u8`, `report_hash: [u8; 32]` |
| `VoyageVerified` | `verify_voyage(승인)` | `vessel: pubkey`, `voyage: pubkey`, `voyage_no: u32`, `verifier: pubkey`, `report_hash: [u8; 32]`, `protocol_hash: [u8; 32]`, `noon_report_count: u8`, `fuel_grade: FuelGrade`, `fuel_consumed_kg: u64`, `eu_coverage_bps: u16`, `loading_condition: LoadingCondition`, `baseline: BaselineCurve`, `max_beaufort: u8`, `min_hours_x10: u8`, `bau_bps: u16`, `uncertainty_bps: u16`, `charterer_share_bps: u16`, `emission_factor_x1000: u16`, `fuel_price_krw_per_tonne: u64`, `eua_price_krw_per_tonne: u64`, `price_date: u32`, `valid_days: u8`, `excluded_days: u8`, `baseline_fuel_kg: u64`, `adjusted_baseline_kg: u64`, `actual_fuel_kg: u64`, `creditable_saving_kg: u64`, `avoided_co2_kg: u64`, `fuel_saving_krw: u64`, `ets_saving_krw: u64`, `payable_krw: u64` |
| `VoyageRejected` | `verify_voyage(반려)` | `vessel: pubkey`, `voyage: pubkey`, `voyage_no: u32`, `verifier: pubkey`, `reason_code: u16` |
| `VoyageSettled` | `settle_voyage` | `pool: pubkey`, `vessel: pubkey`, `voyage: pubkey`, `voyage_no: u32`, `charterer: pubkey`, `payable_krw: u64`, `fee_krw: u64`, `reserve_krw: u64`, `investors_krw: u64`, `owner_krw: u64`, `sold_units: u64`, `acc_per_unit: u128`, `total_distributed_krw: u64` |
| `Claimed` | `claim` | `pool: pubkey`, `wallet: pubkey`, `amount_krw: u64`, `claimed_krw: u64` |
| `UnitsTransferred` | `transfer_units` | `pool: pubkey`, `from: pubkey`, `to: pubkey`, `units: u64`, `from_units: u64`, `to_units: u64` |
| `SupplyReconciled` | `reconcile_supply` | `pool: pubkey`, `account_manager: pubkey`, `registry_supply: u64`, `mint_supply: u64`, `supply_matches: bool`, `reconciled_at: i64` |

<p>표 5. 이벤트</p>

## 7. 오류 코드

| 번호 | 16진 | 이름 | 뜻 |
|---|---|---|---|
| 6000 | 0x1770 | `InvalidSplit` | 비율이 맞지 않는다 |
| 6001 | 0x1771 | `PoolNotOpen` | 풀이 청약 중이 아니다 |
| 6002 | 0x1772 | `NotEligible` | 적격 투자자가 아니다 |
| 6003 | 0x1773 | `InvestorCapExceeded` | 1인 한도 초과 |
| 6004 | 0x1774 | `PoolFull` | 목표 수량 초과 |
| 6005 | 0x1775 | `UnauthorizedProvider` | 등록된 데이터 제공자가 아니다 |
| 6006 | 0x1776 | `ReportMismatch` | noon report 합계와 항차 요약이 1% 넘게 다르다 |
| 6007 | 0x1777 | `UnauthorizedVerifier` | 등록된 검증기관이 아니다 |
| 6008 | 0x1778 | `VoyageNotVerified` | 검증되지 않은 항차 |
| 6009 | 0x1779 | `AlreadySettled` | 이미 정산된 항차 |
| 6010 | 0x177a | `NothingToClaim` | 청구액이 0 |
| 6011 | 0x177b | `PoolNotActive` | 풀이 Active가 아니다 |
| 6012 | 0x177c | `UnauthorizedCharterer` | 등록된 용선자가 아니다 |
| 6013 | 0x177d | `UnauthorizedAdmin` | 운영자가 아니다 |
| 6014 | 0x177e | `UnauthorizedAccountManager` | 계좌관리기관이 아니다 |
| 6015 | 0x177f | `InvalidVoyageStatus` | 항차가 Submitted 상태가 아니다 |
| 6016 | 0x1780 | `InvalidReportCount` | noon report 개수가 1~40이 아니다 |
| 6017 | 0x1781 | `InvalidTimeRange` | 도착 시각이 출발 시각보다 늦지 않다 |
| 6018 | 0x1782 | `InvalidCoverage` | `eu_coverage_bps`가 0·5000·10000이 아니다 |
| 6019 | 0x1783 | `InvalidBeaufort` | 보퍼트 값이 12를 넘는다. 스크러버가 아닌 선박의 운항보고에 미가동 비트(0x80)가 있을 때도 이 오류다 |
| 6020 | 0x1784 | `InvalidVoyageNumber` | 항차 번호가 다음 순번이 아니다 |
| 6021 | 0x1785 | `InvalidAmount` | 수량·금액이 0 |
| 6022 | 0x1786 | `InvalidParameter` | 인자가 허용 범위 밖 |
| 6023 | 0x1787 | `InvalidPrice` | 연료 가격이 0. 가격차 방식은 VLSFO·HSFO 가격 가운데 하나라도 0이면 이 오류다 |
| 6024 | 0x1788 | `NameTooLong` | 이름이 32바이트 초과 |
| 6025 | 0x1789 | `InsufficientUnits` | 보유 수량 부족 |
| 6026 | 0x178a | `NothingSold` | 판매된 수량이 없다 |
| 6027 | 0x178b | `InvalidBaselineCurve` | 기준선 곡선의 간격이 0이거나 순증가가 아니다 |
| 6028 | 0x178c | `BaselineFitTooWeak` | 회귀 결정계수가 0.8 이하 |
| 6029 | 0x178d | `MathOverflow` | 산술 넘침 |
| 6030 | 0x178e | `SelfTransfer` | 보내는 쪽과 받는 쪽이 같다 |
| 6031 | 0x178f | `UnsupportedSettlementMint` | 정산 민트에 Token-2022 확장이 있다 |
| 6032 | 0x1790 | `InvalidTier` | `tier`가 1(일반)·2(전문)가 아니다 |
| 6033 | 0x1791 | `FuelExceedsDailyMax` | 스크러버 선박의 구간 연료가 일 최대 소모량 × 시간 ÷ 24를 넘는다 |
| 6034 | 0x1792 | `InvalidFuelGrade` | 가격차 방식 항차의 연료 등급이 `Hfo`가 아니다 |

<p>표 6. 프로그램 오류</p>

프로그램 오류 외에 클라이언트가 만날 수 있는 오류:

| 오류 | 번호 | 상황 |
|---|---|---|
| Anchor `AccountNotInitialized` | 3012 | 승인되지 않은 지갑의 `subscribe`·`claim`·`transfer_units`(Investor 없음), `settle_voyage`의 `owner_token` 없음, `claim`의 `recipient_token` 없음. 로그에 계정 이름이 나온다 |
| Anchor `ConstraintHasOne` | 2001 | 풀·설정과 맞지 않는 금고·민트 계정 |
| Anchor `ConstraintSeeds` | 2006 | PDA 주소 불일치 |
| Anchor `ConstraintTokenOwner` / `ConstraintTokenMint` | 2015 / 2014 | 토큰 계정의 소유자·민트 불일치 |
| System `AccountAlreadyInUse` | `Custom(0)` | 같은 `pool_id`·IMO·항차 번호로 다시 생성 |
| Token `InsufficientFunds` | `Custom(1)` | tKRW 잔액 부족(`subscribe`, `settle_voyage`) |
| Token-2022 `AccountFrozen` | `Custom(17)` | 지갑이 명부 단위을 직접 전송 |

<p>표 7. 그 밖의 오류</p>

## 8. 초기 설계에서 달라진 점

| 항목 | 구현 | 이유 |
|---|---|---|
| `activate_pool` 추가 | admin이 청약을 닫고 청약 대금을 `proceeds_recipient`로 보낸다. Pool에 `subscription_vault`, `proceeds_recipient`가 있다 | 청약 대금과 분배 재원을 금고로 분리하고 정산을 Active 풀로 제한한다(`PoolNotActive`) |
| 기준선 | Vessel에 `baseline: [BaselineCurve; 2]`(만선·공선), Voyage에 `loading_condition` | 벌크선은 적재 상태에 따라 소모량이 다르다. 곡선 필드가 개별 필드에서 구조체 배열로 바뀌었다 |
| 서명자 | `subscribe`·`transfer_units`에 `account_manager` 공동 서명. 계정을 만드는 명령에 `payer` 분리 | 청약·이전은 법적 장부 반영 명령이다. 역할 키가 SOL 없이 서명만 하도록 한다 |
| `approve_investor(eligible, tier)` | 다시 호출해 적격을 철회할 수 있다(`init_if_needed`) | `NotEligible` 거절이 실제로 도달 가능한 상태여야 한다 |
| 투자자 구분 | `tier` 1 = 일반투자자, 2 = 전문투자자. 1인 한도는 일반투자자에게만 적용한다 | 1인 투자 한도는 일반투자자 보호 장치이고 전문투자자가 발행 물량의 대부분을 청약하는 구성을 허용한다 |
| `InvalidSplit` 조건 | 세 비율의 합이 정확히 10000이어야 한다(초과뿐 아니라 미달도 거절) | 분배 식에서 준비금을 뗀 나머지를 `investor:owner`로 나누므로 합이 10000일 때 비율의 뜻이 분명하다 |
| `subscribe`의 한도 검사 | `subscribed_krw + 금액` 검사에 더해 `(보유 + 청약 수량) × 단가`도 한도 이내여야 한다 | 이전으로 받은 수량이 있는 투자자가 청약으로 한도를 넘는 것을 막는다 |
| 곡선 단조 조건 | 순증가(같은 값 거절) | 구간 기울기가 0이면 속력과 무관한 기준선이 된다 |
| `fee_vault` | 프로그램이 만들지 않고 admin이 지정한 기존 tKRW 토큰 계정 | 수수료 인출 명령 없이 운영자가 바로 쓸 수 있다 |
| Voyage 추가 필드 | `reason_code`, `emission_factor_x1000`, 분배 내역(`fee_krw`, `reserve_krw`, `investors_krw`, `owner_krw`), `submitted_by`·`verified_by`·`settled_by`와 시각 | 화면이 이벤트 색인 없이 계정만 읽어 표시할 수 있다 |
| `price_date` | `u32` `YYYYMMDD` | 가격 기준일은 날짜 단위다 |
| 누계 갱신 시점 | `saved_fuel_kg`·`avoided_co2_kg`는 `verify_voyage`, `settled_krw`는 `settle_voyage` | 물량은 검증으로, 금액은 입금으로 확정된다 |
| 테스트 위치 | 산정식 단위 테스트는 `src/math.rs`, LiteSVM 테스트는 `tests/` | 순수 함수는 프로그램 적재 없이 검증한다 |
| `initialize_config` 권한 | 프로그램 업그레이드 권한자만 호출할 수 있다. 계정 `program`, `program_data`가 끝에 붙는다 | 배포 직후 제3자가 먼저 호출해 admin이 되는 것을 막는다(보안 검토) |
| 정산 민트 제한 | Token-2022 민트는 확장이 없어야 한다(`UnsupportedSettlementMint`) | 전송 수수료·전송 훅·영구 위임자 등은 금고 잔액을 기록과 어긋나게 한다(보안 검토) |
| 자기 이전 | `transfer_units`가 `SelfTransfer`로 명시적으로 거절한다. 받는 쪽 Investor와 토큰 계정은 `dup`으로 표시해 Anchor의 암묵적 중복 검사 대신 이 검사가 적용된다 | 거절 사유를 프로그램 오류 코드로 분명히 한다(보안 검토) |

<p>표 8. 초기 설계에서 달라진 점</p>

## 9. 알려진 한계

- `initialize_config`는 프로그램 업그레이드 권한자만 호출할 수 있다. 업그레이드 권한을 없앤(immutable) 뒤에는 초기화할 수 없으므로 권한을 없애기 전에 호출한다. Config를 고치는 명령(관리자·계좌관리기관·수수료·수수료 계정 변경)은 없다.
- Vessel의 역할 키, 기준선, 계수는 등록 뒤 바꿀 수 없다. 기준선 변경 이력은 범위 밖이다.
- 준비금 금고에서 꺼내는 명령과 풀을 `Closed`로 바꾸는 명령이 없다. 활성화되지 않은 풀의 청약 환불 명령도 없다.
- 강제이전, 전송 훅, 외부 가격 오라클 연동은 없다. `verify_voyage`의 가격은 검증기관이 넣은 값을 그대로 쓴다.
- noon report의 진위는 온체인에서 확인하지 않는다. `report_hash`로 원본 파일과 대조할 수 있을 뿐이다.
- 가격과 기준일은 검증기관 입력이며 프로그램이 지수와 대조하지 않는다. 두 가격(가격차 방식은 VLSFO와 HSFO)과 기준일은 항차와 이벤트에 기록된다. 등가 보정 계수(`bau_bps`)와 일 최대 소모량은 선박 등록 때 정한 고정값이며 항차별 실측 발열량이나 스크러버 전력을 반영하지 않는다. 일 최대 소모량은 구간별 과다 신고의 상한일 뿐 상한 이내의 신고값은 확인하지 못한다. 스크러버 가동 여부와 구간별 소모 연료가 고유황유인지는 운항보고의 신고값이다.
- 일 최대 소모량이 생기기 전에 등록된 스크러버 선박(값 0)은 구간 상한 검사를 받지 않는다. 등록 뒤에는 값을 넣을 수 없다.
- 산정 방식은 `device_kind` 한 값으로 정해지고 등록 뒤 바꿀 수 없다. 스크러버 선박은 기준선 방식으로 산정할 수 없다.
- 정산 민트의 확장 검사는 `initialize_config` 시점에 한 번 한다. Token-2022 확장은 민트 생성 뒤에 더할 수 없는 것이 대부분이지만, 민트 권한자의 추가 발행은 프로그램이 막지 못한다(tKRW는 시험용 토큰이다).
- 분배 금고에는 내림 잔액(정산 한 번에 수 원 이하)이 남고 이를 회수하는 명령은 없다.
- 적격이 철회된 투자자도 보유분의 `claim`과 `transfer_units`(보내는 쪽)는 할 수 있다. 받는 쪽만 적격을 검사한다.
- 선박은 한 풀에만 속한다. 한 풀의 선박 수에 상한은 없고 풀이 Active가 되면 선박을 더할 수 없다.
- 전문투자자(`tier = 2`)에게는 보유 한도가 없어 한 지갑이 발행 물량 전부를 보유할 수 있다. 구분의 근거(전문투자자 해당 여부)는 온체인에서 확인하지 않고 계좌관리기관의 지정을 따른다. `investor_cap_krw`와 5% 상한은 일반투자자에게만 적용된다.
- 감사받지 않은 시제품이다. devnet 시연용이다.

## 10. 참고한 오픈소스

| 대상 | 라이선스 | 쓴 부분 |
|---|---|---|
| `solana-developers/program-examples` | MIT | Token-2022 확장 민트의 초기화 순서(계정 생성 → 확장 초기화 → 민트 초기화), LiteSVM 테스트 틀. 코드를 복사하지 않고 순서와 구조만 참고했다 |
| Anchor(`anchor-lang`, `anchor-spl` 1.1.2) | Apache-2.0 | 프레임워크, `anchor init`이 만든 작업 공간 틀과 LiteSVM 테스트 틀 |
| LiteSVM 0.18.3 | Apache-2.0 | 테스트 실행기(dev 의존성) |
| SPL Token-2022, Associated Token Account 인터페이스 | Apache-2.0 | CPI 대상과 명령 빌더(`anchor-spl` 경유) |

<p>표 9. 참고한 오픈소스</p>

타 해커톤 수상작 코드는 쓰지 않았다.
