# 소개서 장표의 디자인 기준

`deck/`의 장표가 따르는 출처와 적용 규칙이다. 웹 화면과 같은 IBM Carbon 토큰을 쓰고, 장표에 맞게 expressive 타이포를 고른다. 출처는 2026-12-08에 열어 확인했다.

## 1. 출처

| # | 출처 | 주소 | 가져온 내용 |
|---|---|---|---|
| 1 | Carbon Design System, Typography: Type sets | https://carbondesignsystem.com/elements/typography/type-sets/ | "The productive type set uses a base type size of 14px, while the expressive type set uses a base type size of 16px." fluid heading은 breakpoint마다 크기가 바뀐다 |
| 2 | Carbon Design System, Typography: Style strategies | https://carbondesignsystem.com/elements/typography/style-strategies/ | expressive는 "Users are trying to learn and explore, and are primarily scanning and reading"일 때 쓴다 |
| 3 | Carbon Design System, 2x Grid | https://carbondesignsystem.com/elements/2x-grid/overview/ | "The basic unit of 2x Grid geometry is the 8-pixel square mini unit." 간격이 있는 격자의 gutter는 32px, 바깥 여백은 breakpoint 안에서 고정 |
| 4 | Carbon Design System, Data visualization: Color palettes | https://carbondesignsystem.com/data-visualization/color-palettes/ | Alert 색은 상태에만 쓴다. 한 범주만 있는 도표는 한 색으로 그린다 |
| 5 | Carbon Design System, Data visualization: Legends | https://carbondesignsystem.com/data-visualization/legends/ | "When possible, avoid using a legend and label data representations directly." |
| 6 | Carbon Design System, Data visualization: Axes and labels | https://carbondesignsystem.com/data-visualization/axes-and-labels/ | "Always start numerical axes at zero for part-to-whole and comparisons charts, such as bar and area chart." |
| 7 | IBM Design Language, Data visualization: Overview | https://www.ibm.com/design/language/data-visualization/overview/ | 도표는 한눈에 메시지를 전하고("communicate a message at a glance") 복잡해 보이게 하는 요소를 뺀다 |
| 8 | IBM Design Language, Technical diagrams: Design | https://www.ibm.com/design/language/infographics/technical-diagrams/design/ | 연결선은 격자 위에 직각으로 긋는다. 색만으로 구분하지 않고 선 모양이나 레이블을 함께 쓴다. 범례를 둔다. 노드 외곽선 1px, 글자는 왼쪽 정렬 |
| 9 | IBM Design Language, Typography: Type basics | https://www.ibm.com/design/language/typography/type-basics/ | 제목과 부제는 굵기 또는 크기 가운데 하나로 구분한다. 줄 길이는 짧게 |
| 10 | `@carbon/themes` 11.87, `@carbon/type` 11.72, `@carbon/layout` 11.64 | npm 패키지(`deck/node_modules`) | Gray 10·Gray 100 테마 값, 타이포 스케일, 간격 값. 장표의 CSS 변수는 빌드가 이 패키지에서 만든다 |
| 11 | 컨설팅·투자은행 장표 관행 정리 | https://deckary.com/blog/consulting-slide-standards , https://noxi.ai/blog/consulting-style-slides , https://blog.getquikturn.io/blog/investment-banking-templates | 제목은 결론을 말하는 완결 문장이며 두 줄 이내. 한 장에 주장 하나. 모든 도표와 표에 출처, 추정과 가정에는 표시. 장마다 같은 바닥글 |

<p>표 1. 출처. 11번은 검색 요약으로 확인한 2차 정리이며 실무 관행의 참고로만 썼다</p>

IBM Design Language에는 발표 장표만 다루는 공개 지침 페이지를 찾지 못했다. 그래서 타이포·격자·도표·구조도 지침(1~9)을 장표에 옮겨 적용했다.

## 2. 적용 규칙

### 2.1 캔버스와 격자

- 한 쪽은 1920×1080px이다. 2x Grid 16열, gutter 32px(`$spacing-07`), 좌우 여백 64px(`$spacing-10`), 위 여백 48px(`$spacing-09`), 쪽 바닥글 48px.
- 블록 사이 24px(`$spacing-06`), 블록 안 요소 사이 8~16px(`$spacing-03`~`$spacing-05`). 간격은 `@carbon/layout`의 값만 쓴다.
- 쪽 구성은 위에서부터 제목, 본문, 각주, 바닥글로 고정한다. 각주는 본문 아래 선 밑에 2단으로 둔다.

### 2.2 색

| 역할 | 토큰(Gray 10) | 값 |
|---|---|---|
| 쪽 배경 | `$background` | #f4f4f4 |
| 표·타일 배경 | `$layer-01` | #ffffff |
| 표 머리, Tidemark 띠 | `$layer-accent-01` | #e0e0e0 |
| 글자 | `$text-primary` | #161616 |
| 데이터 흐름 선 | `$text-secondary` | #525252 |
| 구분선 | `$border-subtle-01`, `$border-strong-01` | #e0e0e0, #8d8d8d |
| 강조(원화 흐름, 강조 막대·행, 실측 점) | `$interactive` = Blue 60 | #0f62fe |
| 상태 | `$support-success`, `$support-info`, `$support-warning`, `$support-error` | #24a148, #0043ce, #f1c21b, #da1e28 |

