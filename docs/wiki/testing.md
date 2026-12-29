# 테스트

[← 위키 홈](README.md)

Dayflow 의 테스트 네 묶음(단위·서버·브라우저 e2e·운영 빌드 스모크)이 어디 있고, 어떻게 돌리고, 새 테스트를 어떤 패턴으로 쓰는지 정리했다. 코드를 고친 뒤 무엇을 돌려야 할지 모를 때 읽는다.

## 한눈에

| 묶음 | 위치 | 러너 | 명령 | 서버 |
| --- | --- | --- | --- | --- |
| 단위 | `tests/*.test.ts` | `node:test` + `tsx` | `pnpm test` (앞 절반) | 없음 |
| 서버 | `tests/server/*.test.ts` | `node:test` + `tsx`, `--conditions react-server` | `pnpm test` (뒤 절반) | 없음. 라우트 핸들러를 직접 부른다 |
| 브라우저 e2e | `e2e/*.spec.ts` | Playwright (`playwright/test`), Chromium | `pnpm test:e2e` | `next dev`, `127.0.0.1:3210`, 데모 모드 |
| 운영 빌드 스모크 | `tests/production/*.spec.ts` | Playwright, Chromium | `pnpm test:production` | `next start`, `localhost:3211`, 직전 빌드 |

