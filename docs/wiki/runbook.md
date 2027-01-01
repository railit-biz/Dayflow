# 운영 대응

[← 위키 홈](README.md)

운영·개발 서버나 로컬에서 문제가 났을 때 증상에서 원인과 확인할 곳을 찾는 표다. 코드와 설정 파일에서 확인되는 동작만 적었다. 실제 장애 기록이 아니다.

## 증상으로 찾기

```mermaid
flowchart LR
  A["무슨 일이 생겼나?"]
  A --> B["로그인이 안 되거나 튕긴다"] --> B1["로그인·인증"]
  A --> C["데이터를 못 불러온다"] --> C1["화면·데이터"]
  A --> D["결제·환불이 이상하다"] --> D1["결제·플랜"]
  A --> E["탈퇴가 안 된다"] --> E1["계정 삭제"]
  A --> F["배포 뒤 문제가 생겼다"] --> F1["배포와 롤백"]
```

## 먼저 볼 곳

| 무엇 | 어디 | 비고 |
| --- | --- | --- |
| 서버 로그 | Vercel 프로젝트의 함수 로그 | 결제는 `[billing]`, 웹훅은 `[webhook:toss]` 나 `[webhook:portone]` 으로 시작한다. 주문번호(`order=pro_…`)로 찾는다 |
| 에러 이벤트 | Sentry (DSN 을 설정한 환경만) | 아래 [Sentry](#sentry-에-이벤트가-없거나-섞인다) |
| 브라우저 | 개발자 도구 Network·Console | 대시보드 재시도 화면은 원인을 화면에 보여 주지 않는다 |
| Supabase | 대시보드의 Auth URL 설정, Edge Functions, SQL Editor | 운영·개발 프로젝트가 따로다. 어느 프로젝트인지 먼저 확인한다 |
| 배포 설정 | Vercel 프로젝트의 Environment Variables | `NEXT_PUBLIC_*` 는 빌드 때 고정된다. 값을 바꾸면 다시 배포해야 반영된다 |

운영·개발 환경의 구성과 변수별 값은 [환경과 배포](environments.md)에 있다.

## 로그인·인증

### 로그인 뒤 다른 사이트(개발 서버·운영)나 랜딩으로 돌아간다

```mermaid
flowchart TD
  A["로그인 뒤 엉뚱한 곳으로 감"] --> B{{"로컬인가?"}}
  B -- "예" --> C{{"3000 포트인가?"}}
  C -- "아니오" --> C1["3000 포트로 다시 띄운다"]
  C -- "예" --> D
  B -- "아니오" --> D{{"Supabase 주소가<br/>이 환경의 것인가?"}}
  D -- "아니오" --> D1["환경 변수를 고친다<br/>(배포 환경은 재배포)"]
  D -- "예" --> E{{"Redirect URLs 에<br/>이 도메인이 있나?"}}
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
- 이 실패는 Sentry 에 `DashboardLoadError` 로 한 번 보낸다(`src/lib/report-data-load.ts`). 태그 `data_load.stage`(저장소 이름·`connect`·`timeout`)와 `data_load.code` 로 어디서 실패했는지 찾는다. 원문 메시지는 저장한 값이 섞일 수 있어 보내지 않는다. 로그아웃·계정 전환으로 취소된 것은 보내지 않는다.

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

- 수집 경로: 서버·RSC·proxy 오류는 `instrumentation.ts` 의 `onRequestError`, 화면 오류는 `app/dashboard/error.tsx`·`app/global-error.tsx`, 대시보드 데이터 로드 실패는 `src/lib/report-data-load.ts`.
- 성능 추적 표본은 로컬 `next dev`(`NODE_ENV=development`) 100%, 개발 서버를 포함한 그 밖 10%(`tracesSampleRate`).

### Sentry 로 보내는 것

`src/lib/sentry-privacy.ts` 가 브라우저·서버·Edge 의 이벤트를 보내기 직전에 거른다.

```mermaid
flowchart LR
  A["오류 · 성능 기록"] --> B["sentry-privacy.ts"]
  B --> C["보냄<br/>오류 내용과 스택 · 회원 번호<br/>화면 경로 · 브라우저 종류<br/>직전의 이동과 클릭"]
  B -. "뺌" .-> D["이메일 · 요청 본문 · 쿠키<br/>주소의 쿼리 · 토스 키<br/>버튼에 적힌 이용자 글"]
```

보내는 항목을 바꾸면 `app/privacy/page.tsx` 의 오류 수집 항목과 `tests/sentry-privacy.test.ts` 도 고친다. 규칙이 이메일·주소 모양의 글자만 지우므로, 오류 메시지에 사용자가 적은 값을 넣지 않는다.

## 결제·플랜

흐름과 용어는 [결제](billing.md)에 있다. 포트원을 쓰는 환경에서는 아래의 "토스에서 확인"을 포트원 콘솔로 읽는다. 여기는 증상에서 원인을 찾는 표다.

먼저 SQL Editor 에서 그 사용자의 상태를 본다. 빌링키는 조회하지 않는다.

```sql
select s.status, s.current_period_end, s.next_charge_at, s.failed_count,
       s.pending_order_id, s.cancel_requested_at, s.plan_off_at, p.plan, p.plan_updated_at
from public.billing_subscriptions s join public.profiles p on p.id = s.user_id
where s.user_id = '<사용자 id>';

select order_id, amount, status, failure_code, approved_at, refunded_amount, refund_applied_at
from public.billing_payments where user_id = '<사용자 id>' order by created_at desc;
```

### 결제했는데 Pro 가 아니다

```mermaid
flowchart TD
  A{{"구독 행이 있나?"}}
  A -- "없음" --> A1["카드 등록을 시작하지 않음"]
  A -- "있음" --> B{{"pending_order_id 가<br/>있나?"}}
  B -- "있음" --> B1["결과 확인 중<br/>다음 청구 작업이 반영"]
  B -- "없음" --> C{{"status 는?"}}
  C -- "trialing · active<br/>past_due · canceled" --> C1["플랜 반영 누락<br/>설정의 계정·결제를 열면 채워짐"]
  C -- "none · expired" --> C2["결제되지 않음<br/>failure_code 확인"]
```

- `GET /api/billing` 이 Pro 여야 할 계정을 찾으면 `profiles.plan` 을 `pro` 로 채운다. 실패하면 로그에 `플랜 반영 실패` 가 남는다.
- 결제 뒤 `/dashboard?upgraded=1` 로 돌아오면 `UpgradeReturnWatcher` 가 0·2·5·10·20·30초에 플랜을 다시 읽는다(`src/lib/payments/checkout-return.ts`). 그 밖에는 5분 동안 캐시하므로 새로고침한다.
- `pending_order_id` 가 하루 넘게 남아 있으면 청구 작업이 도는지 보고, 토스에서 그 주문번호를 직접 조회한다. **손으로 비우지 않는다.** 비우면 새 주문으로 두 번 청구될 수 있다.

### 결제가 안 되는데 Pro 가 계속 켜져 있다

| 확인 | 원인 | 조치 |
| --- | --- | --- |
| `plan_off_at` 에 값이 있다 | 구독은 끝났는데 플랜을 내리지 못했다 | 다음 청구 작업이 이어서 내린다. 로그 `Pro 종료 반영 실패` |
| `pending_order_id` 가 있고 `current_period_end` 에서 4일이 안 지났다 | 청구 결과를 확인하는 중이다 | 정상. 4일이 지나면 플랜만 내리고 계속 확인한다 |
| `next_charge_at` 이 이틀 넘게 지났다 | 청구 작업이 돌지 않는다. 로그 `이틀 넘게 밀린 청구` | 아래 청구 작업 표 |
| `status` 가 `past_due` 다 | 재시도 중이라 Pro 를 유지한다 | 정상. 3번 연속 실패하거나 결제일 뒤 4일이 지나면 끝난다 |
| 구독 행이 없거나 `none`·`expired` 인데 `plan` 이 `pro` 다 | 운영자가 SQL 로 직접 줬을 수 있다 | 청구 작업은 이런 Pro 를 내리지 않는다 |

- `profiles.plan`·`plan_updated_at` 은 `supabase/migrations/0013_protect_profile_plan.sql` 트리거가 지킨다. 일반 사용자 요청이 바꾸면 오류 없이 이전 값으로 되돌린다.
- SQL Editor 로 플랜을 직접 고칠 때 `plan_updated_at` 을 미래로 적지 않는다. 그 시각보다 이른 결제 변경이 모두 무시된다.

### 청구가 미뤄지거나 Pro 가 꺼졌다

| 로그 | 뜻 | 조치 |
| --- | --- | --- |
| `직전 결제가 환불됐는지 확인하지 못해 청구를 미뤄요` | 지난 결제를 토스에 조회하지 못했거나 기록이 다르다 | `toss_unavailable` 이면 다음 실행이 다시 한다. `mismatch` 면 토스와 대조한다 |
| `다른 결제사에서 만든 구독이라 청구하지 않아요` | 토스로 구독한 사람이 있는데 포트원으로 바꿨거나 그 반대다 | [바꾸는 순서](billing.md#바꾸는-순서) 1번을 본다. 결과를 모르는 주문번호가 적혀 있으면 원래 결제사에서 확인한다. `pending_order_id` 를 손으로 비우지 않는다 |
| `직전 결제가 다른 결제사 것이라 환불됐는지 조회하지 못했어요` | 결제사를 바꾼 뒤 결제 수단도 바꾼 사람이다. 청구는 한다 | 원래 결제사에서 환불한 적이 있으면 그 결제사 키로 `--sync --execute` |
| `직전 결제의 취소가 끝나지 않아 청구를 미뤄요` | 포트원 취소가 대기 중이다 | 포트원 콘솔에서 취소 상태를 확인한다. 끝나면 다음 실행이 반영한다 |
| `실패로 기록한 주문이 결제사에는 승인돼 있어요` | 결제되지 않은 것으로 정리한 주문이 늦게 승인됐다 | 결제사 콘솔에서 확인하고 환불한다 |
| `승인 금액이 기록과 달라요` | 결제사의 승인 금액이 주문 기록과 다르다. Pro 를 열지 않고 주문을 붙잡아 둔다 | 결제사에서 그 주문번호의 금액을 확인한다. `pending_order_id` 를 손으로 비우지 않는다 |
| `남은 환불을 반영하지 못했어요` | 기록된 전액 환불을 구독에 반영하지 못했다 | 다음 실행이 다시 한다. 급하면 `--sync --execute` |
| `유예가 지나 구독을 만료했어요` | 4일 동안 결제되지 않아 끝났다 | 정상. 이용자는 다시 가입하면 된다 |
| `유예가 지나 플랜만 내리고 청구는 계속 확인해요` | 결과를 모르는 채 4일이 지났다 | 토스에서 그 주문번호를 확인한다. 승인으로 확인되면 다시 Pro 가 된다 |

### 카드를 등록했는데 "이미 끝난 카드 등록" 이라고 나온다

주소에 `code=REGISTRATION_CLOSED` 가 붙는다. 등록을 시작한 뒤 이미 가입이 끝났거나 해지해서, 옛 주소로는 구독을 바꾸지 않은 것이다. 정상이며 처음부터 다시 등록하면 된다.

### 청구 작업이 실패한다 (`/api/cron/billing`)

| 응답·로그 | 원인 | 조치 |
| --- | --- | --- |
| 200 `{"skipped":"not_configured"}` | `TOSS_SECRET_KEY` 와 포트원 키가 모두 없다 | 결제를 열지 않은 환경이면 정상 |
| 503 `cron_not_configured` | `CRON_SECRET` 이 없다 | 넣고 재배포 |
| 401 `unauthorized` | `CRON_SECRET` 이 다르다 | Vercel 값 확인 |
| 503 `not_configured` | `SUPABASE_SERVICE_ROLE_KEY` 나 `NEXT_PUBLIC_SUPABASE_URL` 이 없다. 포트원 키가 일부만 있어도 나온다 | 넣고 재배포 |
| 500 `billing_failed` | 구독을 읽지 못했다. `0019`~`0023` 미적용일 수 있다 | 로그의 DB 오류 확인 |
| 200, `halted: true` | 결제사가 키·계약 문제로 거절했다. 로그 `결제사 키·계약을 확인하세요` | 키와 계약을 고친 뒤 다시 실행. 구독 상태는 그대로다 |
| 200, `skipped` 가 매일 0보다 크다 | 30초 안에 다 끝내지 못한다 | [청구 작업을 직접 실행](billing.md#청구-작업을-직접-실행)해 밀린 것을 처리 |

### 웹훅이 실패한다 (`/api/webhooks/toss`)

| 응답 | 원인 | 조치 |
| --- | --- | --- |
| 503 `not_configured` | `TOSS_WEBHOOK_SECRET` 이 없다 | 넣고 재배포 |
| 401 `invalid_signature` | 보안 키가 다르다. `TOSS_SECRET_KEY` 를 넣었거나 테스트·라이브가 섞였다 | 토스 개발자센터의 웹훅 보안 키 확인 |
| 401 `invalid_transmission_time` | 보낸 시각이 5분 넘게 차이 나거나 형식이 다르다. 로그 `발송 시각 거부` | 로그의 값 확인 |
| 400 `invalid_json` · `invalid_event`, 413 | 본문 형식이 다르거나 256KB 를 넘는다 | 토스 전송 기록의 본문 확인 |
| 503 `pending` | 그 결제의 청구 결과를 아직 반영하지 못했다 | 토스가 다시 보낸다. 다음 청구 작업 뒤 해결 |
| 503 `unavailable` | 토스 조회나 DB 반영 실패, 8초 초과 | 다시 보낸다. 계속되면 로그 확인 |
| 200 `mismatch` | 토스의 결제와 우리 기록이 다르다. 로그 `결제 불일치, 확인 필요` | 다시 보내도 같다. 사람이 확인한다 |
| 200 `unknown_order` | 우리 DB 에 없는 주문 | 다른 환경의 웹훅이 온 것인지 확인 |

토스는 200 이 아니면 최대 7번 다시 보낸다. 모두 실패했으면 `pnpm billing:refund <주문번호> --env <파일> --sync --execute` 로 직접 반영한다.

### 포트원 웹훅이 실패한다 (`/api/webhooks/portone`)

`pending`·`unavailable`·`mismatch`·`unknown_order` 는 위의 토스 표와 뜻이 같다. 다른 것만 적는다.

| 응답 | 원인 | 조치 |
| --- | --- | --- |
| 503 `not_configured` | 포트원 키 네 개가 다 있지 않거나 `PORTONE_WEBHOOK_SECRET` 형식이 틀리다 | 키를 확인하고 재배포 |
| 401 `invalid_signature` | 시크릿이 다르다. API 시크릿을 넣었거나 테스트·실연동이 섞였다 | 콘솔의 웹훅 시크릿 확인 |
| 401 `invalid_timestamp` | 보낸 시각이 5분 넘게 차이 난다. 로그 `발송 시각 거부` | 로그의 값 확인 |
| 400 `invalid_event` | 로그가 `type 이 없는 웹훅` 이면 웹훅 버전이 옛것이다 | 콘솔에서 버전을 `2024-04-25` 로 바꾼다 |

포트원은 최대 5번 다시 보낸다. 모두 실패했으면 토스와 같이 `--sync --execute` 로 직접 반영한다.

### 카카오페이를 등록하지 못한다

| 로그·증상 | 조치 |
| --- | --- |
| `카드 등록을 막았어요: 포트원 키가 모자라요` | 적힌 이름의 키를 넣고 재배포 |
| `카드 등록을 막았어요:` 뒤에 `PORTONE_TEST` | 개발은 `1`, 운영은 비우고 재배포 |
| `다른 상점이나 채널, 다른 모드(live·test)에서 발급한 빌링키를 거절했어요` | `PORTONE_CHANNEL_KEY` 가 그 환경의 채널인지, `PORTONE_TEST` 와 맞는지 확인 |
| 로그 없이 "카카오페이를 등록하지 못했어요" | 결제창에서 실패했다. 까닭은 우리 쪽에 남지 않으므로 포트원 콘솔의 발급 기록을 확인 |

### 환불했는데 반영되지 않았다

| 상태 | 조치 |
| --- | --- |
| 토스 화면에서 취소했는데 `refunded_amount` 가 0 | 웹훅을 확인하고, 급하면 `--sync --execute` |
| 전액 환불인데 `refund_applied_at` 이 비었다 | 구독·플랜 처리가 끊겼다. `--sync --execute` 가 나머지를 마저 한다 |
| 포트원 환불 명령이 `CANCEL_REQUESTED` 로 끝났다 | 취소가 대기 중이다. 아직 환불로 기록하지 않았다. 잠시 뒤 같은 명령을 다시 실행한다 |
| 일부 환불 뒤 Pro 가 그대로다 | 정상. 끝내려면 `--sync --end-pro --execute` |

### 결제 화면이 "결제 준비 중"이거나 오류다 (`/api/billing/*`)

| 응답 | 원인 |
| --- | --- |
| 501 `not_configured` | Supabase 값, `TOSS_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY` 중 하나가 없다. 카드 등록·변경은 `NEXT_PUBLIC_TOSS_CLIENT_KEY` 도 필요하다. 포트원은 키 네 개 중 일부만 있을 때 나온다 |
| 503 `plan_unavailable` / `billing_unavailable` | 플랜 조회 실패 / 결제 테이블 읽기·쓰기 실패(마이그레이션 미적용 포함) |
| 401 | 로그인하지 않음 |
| 409 `already_pro` · `already_subscribed` | 이미 Pro 이거나 구독 중 |
| 409 `not_subscribed` · `payment_in_progress` | 바꾸거나 해지할 구독이 없음 · 청구를 처리하는 중 |
| 403 / 415 / 400 | 다른 사이트의 요청 / JSON 이 아님 / 주기나 커서가 잘못됨 |

## 계정 삭제가 실패한다

```mermaid
sequenceDiagram
  actor U as 사용자
  participant M as 탈퇴 창
  participant F as 탈퇴 함수
  participant A as Supabase Auth
  U->>M: 탈퇴 확인
  M->>A: 비밀번호 재확인<br/>(비밀번호 계정만)
  M->>F: 로그인 토큰과 함께 호출
  alt 토큰 오류 · 5분 안에 재확인하지 않음
    F-->>M: 401
  else 서버 키 누락·삭제 실패
    F-->>M: 500
  else 정상
    F->>A: deleteUser<br/>(기록도 함께 삭제)
    F-->>M: 성공
  end
  Note over M: 실패하면 원인 없이 같은 문구만 보인다
```

- **흐름**: 설정 › 데이터 › 위험 구역(`src/screens/settings/sections/Data.tsx`)과 모바일 프로필(`src/screens/mobile/screens/Profile.tsx`)이 `DeleteAccountModal` 을 연다. 모달이 `useAuth().deleteAccount()`(`src/data/auth.ts`)를 부르고, 이것이 `supabase.functions.invoke("delete-account")` 로 Edge Function `supabase/functions/delete-account/index.ts` 를 호출한다.
- **증상**: 함수가 2xx 가 아니면 화면은 "탈퇴 처리에 실패했어요. 잠시 후 다시 시도해주세요." 만 보여 준다.
- **확인**
  - 그 Supabase 프로젝트에 함수가 배포됐는지. 배포는 CLI 로 사람이 한다. 저장소에 배포 스크립트·CI 가 없다.
  - 함수 응답: 401 `missing authorization`/`invalid token`, 401 `reauthentication required`(비밀번호 계정인데 5분 안에 다시 확인하지 않음), 500 `server not configured`(`SUPABASE_URL`·`SUPABASE_ANON_KEY`·`SUPABASE_SERVICE_ROLE_KEY` 중 누락), 500 `delete failed`.
  - `delete failed` 의 원인은 응답에 없다. Supabase 의 함수 로그에서 `deleteUser failed` 를 찾는다.
  - 저장소 코드와 배포된 함수가 다를 수 있다. 서버의 비밀번호 재확인은 함수를 다시 배포해야 켜진다.
- 탈퇴하면 구독 행도 지워져 더 청구하지 않는다. 결제·환불 기록은 `user_id` 만 비우고 남긴다. 결제사의 빌링키는 지우지 않는다(함수는 `auth.admin.deleteUser` 만 부른다).
- 자세한 응답 표와 삭제 범위는 [supabase/functions/delete-account/README.md](../../supabase/functions/delete-account/README.md).

## 긴 글이 저장되지 않는다

다시 눌러도 같은 저장 실패 문구가 나오면 글자 수 상한(`0024`)일 수 있다. Network 탭에서 응답의 `code` 가 `23514` 이고 메시지에 `<표>_<열>_size` 가 있는지 본다. 그 칸의 글을 줄이면 저장된다. 상한은 [DB](database.md#글자-크기-상한-0024)에 있다. 화면은 아직 "글이 너무 길다"고 따로 알려 주지 않는다.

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

- `vercel.json` 은 리전(`icn1`)과 매일 도는 [청구 작업](billing.md#청구-작업)을 정한다. 브랜치별 배포 대상은 Vercel 프로젝트 설정에 있다([환경과 배포](environments.md)).
- **롤백**: Vercel 대시보드의 Deployments 에서 문제 이전의 Production 배포로 되돌린다. 그 뒤 `main` 에서 문제 커밋을 되돌려야 다음 푸시가 같은 코드를 다시 배포하지 않는다.
- 이전 배포로 되돌리면 그 빌드에 고정된 `NEXT_PUBLIC_*` 값도 함께 돌아간다.
- DB 는 되돌아가지 않는다. 마이그레이션에는 되돌리는 파일이 없다. 스키마를 되돌려야 하면 새 번호의 마이그레이션을 만든다.
- 코드를 고쳐 바로 내보내야 하면 `main` 에서 `hotfix/<이름>/<기능>` 을 딴다. 반영 후 `main` 을 `develop` 에 병합한다([docs/dev-environment.md](../dev-environment.md) 4절).

## 마이그레이션 적용

- 원격 적용은 수동이다. 개발 프로젝트에 먼저, 운영은 `main` 병합 **전에** 적용하고 `supabase/checks/release.sql` 로 확인한다. 순서와 명령은 [DB](database.md), [환경과 배포](environments.md)에 있다.
- 결제와 직결되는 것: `0013_protect_profile_plan.sql` 이 없으면 사용자가 자기 플랜을 직접 바꿀 수 있다. `0019`~`0023` 이 없으면 결제가 동작하지 않는다. 결제를 여는 순서는 [결제](billing.md#배포-순서).

## 관련 문서

- [결제](billing.md) — 구독 상태, 청구, 환불, 웹훅, 운영자 명령
- [환경과 배포](environments.md) — 환경 변수, 운영·개발 구분, 배포 흐름
- [DB](database.md) — 마이그레이션·RLS·트리거
- [시작하기](getting-started.md), [테스트](testing.md), [아키텍처](architecture.md), [기능별 가이드](features.md)
- [docs/dev-environment.md](../dev-environment.md) — Auth URL·Google·Vercel 설정 절차
- [supabase/checks/README.md](../../supabase/checks/README.md) — 배포 전 구조 점검
- [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md) — 실환경 수동 검증
- [supabase/functions/delete-account/README.md](../../supabase/functions/delete-account/README.md) — 탈퇴 함수
