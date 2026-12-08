# video: 데모 영상과 피칭 영상 제작

데모 영상(3분 이내, 배경 음악과 자막)과 피칭 영상(3분 내외, 내레이션)을 만드는 스크립트다. 대본은 `docs/scripts/demo.md`, `docs/scripts/pitch.md`에 있다. 두 영상 모두 1920×1080, 30fps, H.264, AAC 48kHz의 mp4로 나온다. 데모 영상의 프레임은 위쪽 1920×960의 화면 영역과 아래쪽 1920×120의 자막 띠로 나뉘며, 띠는 제품 화면을 가리지 않는다.

## 1. 준비

```
cd video
pnpm install --ignore-workspace
```

- Node.js 22 이상, `ffmpeg`와 `ffprobe`(libx264, aac)가 필요하다.
- Playwright 1.63.0의 Chromium을 쓴다. 브라우저가 없으면 `pnpm exec playwright install chromium`으로 받는다.
- 글꼴은 `@ibm/plex-sans-kr`, `@ibm/plex-mono` 패키지의 파일을 쓴다. 시스템 글꼴에 기대지 않는다.

## 2. 입력

| 입력 | 위치 | 쓰는 곳 |
|---|---|---|
| 기준 주소 | `--base`(기본 `http://localhost:3200`) | 데모 녹화. 최종본은 devnet 배포 주소 |
| 라이브 주소, 저장소 주소, 발표자 이름 | `config.json`의 `liveUrl`, `repoUrl`, `presenter`. 두 주소가 비어 있으면 `deck/data/team.json`의 `live_url`, `repo_url`을 읽는다 | 데모 마지막 카드, 피칭 마지막 장면, 피칭 팀 구간의 첫 문장 |
| 목소리 | 환경 변수 `ELEVENLABS_VOICE_ID`(없으면 실패). 말 속도는 `config.json`의 `voiceSpeed` | 피칭 내레이션 |
| 배경 음악 | `--music`(예: `music/bed.mp3`, 저장소에 넣지 않는다) | 데모 합성 |
| ElevenLabs API 키 | 환경 변수 `ELEVENLABS_API_KEY`. 파일에 적지 않는다 | 피칭 내레이션 |
| 장면 정의 | `demo/scenes.mjs`, `pitch/script.mjs`, `pitch/scenes.mjs` | 화면 문구가 바뀌면 이 세 파일만 고친다 |

<p>표 1. 입력</p>

## 3. 최종 제작 절차

명령은 모두 `video/`에서 실행한다.

```
# 1) 데모 녹화: 실제 트랜잭션이 나간다(약 3분 30초)
node record-demo.mjs --base https://alpha-rwa.vercel.app --hold-scale 0.8   # 3.1절

# 2) 데모 합성: 음악 파일이 없거나 주소가 비어 있으면 실패한다
node compose-demo.mjs --music music/bed.mp3          # out/demo-final.mp4, out/demo-final.srt (음악 전: --no-music, 3.2절)

# 3) 피칭 내레이션 합성(바뀐 구간만 다시 합성한다)
ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... node tts.mjs

# 4) 피칭 합성: 제품 화면은 1)의 녹화본에서 자른다
node compose-pitch.mjs                                # out/pitch-final.mp4, out/pitch-final.srt

# 5) 검수용 프레임
node frames.mjs out/demo-final.mp4
node frames.mjs out/pitch-final.mp4
```

시험 렌더는 `node compose-demo.mjs --draft`, `node compose-pitch.mjs --draft`다. 음악 없이 무음 트랙을 넣고, 주소가 비어 있으면 "제출 전 입력"으로 표시하며, 로컬 검증자 녹화본도 받는다. 결과는 `out/demo-draft.mp4`, `out/pitch-draft.mp4`다.

최종 렌더가 실패하는 조건은 다음과 같다.

