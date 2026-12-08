# deck: Tidemark 프로젝트 소개서

발표 장표 12쪽(16:9, 한 쪽 1920×1080 CSS 픽셀)을 HTML로 만들고 Chrome으로 PDF를 낸다. 디자인 규칙은 `docs/design-reference.md`에 있다.

## 1. 실행

```
pnpm --dir deck install
pnpm --dir deck build                  # 12쪽. onchain.json이 devnet이면 submission/ALPHA-deck.pdf, 아니면 deck/out/ALPHA-deck-draft.pdf
pnpm --dir deck build --public         # 공개 저장소용 → docs/ALPHA-deck.pdf (data/team.public.json 사용, team.json 없이 빌드됨. 내용은 제출본과 같다)
pnpm --dir deck build --skip-product   # 6·7쪽을 뺀 10쪽 검수용 → deck/out/ALPHA-deck-draft.pdf
pnpm --dir deck calc --print           # 계산만 다시 하고 기획 문서 표의 재현값을 출력
```

- 옵션 없는 빌드는 6·7쪽 입력(2절)이 없거나 규격에 맞지 않으면 무엇이 빠졌는지 알리고 실패한다.
- 레이아웃 점검에서 문제가 나오면 제출본을 덮어쓰지 않고 같은 쪽들을 `deck/out/ALPHA-deck-draft.pdf`로 낸다(무엇이 넘쳤는지 보는 용도).
- 제출본 `submission/ALPHA-deck.pdf`는 12쪽이 모두 되고 `onchain.json`의 `cluster`가 `devnet`일 때만 쓰인다. 로컬 검증자 기록이면 같은 12쪽을 검수용 파일로만 낸다.
- 빌드는 계산 → HTML(`deck/out/*.html`) → 레이아웃 점검 → PDF 순서다. 점검은 본문 넘침, 좌우 여백 이탈, 쪽 바닥글 겹침, 표 칸 넘침, 도표 글자 겹침, 허용하지 않은 글꼴을 본다. 제출본은 점검에서 문제가 나오면 쓰지 않는다. 검수용은 PDF를 쓰고 실패로 끝난다.
- Chrome은 `/Applications/Google Chrome.app`을 쓴다. 다른 경로는 `CHROME_PATH`로 준다.
- 10쪽 검수용 PDF의 쪽 번호는 12쪽 기준 번호 그대로다(5 다음이 8).

### devnet으로 바꿀 때

```
cp <scripts/tx-links.ts가 devnet 실행으로 낸 JSON> deck/data/onchain.json
# 화면을 다시 찍었으면 deck/assets/screens/*.png 6장도 바꾼다
pnpm --dir deck build
```

7쪽의 제목과 표, 10쪽의 실측 수수료, 12쪽의 실행 기록 건수가 그 파일의 값으로 바뀌고, 서명은 탐색기 링크가 된다. `data/team.json`에 `live_url`을 넣으면 7쪽에 주소와 QR 코드(빌드 때 `qrcode` 패키지로 로컬 생성)가 나온다.

## 2. 6·7쪽 입력

### 2.1 제품 화면: `deck/assets/screens/*.png`

아래 여섯 개는 모두 있어야 한다. 스크러버 화면 두 개는 있으면 6쪽에 더해지고(화면 8개, 4열) 없으면 빠진다. PNG, 1920×1080. 6쪽은 화면마다 핵심 영역만 16:9로 잘라 보이며, 자르는 위치(원본 픽셀의 x, y, 너비)는 `src/inputs.mjs`의 `SCREENS[].crop`과 `OPTIONAL_SCREENS[].crop`에 있다. 화면 배치가 바뀌면 이 좌표를 고친다.

| 파일 | 화면 |
|---|---|
| `overview.png` | 개요 `/` |
| `invest.png` | 투자자 `/invest` |
| `report.png` | 데이터 제공자 `/report` |
| `verify.png` | 검증기관 `/verify` |
| `settle.png` | 용선자 `/settle` |
| `registry.png` | 계좌관리기관 `/registry` |
| `scrubber-voyage.png` (선택) | 스크러버 항차 상세(가동 항차) |
| `scrubber-failure.png` (선택) | 스크러버 항차 상세(고장 항차, 지급액 0) |

