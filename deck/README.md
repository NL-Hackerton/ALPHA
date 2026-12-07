# deck: ALPHA 프로젝트 소개서

발표 장표 12쪽(16:9, 한 쪽 1920×1080 CSS 픽셀)을 HTML로 만들고 Chrome으로 PDF를 낸다. 디자인 규칙은 `docs/design-reference.md`에 있다.

## 1. 실행

```
pnpm --dir deck install
pnpm --dir deck build                  # 12쪽 → submission/ALPHA-deck.pdf
pnpm --dir deck build --skip-product   # 6·7쪽을 뺀 10쪽 검수용 → deck/out/ALPHA-deck-draft.pdf
pnpm --dir deck calc --print           # 계산만 다시 하고 초안 표 재현값을 출력
```

- 옵션 없는 빌드는 6·7쪽 입력(2절)이 없거나 규격에 맞지 않으면 무엇이 빠졌는지 알리고 실패한다. `submission/ALPHA-deck.pdf`는 12쪽이 모두 될 때만 쓰인다.
- 빌드는 계산 → HTML(`deck/out/*.html`) → 레이아웃 점검 → PDF 순서다. 점검은 본문 넘침, 좌우 여백 이탈, 쪽 바닥글 겹침, 표 칸 넘침, 도표 글자 겹침, 허용하지 않은 글꼴을 본다. 12쪽 빌드는 점검에서 문제가 나오면 PDF를 쓰지 않는다. 검수용 빌드는 PDF를 쓰고 실패로 끝난다.
- Chrome은 `/Applications/Google Chrome.app`을 쓴다. 다른 경로는 `CHROME_PATH`로 준다.
- 검수용 PDF의 쪽 번호는 12쪽 기준 번호 그대로다(5 다음이 8).

## 2. 6·7쪽 입력

### 2.1 제품 화면: `deck/assets/screens/*.png`

파일 여섯 개가 모두 있어야 한다. PNG, 가로 1280px 이상, 가로:세로 16:9(예: 1280×720 뷰포트 캡처).

| 파일 | 화면 |
|---|---|
| `overview.png` | 개요 `/` |
| `invest.png` | 투자자 `/invest` |
| `report.png` | 데이터 제공자 `/report` |
| `verify.png` | 검증기관 `/verify` |
| `settle.png` | 용선자 `/settle` |
| `registry.png` | 계좌관리기관 `/registry` |

<p>표 1. 화면 캡처 파일</p>

### 2.2 devnet 실측: `deck/data/onchain.json`

```json
{
  "cluster": "devnet",
  "program_id": "<base58 공개키>",
  "measured_on": "YYYY-MM-DD",
  "voyage_key": "9900014-1",
  "steps": [
    { "instruction": "submit_voyage", "signature": "<base58 서명>", "explorer_url": "https://…", "fee_lamports": 0, "compute_units": 0 },
    { "instruction": "verify_voyage", "signature": "…", "explorer_url": "https://…", "fee_lamports": 0, "compute_units": 0 },
    { "instruction": "settle_voyage", "signature": "…", "explorer_url": "https://…", "fee_lamports": 0, "compute_units": 0 },
    { "instruction": "claim", "signature": "…", "explorer_url": "https://…", "fee_lamports": 0, "compute_units": 0 }
  ],
  "rejections": [
    { "key": "investor_cap", "error_name": "<프로그램 오류 이름>", "signature": "…", "explorer_url": "https://…" },
    { "key": "unverified_settle", "error_name": "…", "signature": "…", "explorer_url": "https://…" },
    { "key": "ineligible_transfer", "error_name": "…", "signature": "…", "explorer_url": "https://…" }
  ],
  "crosscheck": [
    { "voyage_key": "9900014-1", "creditable_saving_kg": 0, "payable_krw": 0 }
  ],
  "tests": { "program_passed": 0, "web_passed": 0, "command": "cargo test -p alpha" }
}
```

- `steps`: `voyage_key` 항차 한 건의 네 단계. `fee_lamports`는 트랜잭션의 `meta.fee`, `compute_units`는 `meta.computeUnitsConsumed`이며 0보다 큰 정수다.
- `rejections`: 거절 3종(한도 초과 청약, 미검증 항차 정산, 미적격 지갑 이전)의 실패한 트랜잭션.
- `crosscheck`: 항차별 Voyage 계정의 온체인 값. 빌드가 `data/expected.json`과 대조하고, 하나라도 다르면 실패한다.
- `tests.web_passed`는 없어도 된다. 나머지 항목은 모두 필수다.
- 위 예시의 0과 `…`는 자리 표시다. 실제 값이 아니면 빌드가 거절한다.
- 이 파일이 있으면 10쪽 "왜 Solana"에 제출·검증·정산 수수료 합계가, 12쪽에 테스트 건수가 함께 나온다.

## 3. 그 밖의 입력

| 파일 | 내용 |
|---|---|
| `data/team.json` | 참가 형태, 팀명, 구성원(`name`, `role`, `background[]`), `contact`, `repo_url`, `live_url`. 빈 항목은 장표에 그리지 않는다 |
| `data/pool.json` | 라이브 데모 풀의 `create_pool` 설정값 |
| `data/assumptions.json` | 발행 손익, 투자자 현금흐름, 사업 단계의 전제 [가정] |
| `data/literature.json` | 장표에 그대로 인용하는 문헌 값과 출처 |
| `../data/*.json`, `../data/voyages/*.json` | 가격·환율, EU MRV 공개값 집계, 모의 선박·항차와 산정 기대값 |

<p>표 2. 입력 파일</p>

`calc.mjs`가 위 파일만으로 `data/figures.json`을 만들고, 장표의 수치는 모두 이 파일(과 `onchain.json`)에서 온다. `figures.json`은 빌드 때마다 다시 쓰이므로 손으로 고치지 않는다.

## 4. 구조

| 경로 | 내용 |
|---|---|
| `calc.mjs` | 계산. `spec_reproduction`에 초안의 식을 그대로 넣은 값을 따로 남긴다 |
| `build.mjs` | 토큰 CSS 생성(`@carbon/themes`, `@carbon/type`, `@carbon/layout`), HTML 조립, 레이아웃 점검, PDF |
| `src/slides.mjs` | 쪽별 내용 |
| `src/charts.mjs` | 구조도, 선종별 막대, 기준선 도표(SVG) |
| `src/inputs.mjs` | 6·7쪽 입력의 규격 검사 |
| `src/styles.css` | 배치. 색·크기·간격은 토큰 변수만 쓴다 |
| `out/` | HTML, 검수용 PDF, 쪽별 PNG, `visual-review.md` |

<p>표 3. 파일 구성</p>

## 5. 시각 검수

```
pdftoppm -r 80 -png deck/out/ALPHA-deck-draft.pdf deck/out/png/p
pdffonts deck/out/ALPHA-deck-draft.pdf
```

쪽별 PNG를 한 장씩 열어 보고 `out/visual-review.md`에 관찰과 판정을 적는다. `pdffonts` 결과에는 IBM Plex Sans KR 3종과 IBM Plex Mono만 있어야 한다.