- 데모: `--music`도 `--no-music`도 없음, 음악 파일 없음, `liveUrl` 또는 `repoUrl` 없음, 녹화가 끝까지 가지 않음, 녹화 클러스터가 devnet이 아님, 길이가 170~178초 밖.
- 데모: 4초 미만으로 떠 있는 자막이 있음(시험 렌더는 경고만 한다).
- 피칭: 제품 화면으로 쓸 녹화본 없음, `liveUrl` 또는 `repoUrl` 없음, 길이가 165~178초 밖. `tts.mjs`는 내레이션 합이 178초에 맞지 않으면 종료 코드 2로 끝난다. 그때는 `pitch/script.mjs`의 문장을 줄이고 다시 합성한다.

### 3.1 devnet 녹화의 멈춤 배율

2026-12-08에 라이브 주소(Solana devnet)에서 `--hold-scale 0.8`로 녹화한 본이 171.4초다(본편 161.4초, 재생 속도 보정 없음).

- devnet에서는 탐색기 구간 2회(구간마다 요약 2.4초, 로그 3.0초에 배율을 곱한 시간과 이동)와 확정 대기가 더해진다. 배율 1.0이면 본편이 장면 `budget`의 합(165초)을 10초 넘게 넘는다. 0.8이면 조작 시간이 `budget`의 합과 거의 같아진다.
- 기다리는 시간은 1.0초를 넘으면 앞 0.5초와 뒤 0.3초만 남는다. devnet의 확정 대기가 2초든 20초든 최종 길이는 같다. 새 데모 시작의 대기만 진행 표시가 보이게 앞 2.5초를 남긴다.
- `budget`은 누적으로 맞춘다. 앞 장면이 넘친 시간은 뒤 장면의 여유에서 갚고, 본편이 `budget`의 합보다 짧으면 장면 끝에서 그만큼 기다린다. 자막의 최소 4초는 배율과 무관하게 지켜진다.
- 녹화 뒤 `compose-demo.mjs`가 재생 속도를 0.97~1.0배 밖으로 조정했다고 출력하면 배율을 0.05씩 고쳐 다시 녹화한다(길면 낮추고 짧으면 높인다).
- 녹화 한 번에 릴레이어 SOL 약 0.03과 세션 풀 하나를 쓴다.

```
node record-demo.mjs --base https://alpha-rwa.vercel.app --hold-scale 0.8
```

### 3.2 음악 파일이 오기 전과 온 뒤

음악 없이 최종 검사를 모두 거친 판은 `node compose-demo.mjs --no-music`으로 만든다(`out/demo-final-nobgm.mp4`, 무음 트랙, 자막 파일 `out/demo-final-nobgm.srt`). 음악이 오면 다시 녹화하지 않고 합성만 한다. `out/demo-raw.webm`과 `out/demo-timeline.json`을 그대로 둔다(사본: `out/demo-raw-devnet-3.webm`, `out/demo-timeline-devnet-3.json`).

```
node compose-demo.mjs --music <파일>     # out/demo-final.mp4, out/demo-final.srt
```

이 타임라인에는 손으로 넣은 대기 구간이 둘 있다. 계좌관리기관 화면의 첫 로딩(녹화본 54.30~57.86초)과 청구 앞 투자자 화면의 로딩(142.14~142.70초)에서 빈 스켈레톤이 보여, 통째로 빼도록 `head`와 `tail`을 0으로 두고 `waits`에 더했다. 그 뒤 화면 이동의 로딩을 대기로 기록하도록 `demo/scenes.mjs`의 `go`를 고쳤으므로 다음 녹화부터는 자동으로 잘린다.

## 4. 각 단계가 하는 일

### 4.1 데모 녹화 (`record-demo.mjs`)

