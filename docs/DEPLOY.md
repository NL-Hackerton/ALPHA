# 배포: Vercel

이 문서는 `web/`을 Vercel에 올릴 때의 프로젝트 설정, 환경 변수, 방화벽 규칙을 적는다. 환경 변수의 값은 이 문서에 적지 않는다.

## 1. 프로젝트 설정

| 항목 | 값 |
|---|---|
| Root Directory | `web` |
| Framework Preset | Next.js |
| Install Command | `pnpm install --frozen-lockfile` |
| Build Command | `pnpm build` |
| 런타임 | Node.js(모든 API 경로가 `runtime = "nodejs"`를 선언한다. Edge 런타임에서는 동작하지 않는다) |
| Node 버전 | Vercel 프로젝트 설정의 Node.js Version에서 고른다. 저장소는 버전을 고정하지 않으며 로컬 점검은 v26.14.0에서 했다 |

<p>표 1. 프로젝트 설정</p>

함수 실행 시간 상한은 경로가 선언한다. 요금제의 상한이 이보다 낮으면 세션 생성이 중간에 끊긴다.

| 경로 | `maxDuration`(초) |
|---|---|
| `POST /api/session` | 120 |
| `POST /api/pools/[poolId]/actions/[action]`, `POST /api/send` | 60 |
| `GET /api/pools/[poolId]/transactions` | 30 |

<p>표 2. 함수 실행 시간</p>

## 2. 환경 변수

값의 출처는 저장소 밖 파일 `.private/env.devnet`이다. 이 파일의 각 줄을 Vercel 프로젝트의 Environment Variables(Production)에 같은 이름으로 넣는다. 비밀키와 세션 비밀값은 Sensitive로 표시한다. 필수 변수가 하나라도 빠지거나 형식이 틀리면 서버가 시작할 때 실패하고, 시작 로그에는 변수 이름만 남는다(`web/src/instrumentation.ts`).

| 이름 | 필수 | 내용 |
|---|---|---|
| `ALPHA_CLUSTER` | 예 | `devnet` 또는 `localnet` |
| `ALPHA_RPC_URL` | 예 | Solana RPC 주소 |
| `ALPHA_RPC_FALLBACK_URL` | 아니오 | 주 RPC가 응답하지 않을 때 쓰는 RPC 주소 |
| `ALPHA_SETTLEMENT_MINT` | 예 | 시험용 tKRW 민트 주소 |
| `ALPHA_REFERENCE_POOL_ID` | 아니오 | 기준 풀 id. 없으면 세션 없는 방문자에게 보일 풀이 없다 |
| `ALPHA_SESSION_MIN_LAMPORTS` | 아니오 | 릴레이어 잔액이 이 값 아래면 새 세션을 받지 않는다 |
| `ALPHA_SESSION_SECRET` | 예 | 세션 토큰 서명 키. 32자 이상 |
| `ALPHA_KEY_ADMIN` | 예 | 운영자 비밀키(64바이트의 base64) |
| `ALPHA_KEY_ACCOUNT_MANAGER` | 예 | 계좌관리기관 비밀키 |
| `ALPHA_KEY_DATA_PROVIDER` | 예 | 데이터 제공자 비밀키 |
| `ALPHA_KEY_VERIFIER` | 예 | 검증기관 비밀키 |
| `ALPHA_KEY_CHARTERER` | 예 | 용선자 비밀키 |
| `ALPHA_KEY_OWNER` | 예 | 선주 비밀키 |
| `ALPHA_KEY_RELAYER` | 예 | 수수료를 내는 릴레이어 비밀키 |
| `ALPHA_KEY_COUNTERPARTY` | 예 | 세션의 일반투자자 B 비밀키 |
| `ALPHA_KEY_INSTITUTION` | 예 | 세션의 전문투자자 비밀키 |
| `SESSION_DAILY_LIMIT` | 아니오 | IP당 하루 새 세션 수. 기본 20 |
| `SESSION_HOURLY_GLOBAL_LIMIT` | 아니오 | 인스턴스당 시간당 새 세션 수. 기본 30 |
| `SESSION_CALLS_PER_MINUTE` | 아니오 | 세션당 분당 변경 호출 수. 기본 30 |
| `SESSION_CALLS_TOTAL` | 아니오 | 세션당 변경 호출 총수. 기본 300 |

<p>표 3. 환경 변수. 값은 `.private/env.devnet`에 있다</p>

비밀키 변수는 Production 환경에만 넣는다. Preview 배포에는 넣지 않거나 별도의 devnet 키를 쓴다.

## 3. 방화벽 규칙

Vercel Firewall의 Rate Limiting 규칙으로 IP당 호출을 제한한다. 앱 안의 한도는 인스턴스 메모리에서 세므로 인스턴스가 여러 개 뜨면 한도가 그만큼 늘어난다. 아래 규칙이 그 한계를 막는다.

| 대상 | 조건 | 한도 | 초과 시 |
|---|---|---|---|
| 새 세션 | 메서드 `POST`, 경로 `/api/session` | IP당 분당 5회 | 429 |
| 역할 행동 | 메서드 `POST`, 경로가 `/api/pools/`로 시작하고 `/actions/`를 포함 | IP당 분당 60회 | 429 |
| 서명 전송 | 메서드 `POST`, 경로 `/api/send` | IP당 분당 60회 | 429 |

<p>표 4. 호출 제한 규칙</p>

## 4. 응답 머리줄

`web/next.config.ts`가 모든 경로에 아래 머리줄을 붙인다. Vercel 쪽에서 따로 설정하지 않는다.

- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Content-Security-Policy`: 자기 출처만 허용한다. 글꼴은 자체 호스팅이고 외부 스크립트·스타일·연결이 없다. Next.js의 시작 스크립트와 Carbon의 위치 지정 스타일 때문에 `script-src`와 `style-src`에 `'unsafe-inline'`이 들어간다.

## 5. 배포 뒤 확인

1. `GET /api/status`가 200이고 `cluster`가 `devnet`, `rpcHealthy`가 `true`인지 본다.
2. 첫 화면에 기준 풀이 보이고 `새 데모 시작`이 눌리는지 본다. 풀 표시줄에 `릴레이어 잔액 부족`이나 `RPC 응답 없음` 태그가 있으면 릴레이어 잔액과 RPC 주소를 확인한다.
3. 브라우저 콘솔에 Content-Security-Policy 위반이 없는지 본다.
4. 다른 출처에서 보낸 `POST /api/session`이 403으로 거절되는지 본다.
