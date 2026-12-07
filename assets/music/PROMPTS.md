# ALPHA 데모 영상 배경 음악 기록

상태: **음원 미수령**. 곡은 만들어졌지만 Suno 계정의 이번 달 다운로드 횟수가 0이라 MP3를 받지 못했다. `bgm.mp3`는 아직 없다.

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
| `0fdf11b5-2ab8-475f-9b40-3c59d562c3b8` | 127.96초 | `suno/ALPHA Showcase [0fdf11b5].txt` | `48875db003e203e0b1fbf6666d839174d17187b368f9c49a323e28c152158995` | 미수령 |
| `6d7f90de-9189-4148-9f14-9c853510c4a7` | 88.8초 | `suno/ALPHA Showcase [6d7f90de].txt` | `b2b059cee6de678b36687eb92ef47d52d26c9d044a0d0cc70d8064f067331cfc` | 미수령 |

두 클립 모두 Suno 곡 정보에 `Instrumental: yes`로 기록돼 있다. 길이는 둘 다 기준(170초)에 못 미친다.

## 막힌 점

- `suno_download.py --limit 2 --format mp3`를 두 번 실행했고 두 번 모두 `Done. 0 downloaded, 0 skipped, 2 failed.`로 끝났다. 음원 주소가 `https://studio-api.prod.suno.com/api/forbidden`(HTTP 403)으로 넘어간다.
- 계정 화면(suno.com/account)의 "남은 다운로드"가 0이다. Pro 플랜은 매월 20곡까지 받을 수 있고, 다운로드 기록에는 2026-12-08에 갱신된다고 적혀 있으나 2026-12-08 03:05 KST 기준 아직 0이다.
- 다운로드 추가 구매와 다른 경로로 받는 우회는 하지 않았다.
- 음원이 없어 `ffprobe`·`ebur128`·`silencedetect`·`astats` 측정과 곡 선택은 하지 못했다.

## 남은 일

1. 다운로드 횟수가 갱신되면 같은 실행기로 받는다(대상 클립 ID는 위 표).
2. 받은 뒤 길이·음량·무음·피크를 재고, 고른 곡을 `assets/music/bgm.mp3`로 복사한 다음 이 문서에 파일별 SHA-256과 지표, 고른 이유를 적는다.
3. 두 클립이 모두 170초에 못 미치므로, 구간 에너지로 보아 자연스럽게 반복하기 어렵다면 길이를 3:00으로 지정해 한 번 더 만든다(남은 생성 1회).