- Chromium을 CSS 1280×640, 표시 배율 150%로 띄워 1920×960 장치 픽셀로 녹화한다. 화면의 본문 글자(14px)는 영상에서 21px 높이가 된다. 화면은 이 크기에서 각 행동의 버튼과 결과가 스크롤 없이 들어오게 배치돼 있다(`docs/QA-REPORT.md`). 배율과 띠 높이는 `lib/driver.mjs`의 `SCALE`, `BAND`다.
- `demo/scenes.mjs`의 장면 7개를 차례로 조작한다. 풀 활성화도 화면에서 누르는 장면으로 들어 있다. 요소는 역할과 한글 레이블로 찾는다(예: `getByRole("button", { name: "검증 승인" })`). 클릭과 입력은 실제 마우스·키보드 이벤트이고, 버튼마다 실제 트랜잭션이 나간다. 결과는 화면의 "확정" 또는 "거절" 알림이 뜰 때까지 기다린다.
- 커서는 녹화 세션에만 넣는 표시 요소다(`lib/driver.mjs`의 `CURSOR_SCRIPT`). 페이지의 값과 상태는 건드리지 않는다.
- 마우스는 가감속을 주어 움직이고, 스크롤은 휠 이벤트를 잘게 나눠 보낸다. 검증 승인 뒤 절감량 산정 표로 내려갈 때는 더 느리게 스크롤한다(`reveal`의 `slow`).
- devnet이면 검증 승인(성공)과 지갑 직접 전송(거절)의 서명을 같은 탭에서 explorer.solana.com으로 연다. 상태(Success 또는 Error)와 Logs 제목이 보일 때까지 기다린 뒤(이 로딩은 대기로 잘린다) 요약을 보이고, 휠 이벤트 한 번으로 페이지 끝의 프로그램 로그로 가서 머문다. 장면은 탐색기에서 끝나고, 다음 화면 이동 때 앱을 다시 연다(이 로딩도 잘린다). 로컬 검증자면 건너뛴다. `--explorer never`로 끌 수 있다.
- 산출물: `out/demo-raw.webm`, `out/demo-timeline.json`. 타임라인에는 장면의 시작·끝, 자막의 시작·끝, 트랜잭션의 서명·명령·성공 여부·오류·수수료·연산량, 편집으로 뺄 구간(`cuts`), 확정 대기 구간(`waits`)이 들어 있다. 실패하면 `out/record-failure.png`를 남기고 종료 코드 1로 끝난다.
- 자막은 4초 이상 머문다. 자막을 바꾸기 전에 모자란 시간을 기다린다.
- 장면마다 `budget`(초)이 있고 누적으로 맞춘다. 본편이 그때까지의 `budget` 합보다 짧으면 장면 끝에서 기다린다. 0.5초 넘게 길면 로그에 `OVER`가 찍힌다.
- 선택 인자: `--hold-scale 0.8`(멈춤 시간을 일괄 조정, 3.1절), `--headed`(창을 띄워 확인), `--only id,id`(일부 장면만. 디버깅용이며 앞 장면의 상태가 필요하다).

### 4.2 데모 합성 (`compose-demo.mjs`)

- 녹화본에서 `cuts`를 통째로 빼고, `waits`는 앞 0.5초와 뒤 0.3초만 남긴다(`head`, `tail`이 적힌 대기는 그 값만큼 남긴다). 뺀 구간은 고장 항차 앞의 운항보고 제출 3건(자막에 적는다)과 기다리는 시간(트랜잭션 확정, 탐색기와 화면의 로딩)이다. 자막 띠의 글은 영상과 같은 이름의 SRT 파일로도 나온다. 화면에 나오는 결과는 모두 실제 트랜잭션의 결과다.
- 앞에 5초 카드(제품 이름, 한 줄 정의, 프로그램 ID, 클러스터, 기술 구성 한 줄), 뒤에 5초 카드(라이브 주소, 저장소 주소, 프로그램 ID)를 붙인다.
- 녹화본(1920×960)을 프레임 위쪽에 두고 아래 120px 띠에 단계(예: 3 / 7), 장면 제목, 자막을 둔다. 띠와 카드는 HTML을 PNG로 그려 `overlay`로 놓는다(이 PC의 ffmpeg에는 `drawtext`와 `subtitles` 필터가 없다). 자막이 두 줄을 넘으면 합성이 멈춘다. 자막의 `{cu}`는 그 자막이 이름을 든 명령의 실측 연산량(녹화 기록의 `computeUnits`)으로 바뀐다.
- 길이가 170~178초를 벗어나면 본편의 재생 속도를 7% 안에서 조정해 175초에 맞춘다. 7%를 넘게 조정해야 하면 실패한다. 그때는 `demo/scenes.mjs`의 멈춤 시간과 `budget`을 고쳐 다시 녹화한다.
- 배경 음악이 영상보다 짧으면(예: 128초 곡) 곡을 이어 붙여 길이를 맞춘다. 이음매에서는 곡의 끝 4초와 처음 4초를 교차 페이드로 겹친다(`lib/audio.mjs`의 `SEAM_SECONDS`). 그 뒤 영상 길이로 자르고, 처음 1.5초와 마지막 3초에 페이드를 주고, 통합 음량을 −20 LUFS에 맞춘다(측정 뒤 일정한 이득을 준다).

