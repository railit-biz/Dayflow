# 환경과 배포

[← 위키 홈](README.md)

로컬·개발 서버·운영 세 환경이 어떻게 갈리고, 코드가 환경을 어떻게 판정하며, 어떤 환경 변수가 어디서 쓰이는지 정리한다. 환경 변수를 추가하거나 배포·스키마 반영 순서를 확인할 때 읽는다. 개발 환경을 처음 만드는 체크리스트는 [docs/dev-environment.md](../dev-environment.md) 에 있다.

## 환경 한눈에

```mermaid
flowchart LR
  subgraph 개발
    L["로컬<br/>localhost:3000"] --> DD[("개발 Supabase")]
    V["개발 서버<br/>dev.dayflow.cloud"] --> DD
  end
  subgraph 운영
    P["운영 사이트<br/>www.dayflow.cloud"] --> PD[("운영 Supabase")]
  end
  B1["develop"] -- "배포" --> V
  B2["main"] -- "배포" --> P
```

| 항목 | 로컬 | 개발 서버 | 운영 |
| --- | --- | --- | --- |
| 브랜치 | 작업 브랜치 | `develop` (개발 Vercel 프로젝트의 Production 브랜치) | `main` |
| Vercel 프로젝트 (`railit` 팀) | 없음 | `dayflow-dev` | `dayflow` |
| 도메인 | `http://localhost:3000` (`LOCAL_SITE_URL`) | `https://dev.dayflow.cloud` | `https://www.dayflow.cloud` (`PRODUCTION_SITE_URL`) |
| Supabase 프로젝트 | 개발 프로젝트 | 개발 프로젝트 | 운영 프로젝트 |
| `NEXT_PUBLIC_APP_ENV` | 비움 → `next dev` 라서 `development` | `development` (Production·Preview 모두) | 비움 → `production` |
| `VERCEL_ENV` | 없음 | `production` (Preview 는 `preview`) | `production` (Preview 는 `preview`) |
| 결제사 키(토스 또는 포트원) | 보통 비움(결제 501). 시험할 때만 테스트 키 | 테스트 키 | 라이브 키(자동결제 계약 뒤) |

