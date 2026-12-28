# 운영 대응

[← 위키 홈](README.md)

운영·개발 서버나 로컬에서 문제가 났을 때 증상에서 원인과 확인할 곳을 찾는 표다. 코드와 설정 파일에서 확인되는 동작만 적었다. 실제 장애 기록이 아니다.

## 증상으로 찾기

```mermaid
flowchart LR
  A["무슨 일이 생겼나?"]
  A --> B["로그인이 안 되거나 튕긴다"] --> B1["로그인·인증"]
  A --> C["데이터를 못 불러온다"] --> C1["화면·데이터"]
  A --> D["결제했는데 Pro 가 아니다"] --> D1["결제·플랜"]
  A --> E["탈퇴가 안 된다"] --> E1["계정 삭제"]
  A --> F["배포 뒤 문제가 생겼다"] --> F1["배포와 롤백"]
```

## 먼저 볼 곳

| 무엇 | 어디 | 비고 |
| --- | --- | --- |
| 서버 로그 | Vercel 프로젝트의 함수 로그 | 결제 webhook 은 `[webhook:lemonsqueezy]`, `[webhook:toss]` 접두사로 남긴다(`src/lib/webhooks/apply-plan.ts`, `src/lib/webhooks/dedup.ts`) |
| 에러 이벤트 | Sentry (DSN 을 설정한 환경만) | 아래 [Sentry](#sentry-에-이벤트가-없거나-섞인다) |
| 브라우저 | 개발자 도구 Network·Console | 대시보드 재시도 화면은 원인을 화면에 보여 주지 않는다 |
| Supabase | 대시보드의 Auth URL 설정, Edge Functions, SQL Editor | 운영·개발 프로젝트가 따로다. 어느 프로젝트인지 먼저 확인한다 |
| 배포 설정 | Vercel 프로젝트의 Environment Variables | `NEXT_PUBLIC_*` 는 빌드 때 고정된다. 값을 바꾸면 다시 배포해야 반영된다 |

운영·개발 환경의 구성과 변수별 값은 [환경과 배포](environments.md)에 있다.

## 로그인·인증

### 로그인 뒤 다른 사이트(개발 서버·운영)나 랜딩으로 돌아간다

```mermaid
flowchart TD
  A["로그인 뒤 엉뚱한 곳으로 감"] --> B{"로컬인가?"}
  B -- "예" --> C{"3000 포트인가?"}
  C -- "아니오" --> C1["3000 포트로 다시 띄운다"]
  C -- "예" --> D
  B -- "아니오" --> D{"Supabase 주소가<br/>이 환경의 것인가?"}
  D -- "아니오" --> D1["환경 변수를 고친다<br/>(배포 환경은 재배포)"]
  D -- "예" --> E{"Redirect URLs 에<br/>이 도메인이 있나?"}
  E -- "아니오" --> E1["Supabase 대시보드에 추가"]
  E -- "예" --> F["서버·Supabase Auth 로그 확인"]
```

- **원인**: Google 로그인·가입 확인·재설정 메일은 요청한 화면의 origin + `/auth/callback` 으로 돌아오려 한다(`src/lib/auth/flow.ts` 의 `authCallbackUrl`, `src/data/auth.ts` 의 `callbackUrl`). 이 주소가 Supabase Auth 의 Redirect URLs 에 없으면 Supabase 가 Site URL 로 보낸다.
- **확인·조치**
  - 로컬이면 3000 포트로 띄웠는지 본다. 로컬 주소는 `http://localhost:3000/**` 만 등록돼 있다([docs/dev-environment.md](../dev-environment.md) 2.2절).
  - 배포 환경이면 해당 Supabase 프로젝트의 Site URL·Redirect URLs 에 그 도메인이 있는지 본다.
  - 그 Vercel 프로젝트의 `NEXT_PUBLIC_SUPABASE_URL` 이 맞는 Supabase 프로젝트를 가리키는지 본다. 개발 서버가 운영 Supabase 를 보면 운영 Site URL 로 간다.
  - 복귀 주소는 브라우저의 현재 주소로 정해지므로 `NEXT_PUBLIC_SITE_URL` 과는 상관없다. 예외로 서버 액션(`app/(auth)/_actions.ts`, `src/lib/auth/recovery-actions.ts`)은 요청에 `origin` 헤더가 없을 때만 `getSiteUrl()` 을 쓴다.
- 같은 사이트의 루트(`/?code=…`)로 떨어진 경우는 `proxy.ts` 가 랜딩을 그리기 전에 `/auth/callback` 으로 넘겨 처리한다. 단 Supabase 값이 설정된 환경에서만 그렇다. 주소에 `next` 가 빠져 있으면 `/dashboard` 로 간다.

### `/login?error=…` 또는 `/forgot?error=…` 로 돌아온다

`app/auth/callback/route.ts` 가 실패 사유를 붙여 보낸다. 사유 매핑은 `src/lib/auth/flow.ts` 의 `toAuthCallbackError`, 화면 문구는 `src/screens/auth/authText.ts`.

| `error` | 원인 | 조치 |
| --- | --- | --- |
| `link_expired` | 링크 만료·이미 사용(`otp_expired`, `flow_state_*`, `bad_code_verifier`). PKCE 재설정 링크인데 요청 쿠키가 없을 때도 | 새 링크를 받는다 |
| `other_browser` | PKCE 검증값(code verifier 쿠키)이 없다. 요청한 브라우저가 아닌 곳에서 메일 링크를 열었다 | 같은 브라우저에서 연다. 메일 템플릿을 `token_hash` 형식으로 바꾸면 브라우저와 무관하게 동작한다([README 운영 전 Supabase 설정](../../README.md#운영-전-supabase-설정)) |
| `auth_failed` | 그 밖의 실패 | 서버 로그와 Supabase Auth 로그를 본다 |
| `recovery_unavailable` | 재설정 서명 키가 없다 | 아래 항목 |

### "지금은 비밀번호 재설정을 사용할 수 없어요"

- **원인**: `recoverySecret()`(`src/lib/auth/recovery.ts`)이 `DAYFLOW_PASSWORD_RECOVERY_SECRET`, 없으면 `SUPABASE_SERVICE_ROLE_KEY` 를 쓴다. 둘 다 없으면 메일 발송(`src/lib/auth/recovery-actions.ts`)과 콜백 모두 막힌다. Supabase 값이 없는 환경(모의 로그인)에서도 같은 문구가 나온다(`src/data/auth.ts`).
- **조치**: 해당 Vercel 프로젝트에 `DAYFLOW_PASSWORD_RECOVERY_SECRET` 을 넣고 다시 배포한다. `.env.example` 주석대로 같은 환경의 모든 인스턴스에 같은 값을 쓴다. 환경끼리는 공유하지 않는다.

### 로컬에서 요청 헤더가 너무 크다는 오류가 난다

- **원인**: Supabase 세션 쿠키 `sb-<project-ref>-auth-token` 은 커지면 `.0`, `.1` … 로 쪼개진다(`proxy.ts` 주석). 헤더 한도를 넘으면 Node 가 요청을 거절한다.
- **조치**
  - `pnpm dev`·`pnpm start` 로 띄운다. 두 스크립트만 `NODE_OPTIONS=--max-http-header-size=32768` 을 붙인다(`package.json`). `next dev` 를 직접 부를 때는 같은 값을 붙인다.
  - `.env` 의 Supabase 프로젝트를 바꿨다면 이전 ref 이름의 쿠키가 localhost 에 남아 헤더를 키울 수 있다. 브라우저에서 localhost 쿠키를 지운다.
- 이 한도 설정은 저장소의 다른 곳(`vercel.json` 등)에는 없다.

## 화면·데이터

### 대시보드에 "데이터를 불러오지 못했어요" 재시도 화면이 뜬다

`app/dashboard/layout.tsx` 는 로그인 확인 뒤 저장소를 초기화하고, 실패하면 이 화면을 띄운다. 원인은 화면에 없다.

| 원인 | 근거 | 확인 |
| --- | --- | --- |
| 저장소 하나라도 조회 실패(네트워크, Supabase 중단·일시정지, 테이블 없음, 권한 오류) | `src/data/source/supabase.ts` 의 `init` 이 오류를 그대로 던진다 | Network 탭에서 실패한 `/rest/v1/…` 요청과 응답 본문 |
| 초기화가 30초를 넘김 | `createDataSourceController` 의 `startupTimeoutMs = 30_000` (`src/data/source/index.ts`) | 느린 요청, Supabase 상태 |
| 운영 빌드에 Supabase 값이 없음 | 운영 빌드는 live 소스를 쓰는데 브라우저 클라이언트가 `null` → `Supabase client is unavailable` | 그 배포의 `NEXT_PUBLIC_SUPABASE_URL`·`NEXT_PUBLIC_SUPABASE_ANON_KEY` |

- 저장소가 읽는 테이블(`src/data/source/supabase.ts`)이 그 환경에 없으면(마이그레이션 미적용) 이렇게 보인다. `supabase/checks/release.sql` 로 구조를 확인한다([supabase/checks/README.md](../../supabase/checks/README.md)).
- 이 실패는 Sentry 로 보내지 않는다. 화면 렌더 중 예외만 `app/dashboard/error.tsx` 가 보낸다.

### 키를 안 넣었는데 로그인된다 / 새로고침하면 데이터가 사라진다

정상 동작이다. Supabase 값이 없으면 모의 로그인(localStorage `dayflow.auth.mock`)과 메모리 저장소를 쓴다. 표는 [시작하기 4절](getting-started.md#4-supabase-키가-비어-있으면). `pnpm dev:demo` 와 e2e 도 같은 메모리 저장소를 쓴다.

### 운영에 `[개발]` 이 붙거나, 개발 서버가 운영처럼 보인다

- **원인**: 앱 환경은 `src/lib/app-env.ts` 가 `NEXT_PUBLIC_APP_ENV` 로 정한다. 값이 비면 배포 빌드는 `production`, 값이 `production`(대소문자·공백 무시)이면 `production`, **그 밖의 값은 오타라도 `development`** 다. `VERCEL_ENV` 는 두 프로젝트 모두 `production` 이라 구분에 쓰지 않는다.
- **증상별 조치**

| 증상 | 확인 | 조치 |
| --- | --- | --- |
| 운영 탭 제목에 `[개발] `, `robots.txt` 가 전부 막힘, Sentry environment 가 `development` | 운영 Vercel 프로젝트에 `NEXT_PUBLIC_APP_ENV` 가 `production` 이 아닌 값으로 들어 있다 | 값을 지우고 다시 배포 |
| 개발 서버에 `[개발]` 이 없고 검색엔진이 열려 있다 | 개발 Vercel 프로젝트의 Production·Preview 범위에 `development` 가 없다 | `development` 를 넣고 다시 배포 |

- 바뀌는 곳: `app/robots.ts`, `app/sitemap.ts`, `app/layout.tsx`(noindex 메타, 제목 접두사), Sentry 세 설정 파일.

### Sentry 에 이벤트가 없거나 섞인다

| 증상 | 원인 | 확인할 곳 |
| --- | --- | --- |
| 이벤트가 전혀 없다 | `NEXT_PUBLIC_SENTRY_DSN` 이 비면 `enabled: false` 로 아무것도 보내지 않는다 | `sentry.server.config.ts`, `sentry.edge.config.ts`, `instrumentation-client.ts`. 값은 빌드 때 고정되므로 넣은 뒤 다시 배포 |
| 스택이 압축된 코드로 보인다 | 소스맵 업로드는 빌드 때 `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` 이 있어야 한다. 토큰이 없으면 업로드만 건너뛴다 | `next.config.ts` 의 `withSentryConfig`. DSN 이 없으면 래핑 자체를 건너뛴다 |
| 개발 오류가 운영 이슈로 보인다 | environment 는 `NEXT_PUBLIC_APP_ENV` → `VERCEL_ENV`(클라이언트는 `NEXT_PUBLIC_VERCEL_ENV`) → `NODE_ENV` 순서다 | 위 `[개발]` 항목 |

- 수집 경로: 서버·RSC·proxy 오류는 `instrumentation.ts` 의 `onRequestError`, 화면 오류는 `app/dashboard/error.tsx`·`app/global-error.tsx` 의 `captureException`.
- 성능 추적 표본은 로컬 `next dev`(`NODE_ENV=development`) 100%, 개발 서버를 포함한 그 밖 10%(`tracesSampleRate`).
- `sendDefaultPii: false` 지만 로그인 사용자의 id·email 은 `src/lib/sentry-user.tsx` 가 `Sentry.setUser` 로 붙인다.

## 결제·플랜

결제는 Toss 자동결제로 옮기는 중이고, 결제 페이지 문서는 그 브랜치와 함께 추가된다. 아래는 이 트리의 LemonSqueezy 체크아웃·webhook 과 Toss webhook stub 기준이다.

### webhook 이 실패 응답을 낸다

라우트: `app/api/webhooks/lemonsqueezy/route.ts`(헤더 `x-signature`), `app/api/webhooks/toss/route.ts`(헤더 `toss-signature`). 둘 다 `runtime = "nodejs"` 이고 `proxy.ts` 대상이 아니다.

| 응답 | 원인 | 조치 |
| --- | --- | --- |
| 503 `webhook not configured` | `LEMONSQUEEZY_WEBHOOK_SECRET` / `TOSS_WEBHOOK_SECRET` 없음 | 그 Vercel 프로젝트에 넣고 재배포 |
| 401 `invalid signature` | raw body 의 HMAC-SHA256(hex 64자)이 헤더와 다르다(`src/lib/webhooks/verify.ts`) | 결제사 대시보드의 signing secret 과 env 값이 같은지, 테스트·운영 상점을 섞지 않았는지 |
| 400 `invalid json` / `invalid event` / `missing_mode` / `invalid_event_time` | 본문 형식, `test_mode` 누락, 시각이 오프셋 있는 ISO 8601 이 아님(`src/lib/webhooks/event-time.ts`) | 결제사가 보낸 payload |
| 503 `not_configured` | 상점·variant ID 없음, `LEMONSQUEEZY_TEST_MODE` 가 `0`·`1`·빈 값이 아님, `SUPABASE_SERVICE_ROLE_KEY`·`NEXT_PUBLIC_SUPABASE_URL` 없음 | env |
| 503 `dedup_unavailable` | `webhook_events` 에 쓰지 못했다. 테이블이 없으면 로그에 `migration 0012` 를 남긴다 | 0012 적용 여부, service role 키 |
| 500 `db_error` | `profiles` 갱신 실패. 선점을 풀어 재전송을 받을 수 있게 한다 | 예외로 실패했으면 로그 `plan update failed` 가 남는다(PostgREST 오류 응답이면 로그 없이 500 만 돌려준다). 해제까지 실패하면 `dedup 선점 해제 실패` 로그가 남는다. 이때는 재전송이 계속 건너뛰어지므로 수동 개입이 필요할 수 있다 |

### 결제했는데 Pro 로 안 바뀐다

```mermaid
flowchart LR
  A{"결제사 화면에서<br/>webhook 응답은?"}
  A -- "기록 없음" --> A1["결제사의 webhook 주소 설정 확인"]
  A -- "401" --> B1["서명 시크릿 불일치"]
  A -- "400" --> B2["본문 형식·이벤트 시각 확인"]
  A -- "503" --> B3["환경 변수 또는 0012 적용 확인"]
  A -- "500" --> B4["profiles 갱신 실패: 서버 로그 확인"]
  A -- "200" --> C{"응답 본문은?"}
  C -- "duplicate" --> C1["이미 처리한 이벤트"]
  C -- "ignored" --> C2["test_mode 설정 불일치"]
  C -- "received 만" --> C3["정상 반영, 또는 로그에<br/>no_user · stale · 상품 불일치"]
```

200 을 받았어도 플랜을 안 바꾸는 경우가 있다.

| 경우 | 응답·로그 | 근거 |
| --- | --- | --- |
| 상점·variant 가 env 와 다르거나 플랜과 무관한 이벤트 | `{"received":true}` | `planForEvent` (LemonSqueezy 라우트) |
| 이벤트 `test_mode` 와 `LEMONSQUEEZY_TEST_MODE` 가 다름 | `{"received":true,"ignored":true}` | 같은 파일 |
| `custom_data.user_id` 없음, 또는 그 id 의 `profiles` 행이 없음 | `skipped: no_user` | `src/lib/webhooks/apply-plan.ts`, `src/lib/payments/plan-sync.ts` |
| 더 최근 이벤트가 이미 반영됨 | `skipped: stale` | `src/lib/payments/plan-sync.ts` 의 `plan_updated_at` 조건 |
| 이미 처리한 이벤트 | `{"received":true,"duplicate":true}` | `src/lib/webhooks/dedup.ts` |

- 클라이언트 쪽: 결제 후 `/dashboard?upgraded=1` 로 돌아오면 `UpgradeReturnWatcher` 가 0·2·5·10·20·30초에 플랜을 다시 읽는다(`src/lib/payments/checkout-return.ts`). 그 밖에는 플랜 조회를 5분 동안 캐시한다(`src/data/plan/useUserPlan.ts`). 새로고침하면 다시 읽는다.
- `profiles.plan`·`plan_updated_at` 은 `supabase/migrations/0013_protect_profile_plan.sql` 트리거가 지킨다. `authenticated`·`anon` 요청이 바꾸면 오류 없이 이전 값으로 되돌린다. service_role(webhook)과 DB 소유자(대시보드 SQL Editor)만 바꿀 수 있다.
- SQL Editor 로 직접 고칠 때 `plan_updated_at` 을 현재 시각 이후로 올리면 그보다 이른 시각의 webhook 은 `stale` 로 무시된다.

### 업그레이드 버튼이 실패한다 (`/api/checkout`)

`app/api/checkout/route.ts`, `src/lib/payments/checkout-handler.ts`, `src/lib/payments/lemonsqueezy.ts`.

| 응답 | 원인 |
| --- | --- |
| 501 `not_configured` | Supabase 값, `LEMONSQUEEZY_API_KEY`·`LEMONSQUEEZY_STORE_ID`·선택한 주기의 variant ID, `LEMONSQUEEZY_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` 중 하나가 없다. 월간·연간 variant ID 가 같거나 `LEMONSQUEEZY_TEST_MODE` 가 잘못돼도 같다 |
| 502 `api_error` | LemonSqueezy API 호출 실패 |
| 503 `plan_unavailable` | 현재 플랜 조회 실패 |
| 401 / 409 | 비로그인 / 이미 Pro(`already_pro`)·진행 중인 다른 체크아웃(`checkout_in_progress`) |
| 403 / 415 / 400 | 다른 origin / JSON 이 아님 / `billing` 이 `month`·`year` 가 아님 |

결제 후 돌아오는 주소는 `getSiteUrl()`(`src/lib/site-url.ts`)이 정한다. 엉뚱한 도메인으로 돌아오면 그 프로젝트의 `NEXT_PUBLIC_SITE_URL` 을 본다. 가격 표시와 실제 청구 금액 대조는 `pnpm verify:pricing` 으로 한다.

## 계정 삭제가 실패한다

```mermaid
sequenceDiagram
  actor U as 사용자
  participant M as 탈퇴 창
  participant F as delete-account 함수
  participant A as Supabase Auth
  U->>M: 탈퇴 확인
  M->>F: 로그인 토큰과 함께 호출
  alt 토큰이 없거나 잘못됨
    F-->>M: 401
  else 서버 키 누락 또는 삭제 실패
    F-->>M: 500
  else 정상
    F->>A: deleteUser (기록도 함께 삭제)
    F-->>M: 성공
  end
  Note over M: 실패하면 원인 없이 같은 문구만 보인다
```

- **흐름**: 설정 › 데이터 › 위험 구역(`src/screens/settings/sections/Data.tsx`)과 모바일 프로필(`src/screens/mobile/screens/Profile.tsx`)이 `DeleteAccountModal` 을 연다. 모달이 `useAuth().deleteAccount()`(`src/data/auth.ts`)를 부르고, 이것이 `supabase.functions.invoke("delete-account")` 로 Edge Function `supabase/functions/delete-account/index.ts` 를 호출한다.
- **증상**: 함수가 2xx 가 아니면 화면은 "탈퇴 처리에 실패했어요. 잠시 후 다시 시도해주세요." 만 보여 준다.
- **확인**
  - 그 Supabase 프로젝트에 함수가 배포됐는지. 배포는 CLI 로 사람이 한다. 저장소에 배포 스크립트·CI 가 없다.
  - 함수 응답 코드: 401 `missing authorization`/`invalid token`, 500 `server not configured`(`SUPABASE_URL`·`SUPABASE_ANON_KEY`·`SUPABASE_SERVICE_ROLE_KEY` 중 누락), 500 + Auth 오류 메시지(`deleteUser` 실패).
  - 함수는 로그를 남기지 않는다. 원인은 응답 본문에만 있다.
- 탈퇴는 결제사 구독을 해지하지 않는다. 함수는 `auth.admin.deleteUser` 만 부른다.
- 자세한 응답 표와 삭제 범위는 [supabase/functions/delete-account/README.md](../../supabase/functions/delete-account/README.md).

## Supabase health 워크플로가 실패한다

`.github/workflows/supabase-health.yml` 은 매주 월·목 02:17 UTC(한국 시간 11:17)에 Actions secrets 의 공개 키로 `categories` 에 HEAD 요청을 보낸다. README 가 밝힌 목적은 무료 플랜 프로젝트의 일시정지 위험을 줄이는 것이다.

| 메시지 | 조치 |
| --- | --- |
| `Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Actions secrets.` | 저장소 Actions secrets 를 등록한다. Vercel 변수와 공유되지 않는다 |
| `Use the hosted Supabase project URL and an anon or publishable key.` | `https://<ref>.supabase.co` 형식 주소와 공개 키인지. `sb_secret_` 키는 거절한다 |
| `Supabase read check failed (HTTP …)` | 프로젝트가 일시정지됐는지 대시보드에서 확인하고 복구한다. 점검을 통과시키려고 RLS 나 권한을 풀지 않는다 |

secrets 에 등록한 프로젝트 하나만 본다. 다른 프로젝트(예: 개발)는 점검하지 않는다.

## 배포와 롤백

```mermaid
flowchart LR
  A["운영에 문제"] --> B["Vercel 에서<br/>이전 배포로 되돌리기"] --> C["main 에서<br/>문제 커밋 되돌리기"] --> D["hotfix 로 수정"] --> E["main 을 develop 에 병합"]
  B -.-> X["DB 는 되돌아가지 않는다"]
```

- `vercel.json` 은 `$schema` 를 빼면 `framework: nextjs`, `regions: ["icn1"]` 뿐이다. `crons` 는 없다. 브랜치별 배포 대상은 Vercel 프로젝트 설정에 있다([환경과 배포](environments.md)).
- **롤백**: Vercel 대시보드의 Deployments 에서 문제 이전의 Production 배포로 되돌린다. 그 뒤 `main` 에서 문제 커밋을 되돌려야 다음 푸시가 같은 코드를 다시 배포하지 않는다.
- 이전 배포로 되돌리면 그 빌드에 고정된 `NEXT_PUBLIC_*` 값도 함께 돌아간다.
- DB 는 되돌아가지 않는다. 마이그레이션에는 되돌리는 파일이 없다. 스키마를 되돌려야 하면 새 번호의 마이그레이션을 만든다.
- 코드를 고쳐 바로 내보내야 하면 `main` 에서 `hotfix/<이름>/<기능>` 을 딴다. 반영 후 `main` 을 `develop` 에 병합한다([docs/dev-environment.md](../dev-environment.md) 4절).

## 마이그레이션 적용

- 원격 적용은 수동이다. 개발 프로젝트에 먼저, 운영은 `main` 병합 **전에** 적용하고 `supabase/checks/release.sql` 로 확인한다. 순서와 명령은 [DB](database.md), [환경과 배포](environments.md)에 있다.
- 결제와 직결되는 것: `supabase/migrations/0012_webhook_events.sql` 이 없으면 webhook 이 503 `dedup_unavailable`, `0013_protect_profile_plan.sql` 이 없으면 사용자가 자기 플랜을 직접 바꿀 수 있다.

## 관련 문서

- [환경과 배포](environments.md) — 환경 변수, 운영·개발 구분, 배포 흐름
- [DB](database.md) — 마이그레이션·RLS·트리거
- [시작하기](getting-started.md), [테스트](testing.md), [아키텍처](architecture.md), [기능별 가이드](features.md)
- [docs/dev-environment.md](../dev-environment.md) — Auth URL·Google·Vercel 설정 절차
- [supabase/checks/README.md](../../supabase/checks/README.md) — 배포 전 구조 점검
- [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md) — 실환경 수동 검증
- [supabase/functions/delete-account/README.md](../../supabase/functions/delete-account/README.md) — 탈퇴 함수