### 4.3 피칭 내레이션 (`tts.mjs`)

- `pitch/script.mjs`의 구간 7개를 구간별 파일로 합성한다(`out/tts/<구간>.mp3`). 합성기에는 읽기 표기(`READINGS`)로 바꾼 글을 보낸다.
- 모델은 계정의 모델 목록을 API로 받아, 한국어 음성 합성이 되는 것 가운데 `eleven_v4`, `eleven_v3`, `eleven_multilingual_v2` 순서로 먼저 있는 것을 쓴다. 2026-12-08에는 `eleven_v4`였다.
- 문장 경계 시각은 API의 글자별 시각 정보에서 얻는다. 장면 교체와 자막이 이 시각을 쓴다(`out/tts/manifest.json`).
- `--compare`는 첫 구간을 환경 변수 `ELEVENLABS_VOICE_CANDIDATES`(쉼표로 나눈 목소리 ID)의 후보들로 합성해 `out/voice-samples/`에 표본과 `metrics.json`을 남긴다.
- 발표자 이름을 넣은 판은 다음 한 줄로 만든다. 팀 구간만 다시 합성되고 첫 문장 "ALPHA를 만든 <이름>입니다."가 더해진다. 음성이 약 1.6초 늘어 전체가 약 177.7초가 된다(시험 이름으로 잰 값. 상한 180초).

```
ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... node tts.mjs --presenter "<이름>" && node compose-pitch.mjs
```

- `--presenter`는 `config.json`의 `presenter`보다 앞선다. 이름이 정해지면 `config.json`에 적어 두는 쪽이 안전하다(인자 없이 `tts.mjs`를 다시 돌리면 이름 없는 판으로 돌아간다). 이름이 길어 `tts.mjs`가 길이 초과로 멈추면 `pitch/script.mjs`의 문장을 줄인다.

### 4.4 피칭 합성 (`compose-pitch.mjs`)

- `pitch/scenes.mjs`의 장면을 1920×1080 PNG로 그린다(`out/pitch-scenes/`). 장면만 다시 그리려면 `node pitch/render-scenes.mjs`를 쓴다.
- 구간 음성 사이에 0.5초의 숨을 두고, 장면 길이를 음성의 실제 길이에 맞춘다. 내레이션은 통합 음량 −16 LUFS에 맞춘다.
- 마지막 구간의 제품 화면은 데모 녹화본(1920×960)에서 잘라 프레임 위쪽에 두고, 아래 띠에 한계 문장을 둔다. 기본은 `out/demo-raw.webm`의 검증 승인 직후이고, `--clip <파일> --clip-start <초>`로 바꾼다. 녹화본이 없으면 시험 렌더는 마지막 구간을 빼고 만든다.
- 내레이션 문장과 같은 자막 파일(SRT)을 영상과 같은 이름으로 낸다. YouTube에 자막으로 올린다.

## 5. 목소리 선택

같은 첫 구간(3문장, 53음절)을 `eleven_v4`로 합성해 비교했다(2026-12-08, `out/voice-samples/metrics.json`).

| 지표 | 후보 A(발표 녹음 기반) | 후보 B |
|---|---|---|
| 길이 | 9.20초 | 9.60초 |
| 쉬는 구간의 잡음(RMS) | −60.4 dB | −70.1 dB |
| 같은 값, 말소리 음량 대비 | −44.9 dB | −50.1 dB |
| 통합 음량 / 음량 범위 | −15.6 LUFS / 1.4 LU | −20.0 LUFS / 2.3 LU |
| 말 속도(전체 / 쉬는 구간 제외) | 5.76 / 6.43 음절/초 | 5.52 / 6.39 음절/초 |
| 쉬는 구간 | 3곳, 0.96초 | 3곳, 1.30초 |