- 도메인 상수는 `src/lib/site-url.ts`, 개발 서버 배포 방식은 `src/lib/app-env.ts` 머리 주석에 있다.
- Vercel·Supabase 대시보드에 넣는 값은 저장소에서 확인할 수 없다. 표의 Supabase 프로젝트·결제 키 칸은 런북([docs/dev-environment.md](../dev-environment.md) 1·2.6절)과 `.env.example` 기준이다.
- 저장소는 GitHub `railit-biz/Dayflow` 이고 두 Vercel 프로젝트가 함께 연결돼 있다. 도메인 `dayflow.cloud` 의 DNS 는 가비아에서 관리한다.
- 결제는 토스페이먼츠 자동결제를 쓴다. 키를 넣는 순서는 [결제](billing.md#배포-순서). 포트원 키를 하나라도 넣으면 포트원으로 바뀐다([포트원으로 바꾸기](billing.md#포트원으로-바꾸기)).
- 로컬 포트는 3000 고정이다. 다른 포트는 Supabase Redirect URLs 에 없어 로그인 후 Site URL 로 튕긴다(`LOCAL_SITE_URL` 주석).

## 앱이 환경을 정하는 방법

판정은 `src/lib/app-env.ts` 한 곳에서 한다. 클라·서버 공용이다.

```mermaid
flowchart TD
  A{{"NEXT_PUBLIC_APP_ENV<br/>값이 있나?"}}
  A -- "있음" --> B{{"production 인가?<br/>(대소문자·공백 무시)"}}
  B -- "예" --> P["production"]
  B -- "아니오 (dev, 오타 포함)" --> D["development"]
  A -- "없음" --> C{{"NODE_ENV 가 development?<br/>(로컬 next dev)"}}
  C -- "예" --> D
  C -- "아니오" --> P
```

| 함수 | 용도 |
| --- | --- |
| `getAppEnv()` | `"production" \| "development"` 반환 |
| `isProductionAppEnv()` | 운영 여부. **코드에서 환경 분기는 이것만 쓴다** |
| `explicitAppEnv()` | `NEXT_PUBLIC_APP_ENV` 만 본 결과(비었으면 `undefined`). Sentry 설정이 쓴다 |
| `appEnvTitlePrefix()` | 개발이면 `"[개발] "` |

**`VERCEL_ENV` 로 분기하지 않는다.** 개발 서버는 별도 Vercel 프로젝트가 `develop` 을 Production 브랜치로 배포하므로 `VERCEL_ENV` 가 운영과 똑같이 `production` 이다. 애매한 값은 운영이 아닌 쪽(development)으로 떨어지게 설계돼 있다. 판정 규칙의 회귀 테스트는 `tests/app-env.test.ts` 다.

주의할 점:

- 운영 Vercel 프로젝트의 Preview 배포는 `NEXT_PUBLIC_APP_ENV` 가 비어 있고 `NODE_ENV` 가 `production` 이라 **앱 환경이 `production` 으로 판정된다.** 검색 차단·`[개발]` 표시가 붙지 않고, 사이트 URL 은 (`NEXT_PUBLIC_SITE_URL` 이 비어 있으면) 그 Preview 주소다.
- 운영 프로젝트에 `NEXT_PUBLIC_APP_ENV=production` 을 적지 않는다. 적으면 운영 Preview 도 Sentry environment 가 `production` 으로 잡힌다(`.env.example` 주석, Sentry 판정식은 아래).

## development 일 때 바뀌는 것

| 대상 | 운영 | 개발 | 코드 |
| --- | --- | --- | --- |
| `robots.txt` | `/dashboard/`·`/api/`·`/auth/`·`/reset-password` 만 막고 sitemap·host 를 알린다 | `Disallow: /` 만 | `app/robots.ts` |
| `sitemap.xml` | 랜딩·로그인·가입·`/forgot` (+ `IMAGE_TOOLS_PUBLIC` 이면 도구 2개, 운영자 정보가 다 차면 `/terms`·`/privacy`) | 빈 목록 | `app/sitemap.ts` |
| robots 메타 | 없음 | `noindex, nofollow` | `app/layout.tsx` 의 `metadata.robots` |
| 탭 제목 | `Dayflow — …` | `[개발] Dayflow — …` (하위 페이지 `template` 포함) | `app/layout.tsx` |
| 화면의 "개발" 표시 | 없음 | 랜딩·사이드바·모바일 홈 | `src/components/EnvBadge.tsx` |
| 사이트 URL | 정식 도메인 | 운영 도메인을 절대 쓰지 않는다 | `src/lib/site-url.ts` |
| Sentry environment | `VERCEL_ENV` 값 | `development` | `sentry.server.config.ts`, `sentry.edge.config.ts`, `instrumentation-client.ts` |

### 사이트 URL (`getSiteUrl()`)

서버 전용이다. `metadataBase`(OG·canonical), robots·sitemap, 도구 페이지 OG URL, 요청에 `origin` 헤더가 없을 때의 인증 메일 복귀 주소(`app/(auth)/_actions.ts`, `src/lib/auth/recovery-actions.ts`)가 쓴다.

```mermaid
flowchart TD
  A{{"NEXT_PUBLIC_SITE_URL<br/>이 있나?"}} -- "예" --> A1["그 값"]
  A -- "아니오" --> B{{"VERCEL_ENV 가<br/>production 인가?"}}
  B -- "예, 앱 환경이 운영" --> B1["운영 도메인"]
  B -- "예, 앱 환경이 개발<br/>(주소가 있을 때)" --> B2["그 프로젝트의 대표 주소"]
  B -- "그 밖" --> C{{"Vercel 배포<br/>주소가 있나?"}}
  C -- "예" --> C1["Preview 주소"]
  C -- "아니오" --> D["운영: 운영 도메인<br/>개발: localhost:3000"]
```

<details>
<summary>변수별 우선순위</summary>

1. `NEXT_PUBLIC_SITE_URL` (끝 `/` 제거)
2. `VERCEL_ENV=production` 이면: 운영 → `https://www.dayflow.cloud`, 개발 → `https://${VERCEL_PROJECT_PRODUCTION_URL}` (값이 없으면 3단계로)
3. `NEXT_PUBLIC_VERCEL_URL` 또는 `VERCEL_URL` (Preview 배포 주소)
4. 운영 → `https://www.dayflow.cloud`, 개발 → `http://localhost:3000`

</details>

카드 등록에서 돌아오는 주소는 `getSiteUrl()` 이 아니라 **요청한 주소**를 쓴다. 로그인 쿠키가 있는 곳으로 돌아와야 하기 때문이다(`app/api/billing/prepare/route.ts`).

배포마다 바뀌는 `*.vercel.app` 주소가 운영 canonical 에 박히지 않도록 2단계에서 고정한다.

### Sentry

- DSN(`NEXT_PUBLIC_SENTRY_DSN`)이 없으면 SDK 가 `enabled: false` 로 아무것도 보내지 않고, `next.config.ts` 도 `withSentryConfig` 래핑(소스맵 업로드)을 건너뛴다.
- environment = `explicitAppEnv() ?? VERCEL_ENV ?? NODE_ENV` (서버·Edge). 브라우저는 `VERCEL_ENV` 대신 `NEXT_PUBLIC_VERCEL_ENV` 를 본다.
- `tracesSampleRate` 는 `NODE_ENV=development` 면 1.0, 나머지 0.1. `sendDefaultPii: false`.
- 보내기 전에 `src/lib/sentry-privacy.ts` 가 요청 본문·쿠키·주소 쿼리·이메일·토스 키를 뺀다. 사용자 정보는 회원 번호(id)만 보낸다. 무엇이 나가는지는 [운영 대응](runbook.md#sentry-로-보내는-것).
- 서버·Edge 초기화는 `instrumentation.ts` 의 `register()` 가 런타임별로 로드한다.

## 브랜치와 배포 흐름

```mermaid
flowchart LR
  F["feature/… · fix/…"] -- "병합" --> D["develop<br/>개발 서버 자동 배포"]
  D -- "확인 후 병합" --> M["main<br/>운영 자동 배포"]
  H["hotfix/…<br/>main 에서 딴다"] -- "병합" --> M
  M -. "핫픽스 후 역병합" .-> D
```

- 기능은 `develop` 에서 따고, `pnpm verify` 통과 후 `develop` 에 병합해 개발 서버에서 확인한 다음 `develop` → `main` 으로 올린다.
- 핫픽스는 `main` 에서 `hotfix/<이름>/<기능>` 을 따서 `main` 에 병합하고, **반드시 `main` 을 `develop` 에 다시 병합한다.** 빠뜨리면 다음 `develop` → `main` 병합에서 수정이 충돌하거나 되돌아간다.
- 두 Vercel 프로젝트가 같은 저장소에 연결돼 있어 그 밖의 브랜치 푸시는 Preview 가 된다.
- 푸시와 PR 마다 GitHub Actions `.github/workflows/verify.yml` 이 `pnpm verify` 와 Playwright 를 돌린다. Vercel 배포와는 따로 돌아서, 검사가 실패해도 배포가 멈춘다는 보장은 없다(브랜치 보호 설정은 저장소에서 알 수 없다). 자세한 내용은 [testing.md](testing.md).
- 세부 절차(브랜치 이름 규칙, Ignored Build Step 등)는 [docs/dev-environment.md](../dev-environment.md) 4절과 2.9절.

## 배포 설정 (`vercel.json`)

```json
{
  "framework": "nextjs",
  "regions": ["icn1"],
  "crons": [{ "path": "/api/cron/billing", "schedule": "0 1 * * *" }]
}
```

(`$schema` 줄은 생략했다.)

- 함수 리전은 서울(`icn1`)이다. 두 Vercel 프로젝트가 같은 파일을 쓴다.
- `crons` 는 매일 01:00 UTC(한국 10시)에 [청구 작업](billing.md#청구-작업)을 부른다. Production 배포에서만 돌고, 개발 프로젝트는 `develop` 이 Production 브랜치라 **개발 서버에서도 돈다**(개발 DB, 테스트 키).
- 그 밖의 빌드 설정은 `next.config.ts` 에 있다: `reactStrictMode`, 타입 오류 시 빌드 실패, `NEXT_PUBLIC_APP_VERSION` 주입, 보안 헤더, DSN 이 있을 때만 Sentry 래핑.

### 보안 헤더 (`next.config.ts`)

모든 응답에 붙는다. `tests/next-config.test.ts` 가 확인한다.

| 헤더 | 값 | 막는 것 |
| --- | --- | --- |
| `Content-Security-Policy` | `frame-ancestors 'none'` | 다른 사이트가 우리 화면을 iframe 에 넣는 것 |
| `X-Frame-Options` | `DENY` | 위와 같음(옛 브라우저) |
| `X-Content-Type-Options` | `nosniff` | 파일 종류를 추측해 실행하는 것 |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | 다른 사이트에 주소의 경로·쿼리가 새는 것 |
| `Permissions-Policy` | 카메라·마이크·위치 끔 | 쓰지 않는 기기 기능 |

스크립트와 연결을 제한하는 CSP 는 없다. 토스 SDK, 포트원 SDK(`cdn.portone.io`), Supabase, Sentry, 메모의 외부 이미지가 막힐 수 있어서다.

## 빌드 때 고정되는 값

- `NEXT_PUBLIC_*` 는 Next 가 클라 번들의 `process.env.NEXT_PUBLIC_*` 를 **빌드 시 값으로 치환**한다(`src/lib/app-env.ts` 주석). Vercel 에서 값을 바꾸면 재배포해야 반영된다.
- 브라우저 코드는 `NEXT_PUBLIC_` 가 붙은 값만 읽을 수 있다. Vercel 시스템 변수를 클라에서 쓰려면 `NEXT_PUBLIC_VERCEL_*` 로 노출돼야 한다(`instrumentation-client.ts` 주석).
- 그래서 비밀 값(`SUPABASE_SERVICE_ROLE_KEY`, `TOSS_SECRET_KEY`, `PORTONE_*`, `*_SECRET`)에는 절대 `NEXT_PUBLIC_` 를 붙이지 않는다. service role 클라이언트는 `src/lib/supabase/admin.ts` 가 `import "server-only"` 로 클라 번들 유입을 빌드 오류로 막는다.

## 환경 변수 참조

범위: **클라** = 브라우저 번들에 들어감, **서버** = 서버 런타임만, **빌드** = `next build` 때만.

### 앱 (Vercel·`.env`)

| 이름 | 범위 | 쓰는 곳 | 필수 | 비우면 |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 클라·서버 | `src/lib/supabase/*`, `src/store/dataMode.ts`, `src/data/plan/useUserPlan.ts`, `src/components/UpgradeReturnWatcher.tsx`, `proxy.ts`, `app/auth/callback/route.ts`, `src/lib/billing/server.ts`, `src/lib/auth/recovery-actions.ts` | 실연동 시 필수 | `proxy.ts` 는 검사 없이 통과. 로컬 `next dev` 는 모의 로그인 + 빈 임시 저장소로 동작. 운영 빌드(`NODE_ENV=production`)는 mock 으로 떨어지지 않고 Supabase 소스를 요구한다(`src/data/source/index.ts`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 클라·서버 | `src/lib/supabase/*`(`admin.ts` 제외), `src/store/dataMode.ts`, `src/data/plan/useUserPlan.ts`, `src/components/UpgradeReturnWatcher.tsx`, `proxy.ts`, `src/lib/billing/server.ts` | 실연동 시 필수 | 위와 같음 |
| `SUPABASE_SERVICE_ROLE_KEY` | 서버 | `src/lib/supabase/admin.ts`, `src/lib/auth/recovery.ts` | 결제 쓸 때 | 결제 API 501, 청구 작업·웹훅 503 |
| `DAYFLOW_PASSWORD_RECOVERY_SECRET` | 서버 | `src/lib/auth/recovery.ts` (`recoverySecret()`) | 권장 | service role 키로 대체. 둘 다 없으면 비밀번호 재설정 불가 |
| `NEXT_PUBLIC_SITE_URL` | 서버 (`getSiteUrl()` 이 서버 전용) | `src/lib/site-url.ts` | 선택 | 위 우선순위대로 결정 |
| `NEXT_PUBLIC_APP_ENV` | 클라·서버 | `src/lib/app-env.ts` | 개발 프로젝트만 `development` | 로컬은 development, 그 밖은 production |
| `NEXT_PUBLIC_SENTRY_DSN` | 클라·서버·빌드 | `instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`, `next.config.ts`, `app/privacy/page.tsx`(처리방침의 오류 수집 항목) | 선택 | Sentry 완전 비활성 |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | 빌드 | `next.config.ts` | 선택 | 소스맵 업로드만 건너뜀 |
| `NEXT_PUBLIC_SHOW_TWEAKS` | 클라 | `app/dashboard/layout.tsx` | 선택 (`1`) | production 빌드에서 Tweaks 패널 숨김 |
| `NEXT_PUBLIC_DAYFLOW_DEMO` | 클라 | `src/store/dataMode.ts` | 직접 설정 안 함 | `pnpm dev:demo` 가 `1` 로 넣어 시드 데이터로 시작 |
| `NEXT_PUBLIC_APP_VERSION` | 클라 | `src/screens/mobile/screens/Profile.tsx` | 설정 안 함 | `next.config.ts` 가 `package.json` 버전으로 주입 |
| `NEXT_PUBLIC_TOSS_CLIENT_KEY` | 클라·서버 | `src/lib/billing/client.ts`, `app/api/billing/prepare/route.ts`, `app/api/billing/card/prepare/route.ts` | 결제 쓸 때 | 카드 등록·변경 501 |
| `TOSS_SECRET_KEY` | 서버 | `src/lib/billing/toss.ts`, `app/api/cron/billing/route.ts` | 결제 쓸 때 | 결제 API 501, 청구 작업은 아무것도 하지 않음 |
| `TOSS_WEBHOOK_SECRET` | 서버 | `app/api/webhooks/toss/route.ts` | 결제 쓸 때 | 웹훅 503. `TOSS_SECRET_KEY` 와 다른 값이다 |
| `PORTONE_STORE_ID`, `PORTONE_CHANNEL_KEY`, `PORTONE_API_SECRET`, `PORTONE_WEBHOOK_SECRET` | 서버 | `src/lib/billing/portone.ts`, `src/lib/billing/setup.ts` | 포트원을 쓸 때 | 모두 비우면 토스를 쓴다. 일부만 비우면 결제 API 501, 청구 작업·웹훅 503 |
| `PORTONE_TEST` | 서버 | `src/lib/billing/portone.ts`, `src/lib/billing/setup.ts` | 포트원 테스트 채널이면 `1` | 실연동 채널로 본다. 개발에서 비우거나 운영에 넣으면 카드 등록·변경 501 |
| `CRON_SECRET` | 서버 | `app/api/cron/billing/route.ts` | 결제 쓸 때 | 청구 작업 503. 운영은 카드 등록도 501, 개발은 가입만 되고 청구가 안 된다 |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | — | `src/lib/supabase/index.ts` 만 | 쓰지 않음 | 레거시 대체값. 새 환경에는 넣지 않는다 |

### 플랫폼이 넣는 값 (직접 설정하지 않음)

| 이름 | 쓰는 곳 |
| --- | --- |
| `VERCEL_ENV`, `VERCEL_URL`, `VERCEL_PROJECT_PRODUCTION_URL` | `src/lib/site-url.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts` |
| `NEXT_PUBLIC_VERCEL_URL`, `NEXT_PUBLIC_VERCEL_ENV` | `src/lib/site-url.ts`, `instrumentation-client.ts` |
| `NODE_ENV`, `NEXT_RUNTIME` | 개발 도구 노출 여부(`src/lib/providers.tsx`, `app/dashboard/layout.tsx`), 데이터 소스 선택(`src/data/source/index.ts`), `instrumentation.ts` |
| `CI` | `next.config.ts`(Sentry 로그), `playwright.config.ts`, `playwright.production.config.ts` |

### 저장소 밖에서 쓰는 값

| 위치 | 이름 | 비고 |
| --- | --- | --- |
| Edge Function `delete-account` | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (`Deno.env`) | Supabase 프로젝트 secrets. 배포는 [supabase/bootstrap/README.md](../../supabase/bootstrap/README.md) 7절 |
| GitHub Actions `.github/workflows/supabase-health.yml` | secrets `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 주 2회 `categories` 읽기 점검. 등록한 프로젝트 하나만 본다 |
| `pnpm billing:refund --env <파일>` | `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `TOSS_SECRET_KEY` 또는 `PORTONE_*` | 적은 파일에서만 읽는다. [결제](billing.md#운영자-명령) |
| 테스트 | `DAYFLOW_CAPTURE_UI`, `TZ` | `e2e/responsive.spec.ts`, `tests/month-boundaries.test.ts` 등 |

### 새 환경 변수를 추가할 때

1. 이름부터 정한다. 브라우저에서 읽어야 할 때만 `NEXT_PUBLIC_` 를 붙인다.
2. 비어 있을 때의 동작을 정한다. 기존 코드는 "비우면 기능 비활성 + 501/503" 패턴이다(결제 API·웹훅).
3. `.env.example` 에 주석과 함께 추가하고, 이 표와 [docs/dev-environment.md](../dev-environment.md) 2.6절 표도 고친다.
4. 운영·개발 Vercel 프로젝트에 각각 넣고 재배포한다.

## 스키마 변경 반영 순서

DB 는 앱 배포와 따로 수동으로 반영한다. 순서를 지키면 운영 앱이 없는 컬럼·테이블을 부르는 일이 없다.

```mermaid
flowchart LR
  A[마이그레이션 파일 추가] --> B[개발 Supabase 적용<br/>+ release.sql]
  B --> C[develop 병합<br/>개발 서버 확인]
  C --> D[운영 Supabase 적용<br/>+ release.sql]
  D --> E[develop → main 병합]
```

1. `supabase/migrations/` 에 다음 번호 파일을 추가한다.
2. **개발 Supabase 에 먼저** 적용하고 `supabase/checks/release.sql` 로 구조를 확인한다.
3. 코드를 `develop` 에 병합해 개발 서버에서 확인한다.
4. **`main` 병합 전에 운영 Supabase 에** 같은 파일을 적용하고 `supabase/checks/release.sql` 을 다시 돌린다.
5. `develop` 을 `main` 에 병합한다.

- 적용은 SQL Editor 나 `psql --file` 로 한다. 개발 프로젝트는 CLI 마이그레이션 이력이 없어 `supabase db push` 를 쓰지 않는다.
- 핫픽스에 마이그레이션이 있으면 운영 적용 후 개발 프로젝트에도 적용한다.
- 파일 작성 규칙과 체크리스트는 [database.md](database.md#마이그레이션-추가하기), 점검 결과 해석은 [supabase/checks/README.md](../../supabase/checks/README.md).

## 관련 문서

- [getting-started.md](getting-started.md) — 로컬 실행
- [billing.md](billing.md) — 결제를 여는 순서
- [database.md](database.md) — 스키마·마이그레이션
- [testing.md](testing.md) — CI 와 테스트
- [runbook.md](runbook.md) — 운영 장애 대응
- [architecture.md](architecture.md) — 전체 구조
- [docs/dev-environment.md](../dev-environment.md) — 개발 환경 구축 런북 (체크리스트 원본)
- [supabase/bootstrap/README.md](../../supabase/bootstrap/README.md) — 새 Supabase 프로젝트 만들기
- [supabase/checks/README.md](../../supabase/checks/README.md) — 배포 전 구조 점검
