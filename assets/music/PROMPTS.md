# ALPHA 데모 영상 배경 음악 기록

상태: **사용 중**. 클립 `0fdf11b5`를 `bgm.mp3`로 데모 영상(`video/out/demo-final.mp4`)에 썼다.

## 생성

| 항목 | 값 |
|---|---|
| 도구 | Suno (suno.com 만들기 화면, 고급 모드, 가사 비움 = 연주곡) |
| 모델 | v6 (`chirp-hawk`). 화면에서 고를 수 있는 모델 v6, v6-wild, v6-mini 중 기본 최신 |
| 제목 | ALPHA Showcase |
| 생성 시각 | 2026-12-07T17:58:41.659Z (2026-12-08 02:58:41 KST) |
| 계정·요금제 | 참가자 본인 계정, Pro 플랜(상업적 이용 권리 포함). 계정 화면에서 확인 |
| 설정 | 길이 Auto, Max 모드 끔, 기이함 50%, 스타일 영향 50%, 다양성 보통, 개인화 끔, 스타일 제외 없음 |
| 생성 횟수 | 1회(클립 2개). 한도 2회 중 1회 남음 |
| 곡 크레딧 | 생성 후 1,670 |

스타일 프롬프트:

```
calm confident instrumental for a fintech product showcase, minimal electronic with warm analog pads and soft marimba pulses, steady mid-tempo around 96 bpm, subtle deep sub bass like a ship engine hum, spacious and clean, no vocals, no drums fill-ins, gentle build without a drop, consistent energy suitable as background under on-screen captions, 3 minutes
```

## 클립

| 클립 ID | 길이(Suno 곡 정보) | 곡 정보 파일 | 곡 정보 SHA-256 | MP3 |
|---|---|---|---|---|
| `0fdf11b5-2ab8-475f-9b40-3c59d562c3b8` | 127.96초 | `suno/ALPHA Showcase [0fdf11b5].txt` | `48875db003e203e0b1fbf6666d839174d17187b368f9c49a323e28c152158995` | 받음(M4A, Opus 48 kHz) |
| `6d7f90de-9189-4148-9f14-9c853510c4a7` | 88.8초 | `suno/ALPHA Showcase [6d7f90de].txt` | `b2b059cee6de678b36687eb92ef47d52d26c9d044a0d0cc70d8064f067331cfc` | 받지 않음 |

두 클립 모두 Suno 곡 정보에 `Instrumental: yes`로 기록돼 있다. 길이는 둘 다 기준(170초)에 못 미친다.

## 받기와 선택

- 2026-12-08 17:00 KST에 계정의 월간 다운로드 횟수가 20으로 갱신됐다. 피드 주소로 받는 실행기는 여전히 HTTP 403이라, 곡 화면의 다운로드 메뉴에서 월간 횟수 1회를 써서 받았다(추가 구매 없음).
- 받은 파일: `suno/ALPHA Showcase [0fdf11b5].m4a`, SHA-256 `cb91d1eed04e0a62424faf94cd18f020353b397450dffbddc50e894f9ae0e91d`, 127.96초.
- `bgm.mp3`: 위 파일을 256 kbps MP3로 바꾼 것, SHA-256 `c81910ab179c549ae9470a6f30b9c4a9b02d3e11df18c927ad5c985bbd97ea63`.
- 지표: 통합 음량 −14.7 LUFS, 음량 범위 4.8 LU, 피크 −4.2 dBFS, −45 dB 기준 1초 이상 무음 없음.
- 고른 이유: 둘 가운데 길고(127.96초) 음량 범위가 작아 자막을 가리지 않는다. 영상(177.1초)보다 짧아 합성 스크립트가 끝 4초와 처음 4초를 교차 페이드로 이어 붙이고 −20 LUFS로 맞췄다. 합성본에서 −50 dB 기준 2초 이상 무음은 없다.