<p>표 2. 목소리 비교. 쉬는 구간은 <code>silencedetect</code>(−40 dB, 0.12초 이상)로 찾고 그 구간의 RMS를 <code>astats</code>로 쟀다</p>

후보 B를 골랐다. 목소리 ID는 저장소에 두지 않고 환경 변수로 넘긴다. 쉬는 구간의 잡음이 말소리 대비 5 dB가량 낮고, 문장 사이를 더 쉬어 전체 말 속도가 조금 느리다. 발음하는 속도(쉬는 구간 제외)는 두 목소리가 같다. 소리는 스피커로 재생하지 않고 지표만 봤다. 최종본을 올리기 전에 사람이 한 번 들어 본다.

## 6. 검수

- `node frames.mjs <영상>`은 5초 간격 프레임을 4장씩 묶어 `out/frames/<이름>/sheet-NN.png`로 낸다. 자막 잘림과 겹침, 글꼴 깨짐, 너무 빨리 넘어가는 장면, 빈 화면, 로딩 상태로 멈춘 화면을 본다.
- `ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,r_frame_rate,sample_rate out/demo-final.mp4`로 규격을 본다.
- 음량: `ffmpeg -i <영상> -af ebur128 -f null -`의 `I:` 값. 데모의 음악은 약 −20 LUFS, 피칭의 내레이션은 약 −16 LUFS다.
- 무음: `ffmpeg -i out/pitch-final.mp4 -af silencedetect=noise=-45dB:d=1 -f null -`. 구간 사이 0.5초보다 긴 무음이 있으면 합성이 빠진 구간이 있는 것이다.
- `out/demo-timeline.json`의 `transactions`에서 서명과 확정·거절 건수를 확인한다(최신 기록 25건, 확정 20건, 거절 5건).

## 7. 도구와 AI 활용 내역

| 쓰임 | 도구 | 비고 |
|---|---|---|
| 화면 녹화와 조작 | Playwright 1.63.0, Chromium | 프로젝트 로컬 의존성 |
| 자막 띠, 카드, 피칭 장면 | HTML과 SVG를 Chromium으로 PNG 렌더 | IBM Carbon 토큰(Gray 100, Gray 10, Blue 60), IBM Plex Sans KR, IBM Plex Mono |
| 편집과 인코딩 | ffmpeg(libx264, aac) | |
| 내레이션 | ElevenLabs 음성 합성, 모델 `eleven_v4` | AI 활용. 참가자 본인 목소리의 복제 음성이다. 대본은 `docs/scripts/pitch.md` |
| 배경 음악 | 생성형 음악 도구로 만든 곡을 `--music`으로 넣는다 | AI 활용. 곡을 만든 도구, 프롬프트, 날짜를 이 표에 적는다. 시험 렌더에는 음악이 없다 |

<p>표 3. 도구와 AI 활용</p>

영상에 스톡 영상과 스톡 이미지는 쓰지 않았다. 화면은 제품 녹화본과 직접 그린 장면뿐이다.

## 8. 알려진 제약

- 탐색기 화면은 explorer.solana.com의 지금 화면 구성(상태 글자 "Success"/"Error", 제목 "Logs", 로그가 페이지 끝)에 기대고 있다. 구성이 바뀌면 `lib/driver.mjs`의 `holdOrExplorer`를 고친다.
- 녹화는 Playwright의 VP8 녹화(25fps)다. 정지 화면은 또렷하고 스크롤 중에는 압축 흔적이 조금 보인다.
- 세션 풀은 접속한 IP마다 하루 20개, 서버 전체로 시간당 30개까지다(`SESSION_DAILY_LIMIT`, `SESSION_HOURLY_GLOBAL_LIMIT`). 녹화 한 번에 하나를 쓴다.