- 실제 Supabase 계정·결제로 하는 검증은 자동화돼 있지 않다. [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md) 로 사람이 확인한다.
- `pnpm verify` 에는 `pnpm test` 가 들어 있지만 Playwright 두 묶음은 없다. 둘은 CI 가 따로 돌린다(아래 [CI](#ci)).

## 1. 단위·서버 테스트: `pnpm test`

```sh
node --import tsx --test tests/*.test.ts \
  && node --conditions react-server --import tsx --test tests/server/*.test.ts
```

- `tsx` 가 TypeScript 와 `tsconfig.json` 의 경로 별칭(`@/*`, `@/lib/*`, `@/screens/*`)을 처리한다. 별도 빌드가 없다.
- 저장소 루트에서 돌린다. `tests/ui-styles.test.ts` 는 `app`, `src` 를, `tests/ui-contrast.test.ts` 는 `src/styles/styles.css` 를 현재 폴더 기준 경로로 읽는다.
- 브라우저 API 가 없는 Node 환경이다. `window`, `localStorage` 가 필요한 코드는 저장소를 주입받는 형태로 만들어 테스트한다(예: `createMockAuthSession(() => storage)` → `tests/auth-session.test.ts`).

### 서버 테스트만 `--conditions react-server` 로 도는 이유

| 묶음 | 문제 | 해결 |
| --- | --- | --- |
| 서버 | `import "server-only"` 가 있는 모듈은 기본 조건에서 `node_modules/server-only/index.js` 를 불러 바로 예외를 던진다("This module cannot be imported from a Client Component module…") | `node_modules/server-only/package.json` 의 `exports` 가 `react-server` 조건이면 빈 `empty.js` 를 준다. 그래서 `--conditions react-server` 로 돌린다 |
| 단위 | `react-server` 조건에서는 `react`·`react-dom` 도 서버 컴포넌트용 빌드로 바뀐다. `tests/form-action.test.ts` 처럼 `react-dom/server` 로 훅을 렌더하는 테스트가 "react-dom/server is not supported in React Server Components." 로 실패한다 | 기본 조건으로 돌린다 |

`server-only` 를 쓰는 모듈: `src/lib/supabase/admin.ts`, `src/lib/webhooks/apply-plan.ts`, `src/lib/webhooks/dedup.ts`, `src/lib/payments/lemonsqueezy.ts`, `src/lib/payments/plan-sync.ts`, `src/lib/payments/checkout-handler.ts`, `src/lib/auth/recovery-session.ts`. (`src/lib/payments/types.ts` 는 클라와 같이 쓰는 타입이라 `server-only` 가 아니다.)

```mermaid
flowchart TD
  A{{"무엇을 확인하나?"}}
  A -- "화면을 눌러 보는 흐름" --> E["e2e/"]
  A -- "운영 빌드의 진입·리다이렉트" --> P["tests/production/"]
  A -- "함수·훅·라우트" --> B{{"server-only 모듈을<br/>직간접으로 import 하나?"}}
  B -- "예" --> S["tests/server/"]
  B -- "아니오" --> U["tests/"]
```

**어디에 둘까:** 테스트 대상이 위 모듈을 직접이든 간접이든 import 하면 `tests/server/`, React 훅·렌더링을 쓰면 `tests/`. 둘 다 필요하면 서버 전용 부분을 함수로 떼어 나눈다.

### 한 파일·한 테스트만 돌리기

```sh
# 단위 테스트 파일 하나
node --import tsx --test tests/app-env.test.ts

# 서버 테스트 파일 하나 (조건 플래그를 빼면 server-only 에서 실패한다)
node --conditions react-server --import tsx --test tests/server/checkout.test.ts

# 테스트 이름으로 거르기
node --import tsx --test --test-name-pattern="탭 제목" tests/app-env.test.ts
```

`pnpm test` 뒤에 파일 경로를 붙이면 스크립트 끝, 즉 서버 테스트 명령에 붙는다. 한 파일만 돌릴 때는 위처럼 `node` 를 직접 부른다.

### 새 테스트 쓰기

모든 파일이 같은 머리로 시작한다.

```ts
import assert from "node:assert/strict";
import test from "node:test";
```

테스트 이름은 한국어·영어가 섞여 있다. 같은 파일 안의 기존 이름을 따른다. 대상 코드에 맞는 패턴을 고른다.

| 대상 | 따라 할 예 | 핵심 |
| --- | --- | --- |
| 순수 함수(날짜·금액·파서) | `tests/month-boundaries.test.ts` | 입력·기대값 단언. 시간대가 걸리면 `inTimeZone()` 처럼 `process.env.TZ` 를 바꿨다가 `finally` 에서 되돌린다 |
| 환경 변수에 따라 갈리는 코드 | `tests/app-env.test.ts` | 관련 키를 모두 지우고 필요한 값만 넣는 `setEnv()`, `test.afterEach` 에서 원래 값 복원 |
| Supabase 를 거치는 저장소 | `tests/persistence.test.ts`, `tests/source.test.ts` | 실제 `createClient()` 에 `global.fetch` 를 넣어 `/rest/v1/<table>` 요청을 메모리 테이블로 처리한다. 주소는 `https://dayflow-test.invalid` |
| 데이터 소스 초기화·전환 | `tests/source.test.ts`, `tests/account-switch.test.ts` | `createDataSourceController(factory, timeoutMs)` 에 가짜 live 팩토리를 넣고, `deferred()` 로 응답 순서를 조절한다 |
| 결제 라우트·webhook | `tests/server/payment-flow.test.ts`, `tests/server/payments.test.ts` | `Object.assign(process.env, {...})` 로 가짜 키를 넣고, `t.mock.method(globalThis, "fetch", …)` 로 LemonSqueezy API 와 PostgREST 를 흉내 낸다. 서명은 `createHmac("sha256", secret)` 로 만들고 라우트의 `POST` 를 직접 부른다 |
| 체크아웃 핸들러 | `tests/server/checkout.test.ts` | `createCheckoutHandler({ loadAccount, getRedirectUrl, createCheckout })` 에 가짜 함수를 넣는다 |
| CSS·디자인 토큰 | `tests/ui-styles.test.ts`, `tests/ui-contrast.test.ts` | 파일을 읽어 `postcss`·`typescript` 로 정적 검사한다 |

예: 결제 흐름 테스트의 뼈대 (`tests/server/payment-flow.test.ts` 에서 줄임)

```ts
test("starts checkout, waits for the signed webhook after return, and updates the plan", async (t) => {
  Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid", LEMONSQUEEZY_TEST_MODE: "1" /* … */ });
  t.mock.method(globalThis, "fetch", async (input, init) => {
    // api.lemonsqueezy.com, /rest/v1/webhook_events, /rest/v1/profiles 요청을 메모리 상태로 응답
  });
  // checkout → webhook POST(서명 포함) → 플랜 재조회 순서로 단언
});
```

지킬 것

- 가짜 주소는 `.invalid` 도메인을 쓴다. 실제 키·프로젝트 주소를 넣지 않는다.
- 전역(`process.env`, `fetch`, `TZ`)을 바꾸면 되돌린다. `t.mock` 은 테스트가 끝나면 자동으로 복원된다.
- 새 파일은 `tests/` 또는 `tests/server/` 바로 아래에 둔다. 스크립트의 글롭이 하위 폴더를 보지 않는다.

### 테스트용 가짜 구현

| 가짜 | 위치 | 쓰임 |
| --- | --- | --- |
| `createMockSource({ seed })` | `src/data/source/mock.ts` | 메모리 `DataSource`. `seed: true` 면 데모 시드로 채운다. 데모 모드와 키 없는 `pnpm dev` 도 이것을 쓴다 |
| `createStore()` | `src/data/store.ts` | 불변 스냅샷 store. `tests/repository-store.test.ts` |
| `createMockAuthSession(() => storage)` | `src/lib/auth/mock-session.ts` | localStorage 대신 저장소를 돌려주는 함수를 주입해 모의 로그인 |
| `createDataSourceController(factory, startupTimeoutMs)` | `src/data/source/index.ts` | live 소스 팩토리와 초기화 제한 시간(기본 30초)을 주입 |
| `SEED_TODAY`, `seedDay()` | `src/data/seed-clock.ts` | 시드 날짜는 모듈을 불러온 날 기준이라 실행일마다 바뀐다. 단위 테스트는 기준일을 인자로 받는 함수로 단언한다(예: `getRelativeDateLabel(value, today)`) |

## 2. 브라우저 e2e: `pnpm test:e2e`

```sh
pnpm exec playwright install chromium   # 처음 한 번
pnpm test:e2e
```

`playwright.config.ts` 의 설정

| 항목 | 값 |
| --- | --- |
| 서버 | `node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3210`, `reuseExistingServer: false` |
| 서버 환경 | `NEXT_PUBLIC_DAYFLOW_DEMO=1`, Supabase 두 키·`NEXT_PUBLIC_SENTRY_DSN` 빈 값, `NEXT_TELEMETRY_DISABLED=1` |
| 브라우저 | Chromium, `timezoneId: "Asia/Seoul"`, `locale: "ko-KR"`, 1440×960 |
| 실행 | `workers: 1`, 테스트 90초, `expect` 15초, CI 에서는 `test.only` 금지(`forbidOnly`) |
| 실패 기록 | trace `retain-on-failure`, 스크린샷 `only-on-failure` → `test-results/` (`.gitignore` 대상) |

- 서버 환경이 `pnpm dev:demo` 와 같아서 `mock` 모드, 데모 시드로 돈다. 로그인·실제 저장·결제는 다루지 않는다.
- `reuseExistingServer: false` 라 3210 포트가 이미 쓰이고 있으면 시작하지 못한다. 같은 폴더에서 띄운 dev 서버도 먼저 끈다.
- `DAYFLOW_CAPTURE_UI=1` 을 주면 `e2e/responsive.spec.ts` 가 화면·테마·폭별 스크린샷을 `test-results/` 에 남긴다. CI 의 `browser` 작업이 이 값을 켠다.

일부만 돌리기

```sh
pnpm test:e2e --list                 # 실행 대상만 보기
pnpm test:e2e e2e/signup.spec.ts     # 파일 하나
pnpm test:e2e e2e/mobile             # 경로에 e2e/mobile 이 들어간 파일 (mobile*.spec.ts)
pnpm test:e2e -g "회원가입"           # 테스트 이름으로
pnpm exec playwright show-trace <trace.zip 경로>   # 실패 trace 보기
```

새 e2e 를 쓸 때 따라 할 예: `e2e/daily-budget.spec.ts`

- PC·모바일을 한 루프로 돌린다. 모바일은 `page.setViewportSize({ width: 390, height: 844 })`.
- 시드가 오늘 기준이라 날짜가 걸리면 `page.clock.setFixedTime(new Date("2026-12-15T10:00:00+09:00"))` 처럼 시각을 고정한 뒤 `page.goto()` 한다.
- 요소는 `getByRole(…, { name })`, `getByLabel()` 처럼 접근 가능한 이름(한국어 UI 문구)으로 찾는다. 버튼 문구나 `aria-label` 을 바꾸면 해당 spec 도 고친다.
- 다크 모드·여러 폭은 `e2e/responsive.spec.ts` 를 참고한다(`test.step` 으로 폭마다 단계 기록, `expect.soft` 로 넘침 검사).

## 3. 운영 빌드 스모크: `pnpm test:production`

`playwright.production.config.ts` 는 `tests/production/` 만 돌린다. `next start --hostname localhost --port 3211` 로 **직전에 만든 빌드**를 띄우고 환경 변수를 따로 넣지 않는다.

`tests/production/entry.spec.ts` 가 확인하는 것

- 랜딩 → 푸터 "로그인" → `/login` 이동과 입력창
- 비로그인 `/dashboard/memo?id=42` 요청이 307 로 `/login?next=…` 에 간다
- `/?code=…` 요청이 랜딩을 그리기 전에 `/auth/callback` 으로 307 리다이렉트된다

뒤의 두 가지는 `proxy.ts` 가 Supabase 값이 있을 때만 하는 동작이다. `NEXT_PUBLIC_*` 는 빌드 때 고정되므로 **빌드할 때** 값이 있어야 한다. CI 와 같은 자리표시자로 빌드해서 돌린다.

```sh
(
  export NEXT_PUBLIC_SUPABASE_URL=https://dayflow.invalid
  export NEXT_PUBLIC_SUPABASE_ANON_KEY=public-ci-placeholder
  export NEXT_PUBLIC_SENTRY_DSN=
  pnpm build && pnpm test:production
)
```

이 빌드는 검사용이다. 배포에 쓰지 않는다.

## CI

`.github/workflows/verify.yml` 은 `pull_request` 와 수동 실행(`workflow_dispatch`)에서 돈다. 두 작업은 서로 독립이다.

```mermaid
flowchart LR
  PR["PR 또는 수동 실행"] --> V["verify 작업"]
  PR --> B["browser 작업"]
  V --> V1["typecheck → lint<br/>→ test → build"] --> V2["test:production"]
  B --> B1["test:e2e"] --> B2["스크린샷·실패 자료 업로드"]
```

| 작업 | 단계 | 환경 |
| --- | --- | --- |
| `verify` | `pnpm install --frozen-lockfile` → `pnpm verify` → Chromium 설치 → `pnpm test:production` | Node 22. `NEXT_PUBLIC_SUPABASE_URL=https://dayflow.invalid`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=public-ci-placeholder` |
| `browser` | 설치 → Chromium 설치 → `pnpm test:e2e` (`DAYFLOW_CAPTURE_UI=1`) | 아티팩트 `dashboard-previews`(라이트·다크 스크린샷, 항상), `playwright-failures`(`test-results/`, 실패 시). 보관 7일 |

- `pnpm-lock.yaml` 이 `package.json` 과 맞지 않으면 `--frozen-lockfile` 에서 실패한다. 의존성을 바꾸면 lock 파일도 함께 커밋한다.
- `.github/workflows/supabase-health.yml` 은 테스트가 아니라 예약 실행되는 가용성 점검이다. [운영 대응](runbook.md)을 본다.

## 무엇을 고치면 무엇을 돌리나

| 고친 곳 | 돌릴 것 |
| --- | --- |
| `src/lib/*`, `src/data/*` 의 로직 | `pnpm test` |
| `src/lib/payments/*`, `src/lib/webhooks/*`, `app/api/*` | 서버 테스트 (`tests/server/`) |
| `proxy.ts`, `src/lib/auth/*`, `app/auth/callback/route.ts`, 랜딩 | `tests/auth-flow.test.ts`, `tests/recovery-sdk.test.ts` + `pnpm test:production` |
| 화면·문구·`*.module.css` | `pnpm test` (`ui-styles`·`ui-contrast` 포함) + 관련 `e2e/*.spec.ts` |
| 스키마·`src/data/source/db.types.ts`·`src/data/source/mappers/*` | `pnpm test` + [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md) 해당 항목 |
| 커밋 직전 | `pnpm verify` |

## 관련 문서

- [시작하기](getting-started.md) — 설치, 명령 모음, 커밋 전 게이트
- [아키텍처](architecture.md) — 데이터 소스·저장소 구조
- [기능별 가이드](features.md), [프론트 규칙](frontend.md), [DB](database.md)
- [운영 대응](runbook.md)
- [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md) — 실환경 수동 검증
- [supabase/checks/README.md](../../supabase/checks/README.md) — 배포 전 DB 구조 확인