<p>표 1. 화면 캡처 파일</p>

### 2.2 온체인 실행 기록: `deck/data/onchain.json`

`scripts/tx-links.ts`가 내는 JSON을 그대로 쓴다(지금은 `.private/onchain-localnet.json`의 사본).

```json
{
  "cluster": "devnet",
  "programId": "<base58 공개키>",
  "generatedAt": "2026-12-09T00:00:00.000Z",
  "steps": [
    { "step": "운항보고 제출", "instruction": "submit_voyage", "ok": true, "errorName": null, "reason": null,
      "signature": "<base58 서명>", "explorerUrl": "https://…", "feeLamports": 10000, "computeUnits": 58747 }
  ],
  "voyageCost": { "feeLamports": 20000, "computeUnits": 162969 },
  "priceSpread": {
    "poolName": "부산 스크러버 리스 1호(모의)", "spreadKrwPerTonne": 258609,
    "steps": [ { "…": "steps와 같은 형식" } ],
    "voyages": [
      { "key": "9900041-1", "eligibleFuelKg": 525330, "payableKrw": 55646383,
        "verify": { "signature": "<base58 서명>", "explorerUrl": "https://…", "computeUnits": 38179 },
        "settle": { "signature": "<base58 서명>", "explorerUrl": "https://…", "computeUnits": 83601 } }
    ]
  }
}
```

- `cluster`: `devnet`, `localnet`, `testnet`, `mainnet-beta` 가운데 하나. 장표의 표기와 제출본 생성 여부를 정한다.
- `steps`: 실행한 트랜잭션 전부. 성공한 `submit_voyage`, `verify_voyage`, `settle_voyage`, `claim`이 하나 이상씩 있어야 하고(처음 것이 7쪽 위 표에 나온다), 거절(`ok: false`)에는 `errorName`이 있어야 한다.
- 거절 3종이 반드시 있어야 한다: `subscribe`의 `InvestorCapExceeded`, `settle_voyage`의 `VoyageNotVerified`, `transfer_units`의 `NotEligible`. 그 밖의 거절도 모두 7쪽 표에 나온다.
- `priceSpread`: 스크러버 풀(가격차 방식)의 실행 기록. `voyages`가 7쪽의 스크러버 항차 표(대상 소모량, 지급액, 검증·정산 연산량과 탐색기 링크)가 되고, `steps`의 건수는 7쪽과 12쪽의 트랜잭션 수에 더해진다.
- `voyageCost`: 첫 항차의 검증과 정산의 수수료·연산량 합. 10쪽 "왜 Solana"에도 쓰인다.
- `explorerUrl`은 로컬 검증자가 아닐 때 필수다. 로컬 검증자 기록이면 링크 없이 서명 앞뒤 8자만 보인다.

## 3. 그 밖의 입력

| 파일 | 내용 |
|---|---|
| `data/team.json`, `data/team.public.json` | 팀명, 구성원(`name`, `role`, `background[]`), `work[]`(12쪽 "한 일"에 덧붙일 줄. 기본 줄은 `figures.json`과 `onchain.json`의 값으로 만들어진다), `contact`, `repo_url`, `live_url`. 빈 항목은 장표에 그리지 않는다. 이름·소속·연락처는 넣지 않으며 역할이 12쪽 타일의 제목이 된다. `live_url`은 7쪽과 12쪽에 나온다 |
| `data/pool.json` | 라이브 데모 풀의 `create_pool` 설정값 |
| `data/assumptions.json` | 발행 손익, 스크러버 리스 풀(가격차 민감도, 연 해상일), 절감 설비 현금흐름의 전제 [가정] |
| `data/literature.json` | 장표에 그대로 인용하는 문헌 값과 출처 |
| `../data/*.json`, `../data/voyages/*.json` | 가격·환율, EU MRV 공개값 집계(편입 후보 수 포함), 모의 선박·항차와 산정 기대값, 스크러버 풀(`price_spread_pool`, `price_spread_voyages`), 공개 실선 자료 요약(`real-noon-summary.json`) |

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