<p>표 2. 색 토큰. 표지는 같은 토큰의 Gray 100 테마 값을 쓴다</p>

- 강조색은 Blue 60 하나다. 상태색은 상태 표시(확정, 예고, 공백, 거절)에만 쓰고 모양(원, 사각, 마름모)과 글자를 함께 둔다.
- 회색 글자로 된 보조 설명을 두지 않는다. `$text-secondary`는 데이터 흐름 선과 11쪽의 가정 행에만 쓴다.
- 그라데이션, 그림자, 둥근 모서리 블록, 장식 그림, 사진, 이모지를 쓰지 않는다.

### 2.3 타이포

글꼴은 IBM Plex Sans KR(Light 300, Regular 400, SemiBold 600)과 IBM Plex Mono(Regular)이며 `@ibm/plex-sans-kr`, `@ibm/plex-mono`의 파일을 PDF에 넣는다. 한 쪽이 Carbon의 가장 넓은 breakpoint(max, 1584px)보다 넓은 고정 캔버스이므로 fluid 스타일은 표의 단계 값으로 고정한다.

| 역할 | 토큰과 단계 | 크기 / 행간 / 굵기 |
|---|---|---|
| 표지 문장 | `fluid-display-01` max | 76px / 84px / 300 |
| 쪽 제목(주장 문장) | `fluid-heading-05` xlg | 48px / 56px / 300 |
| 대표 수치 | `fluid-heading-05` max | 60px / 72px / 300 |
| 표지 정의 문장 | `fluid-paragraph-01` max | 32px / 40px / 300 |
| 강조 본문 | `fluid-heading-03` max | 24px / 32px / 400 |
| 본문, 표 | `fluid-heading-03` 기본 | 20px / 28px / 400 |
| 조밀한 표, 도표 글자 | `body-02` | 16px / 24px / 400 |
| 표 머리, 블록 제목 | `heading-02` | 16px / 24px / 600 |
| 각주, 바닥글 | `body-compact-02` | 16px / 24px / 400 |
| 서명·주소·명령 이름 | `code-02` | IBM Plex Mono 14px / 20px |

<p>표 3. 타이포 역할. 행간은 4px 단위로 맞춘 값이다</p>

- 제목은 xlg 단계(48px)를 쓴다. max 단계(60px)는 두 줄 주장 문장이 본문 높이를 넘게 만들어 대표 수치에만 쓴다.
- 가장 작은 글자는 16px(각주)이고 Mono만 14px이다. 12px 토큰은 쓰지 않는다.
- 글자는 왼쪽 정렬, 수치는 오른쪽 정렬에 tabular figures다. 본문 안의 강조는 굵기 600 하나로 한다.

### 2.4 글

- 제목이 그 장의 결론이다. 평서문 한 문장, 두 줄 이내. 본문은 명사형으로 끝낸다.
- 한 장에 주장 하나. 본문은 수치, 표, 도표로 채우고 설명 문단을 두지 않는다.
- 모든 수치에 각주로 출처(문서명, 연도 또는 기준일)를 단다. 계산값은 `[계산]`과 식, 전제는 `[가정]`, 검색 발췌로만 확인한 값은 "보도·발췌 확인"으로 적는다.
- 영어 용어는 원어 그대로 쓴다(EU MRV, noon report, BIMCO, Schedule II, Token-2022).

### 2.5 도표와 구조도

- 막대는 0에서 시작한다(3쪽). 산점도의 세로축은 10에서 시작하며 축 제목에 그 사실을 적는다(5쪽).
- 한 범주의 막대는 한 색(`$border-strong-01`)으로 그리고 주장과 관계된 막대 하나만 Blue 60으로 한다. 값은 막대 끝에 직접 적고 축 눈금은 생략한다.
- 곡선에는 이름을 직접 붙인다. 점의 종류는 도표 안의 표식 설명 세 줄로 구분한다(모양과 채움).
- 구조도(2쪽): 노드는 흰 바탕에 1px 외곽선, 연결선은 직각이다. 원화 흐름은 Blue 60 실선 3px, 데이터 흐름은 `$text-secondary` 점선 2px, 계약·권리 관계는 `$text-primary` 실선 1px로 구분하고 선마다 레이블을 붙이며 범례를 둔다. Tidemark 계층은 `$layer-accent-01` 띠로 따로 둔다.
- 도표와 구조도는 모두 SVG로 직접 그리고 같은 CSS 변수를 쓴다.

## 3. 지키는 방법

- `deck/build.mjs`가 색, 타이포, 간격의 CSS 변수를 Carbon 패키지에서 만든다. `deck/src/styles.css`에는 16진수 색과 글자 크기 수치가 없다.
- 빌드의 레이아웃 점검이 넘침, 겹침, 허용하지 않은 글꼴을 잡는다. `pdffonts`로 PDF에 든 글꼴을 확인한다.
- 쪽별 시각 검수 기록은 `deck/out/visual-review.md`에 있다.
