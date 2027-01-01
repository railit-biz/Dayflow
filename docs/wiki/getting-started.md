# 시작하기

[← 위키 홈](README.md)

저장소를 처음 받은 개발자가 30분 안에 앱을 띄우고, 커밋 전에 무엇을 돌려야 하는지 아는 데 필요한 것만 모았다. 첫날 이 페이지를 위에서부터 따라 하면 된다.

## 어떻게 띄울까

```mermaid
flowchart TD
  A["corepack enable → pnpm install"] --> B{{"실제 로그인·저장이<br/>필요한가?"}}
  B -- "아니오" --> C["pnpm dev:demo<br/>시드 데이터, 로그인 없음"]
  B -- "예" --> D[".env 에 개발 Supabase 값 입력"]
  D --> E["pnpm dev"]
  C --> F["localhost:3000<br/>다른 포트는 로그인 후 튕긴다"]
  E --> F
```

## 1. 준비물

| 항목 | 값 | 근거 |
| --- | --- | --- |
| Node | 22 (CI 와 같은 버전). `engines` 필드와 `.nvmrc` 는 없다 | `.github/workflows/verify.yml` 의 `node-version: 22` |
| pnpm | `pnpm@10.28.1`. corepack 으로 켠다. npm·yarn 은 쓰지 않는다 | `package.json` 의 `packageManager` |
| Chromium | 브라우저 테스트를 돌릴 때만 필요하다 | `playwright.config.ts` |

```sh
corepack enable          # pnpm 을 PATH 에 올린다. pnpm verify 가 내부에서 pnpm 을 다시 부르므로 필수
pnpm install
pnpm exec playwright install chromium   # e2e 를 돌릴 때만
```

- `pnpm-workspace.yaml` 의 `allowBuilds` 가 `sharp`, `unrs-resolver` 의 설치 스크립트만 허용한다. `package.json` 의 `pnpm.onlyBuiltDependencies` 에도 같은 두 패키지가 있다. 새 의존성이 빌드 스크립트를 요구하면 두 곳 모두에 추가한다.
- `.npmrc` 는 `auto-install-peers=true`, `strict-peer-dependencies=false`, `shamefully-hoist=false` 다.

## 2. 5분 안에 화면 보기: `pnpm dev:demo`

```sh
pnpm dev:demo
# http://localhost:3000/dashboard
```

`package.json` 의 `dev:demo` 는 다음 값을 비우거나 채운 뒤 `pnpm dev` 를 실행한다.

| 변수 | 값 |
| --- | --- |
| `NEXT_PUBLIC_DAYFLOW_DEMO` | `1` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 빈 값 |
| `NEXT_PUBLIC_SENTRY_DSN` | 빈 값 |

- 셸에서 빈 값으로 지정한 변수는 `.env` 값으로 덮이지 않는다. 그래서 `.env` 에 실제 키가 있어도 데모는 Supabase 에 붙지 않는다.
- `src/store/dataMode.ts` 가 `NODE_ENV=development` + `NEXT_PUBLIC_DAYFLOW_DEMO=1` + Supabase 키 두 개가 비어 있을 때만 `mock` 모드로 시작한다. `mock` 모드는 로그인 없이 대시보드에 들어간다(`app/dashboard/layout.tsx` 의 인증 게이트).
- 시드 데이터는 `src/data/*.ts` 의 `*_SEEDS` 이고, 날짜는 "오늘" 기준으로 만든다(`src/data/seed-clock.ts`). 데이터는 메모리에만 있어 새로고침하면 시드로 돌아간다.
- 상단 `DemoBanner`(`src/components/DemoBanner.tsx`)의 "시작하기"를 누르면 `live` 모드로 바뀌어 로그인 화면으로 간다.

## 3. 실제 Supabase 에 붙이기: `pnpm dev`

```sh
cp .env.example .env     # 이미 있으면 필요한 값만 고친다
pnpm dev                 # http://localhost:3000
```

`.env` 에는 **개발** Supabase 프로젝트 값을 넣는다. 운영 키, 특히 `SUPABASE_SERVICE_ROLE_KEY` 는 로컬에 두지 않는다. 값은 Supabase 대시보드의 프로젝트 Settings → API 에서 가져온다(`.env.example` 주석). 개발 프로젝트를 새로 만드는 절차는 [docs/dev-environment.md](../dev-environment.md) 에 있다.

| 변수 | 로컬에서 | 비우면 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **필수** (실제 인증·저장을 쓸 때) | 4절의 모의 로그인·임시 저장소 |
| `DAYFLOW_PASSWORD_RECOVERY_SECRET` | 재설정 메일을 시험할 때 | `SUPABASE_SERVICE_ROLE_KEY` 로 대체. 둘 다 없으면 재설정 불가(`src/lib/auth/recovery.ts`) |
| `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_ENV` | 비워 둔다 | 사이트 주소 `http://localhost:3000`, 앱 환경 `development` |
| `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | 선택 | Sentry 완전 비활성 |
| `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_TOSS_CLIENT_KEY`, `TOSS_SECRET_KEY` | 결제를 시험할 때만. 토스는 테스트 키(`test_`)만 | `/api/billing/*` 501, 화면은 "결제 준비 중" |
| `PORTONE_STORE_ID`, `PORTONE_CHANNEL_KEY`, `PORTONE_API_SECRET`, `PORTONE_WEBHOOK_SECRET`, `PORTONE_TEST=1` | 카카오페이 결제를 시험할 때만. 테스트 채널만 | 토스를 쓴다. 앞의 네 개 중 일부만 비우면 결제를 닫는다 |
| `CRON_SECRET`, `TOSS_WEBHOOK_SECRET` | 청구 작업·웹훅을 시험할 때만 | 503 |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | 넣지 않는다 (레거시 대체값) | 영향 없음 |

- `.env.example` 에 없지만 코드가 읽는 값: 토스 키 세 개(`NEXT_PUBLIC_TOSS_CLIENT_KEY`, `TOSS_SECRET_KEY`, `TOSS_WEBHOOK_SECRET`. 포트원으로 바꾸면서 뺐고 코드는 아직 남아 있다), `NEXT_PUBLIC_DAYFLOW_DEMO`(`dev:demo` 가 넣음), `NEXT_PUBLIC_APP_VERSION`(`next.config.ts` 가 `package.json` 버전으로 넣음).
- 변수 전체 표와 환경별 값은 [환경과 배포](environments.md)에 있다.

### 포트는 3000 만 쓴다

- Google 로그인·가입 확인·재설정 메일은 지금 브라우저 주소의 origin 에 `/auth/callback` 을 붙인 곳으로 돌아온다(`src/lib/auth/flow.ts` 의 `authCallbackUrl`).
- Supabase Auth 의 Redirect URLs 에는 로컬 주소로 `http://localhost:3000/**` 만 등록돼 있다([docs/dev-environment.md](../dev-environment.md) 2.2절). 목록에 없는 주소는 Supabase 가 Site URL(개발 서버)로 보낸다.
- 그래서 3001 같은 포트로 띄우면 로그인 뒤 개발 서버로 튕긴다. `src/lib/site-url.ts` 의 `LOCAL_SITE_URL` 도 같은 이유로 3000 에 고정돼 있다.
- 3000 이 이미 쓰이고 있으면 다른 포트로 뜰 수 있다. 터미널에 찍힌 주소를 확인하고, 3000 을 쓰는 프로세스를 먼저 끈다.
- `pnpm dev`·`pnpm start` 는 `NODE_OPTIONS=--max-http-header-size=32768` 을 붙인다. Supabase auth 쿠키가 커져도 요청 헤더 한도에 걸리지 않게 하려는 설정이다. `next dev` 를 직접 실행할 때도 이 값을 붙인다.

## 4. Supabase 키가 비어 있으면

| 실행 방식 | 인증 | 데이터 |
| --- | --- | --- |
| `pnpm dev:demo` | 로그인 없이 통과 (`mock` 모드) | 시드 데이터. 새로고침하면 시드로 복원 |
| `pnpm dev` + 키 비움 | 모의 로그인. 폼 검사만 통과하면 어떤 이메일·비밀번호든 `mock-user` 로 로그인되고 localStorage `dayflow.auth.mock` 에 남는다 | 빈 메모리 저장소. 새로고침하면 입력이 사라진다 |
| 운영 빌드(`next build`·`next start`, Vercel) + 키 비움 | 모의 로그인은 된다 | 저장소 초기화가 `Supabase client is unavailable` 로 실패하고 "데이터를 불러오지 못했어요" 재시도 화면이 뜬다 |

- 근거: `src/lib/supabase/index.ts` 의 `isSupabaseConfigured`, `src/data/auth.ts` 의 mock 분기, `src/data/source/index.ts` 의 `createDataSourceController(...)` 호출부, `app/dashboard/layout.tsx` 의 오류 화면.
- `proxy.ts` 는 키가 없으면 모든 요청을 그대로 통과시킨다. `/dashboard` 접근 보호는 클라이언트 인증 게이트만 남는다.
- 플랜 조회는 네트워크 없이 `free` 로 본다(`src/data/plan/useUserPlan.ts`).
- 키가 있는데 Supabase 에 연결하지 못하는 경우는 [운영 대응](runbook.md)을 본다.

## 5. 명령 모음

`package.json` 의 `scripts` 전체다.

| 명령 | 하는 일 |
| --- | --- |
| `pnpm dev` | `next dev` (헤더 한도 32KB). 포트 3000 |
| `pnpm dev:demo` | Supabase·Sentry 값을 비우고 시드 데이터로 `pnpm dev` |
| `pnpm build` | `next build`. 타입 오류가 있으면 실패한다(`next.config.ts` 의 `ignoreBuildErrors: false`) |
| `pnpm start` | `next start` (헤더 한도 32KB). 먼저 `pnpm build` 가 필요하다 |
| `pnpm lint` | `eslint . --ext .js,.jsx,.ts,.tsx --max-warnings 0`. 경고 하나도 실패다 |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | 단위 테스트(`tests/*.test.ts`) 다음 서버 테스트(`tests/server/*.test.ts`, `--conditions react-server`) |
| `pnpm test:e2e` | Playwright. 데모 모드 dev 서버를 3210 포트에 띄워 `e2e/` 실행 |
| `pnpm test:production` | Playwright. 직전 빌드를 `next start` 로 3211 포트에 띄워 `tests/production/` 실행 |
| `pnpm verify` | `typecheck && lint && test && build` |
| `pnpm test:db` | 임시 Postgres 에 마이그레이션을 모두 적용하고 `tests/db/` 를 실행. Postgres 서버(`initdb`·`postgres`)와 `psql` 이 필요하다 |
| `pnpm billing:refund` | 운영자 환불 명령. 기본은 미리 보기다([결제](billing.md#운영자-명령)) |

테스트 명령의 자세한 동작은 [테스트](testing.md)에 있다.

## 6. 커밋 전 게이트: `pnpm verify`

```mermaid
flowchart LR
  A["typecheck"] --> B["lint<br/>경고도 실패"] --> C["test"] --> D["build"] --> E["커밋"] --> F["푸시: CI 가 e2e 까지"]
```

- `typecheck → lint → test → build` 순서로 돌고, 하나라도 실패하면 거기서 멈춘다.
- git hook 으로 강제하지 않는다(husky 같은 도구가 없다). 커밋 전에 직접 돌린다.
- 푸시하거나 PR 을 열면 CI(`.github/workflows/verify.yml`)가 같은 `pnpm verify` 와 함께 `test:production`, `test:e2e`, `e2e/live` 를 돌린다.
- 빌드 단계는 Google Fonts 에 접속한다(`app/layout.tsx` 가 `next/font/google` 으로 `Gaegu`, `JetBrains_Mono` 를 불러온다). 오프라인이면 `pnpm typecheck`, `pnpm lint`, `pnpm test` 만 돌린다.
- 자주 걸리는 규칙
  - `--max-warnings 0` 이라 jsx-a11y 경고도 실패다.
  - `@ts-nocheck`, `@ts-ignore` 는 ESLint 가 막는다. 꼭 필요하면 사유를 적은 `@ts-expect-error` 를 쓴다(`.eslintrc.cjs`).
  - `supabase/functions` 는 `tsconfig.json` 과 `.eslintrc.cjs` 에서 빠져 있다. Edge Function 을 고쳐도 `pnpm verify` 는 검사하지 않는다.

## 7. 브랜치와 커밋

```mermaid
flowchart LR
  F["feature/이름/기능<br/>fix/이름/기능"] -->|병합| D["develop<br/>개발 서버"]
  D -->|확인 후 병합| M["main<br/>운영"]
  H["hotfix/이름/기능<br/>main 에서 딴다"] --> M
  M -.->|핫픽스 후 병합| D
```

- 기능 브랜치는 `develop` 에서 딴다. `develop` 푸시는 개발 서버, `main` 푸시는 운영에 배포된다. 핫픽스 외에는 `main` 에 직접 커밋하지 않는다. 절차는 [docs/dev-environment.md](../dev-environment.md) 4절.
- 커밋 메시지: Conventional Commits 접두사는 영어, 본문은 한국어(`CLAUDE.md` 의 Commit message convention).

  ```
  fix(mobile): 할 일이 7개 이상일 때 추가할 수 없던 제한 제거
  feat(env): 개발 서버를 위한 환경 구분과 새 Supabase 프로젝트 구축 절차
  ```

- 작업 단위마다 `pnpm verify` 결과를 확인하고 관련 파일만 묶어 커밋한다. AI 도구가 붙이는 attribution 풋터는 넣지 않는다.
- 스키마를 바꾸는 커밋은 마이그레이션과 `src/data/source/db.types.ts` 를 같이 고친다. 순서는 [DB](database.md).

## 8. 저장소 지도

| 폴더 | 내용 |
| --- | --- |
| `app/` | Next.js App Router 라우트. 랜딩, `(auth)/`, `auth/callback/`, `api/`(billing·cron·webhooks), `dashboard/`, `tools/`, `terms/`, `privacy/` |
| `src/` | 화면과 로직. `screens/`(화면), `components/`(공용 UI), `data/`(저장소·도메인 훅), `lib/`(인증·결제·날짜 등 도우미), `hooks/`, `store/`(Zustand), `server/`, `styles/` |
| `supabase/` | `migrations/`(스키마 변경), `bootstrap/`(빈 프로젝트용 기본 스키마), `checks/`(배포 전 구조 확인 SQL), `functions/delete-account/`(Edge Function) |
| `tests/` | `node:test` 단위 테스트, `server/`(서버 전용 모듈 테스트), `db/`(SQL 테스트), `production/`(운영 빌드 스모크) |
| `e2e/` | Playwright 브라우저 테스트(데모 모드). `live/` 는 가짜 서버로 로그인·저장·결제를 확인한다 |
| `scripts/` | `refund.ts`(운영자 환불), `test-db.sh`(DB 테스트) |
| `docs/` | 설계·런북·스펙 문서. 이 위키는 `docs/wiki/` |
| `.github/` | `workflows/verify.yml`(푸시·PR 검사), `workflows/supabase-health.yml`(Supabase 가용성 점검) |
| `.claude/` | Claude Code 서브에이전트 정의(`agents/`) |
| `.vscode/` | 워크스페이스 TypeScript 를 쓰게 하는 설정 |

루트의 주요 파일

| 파일 | 내용 |
| --- | --- |
| `proxy.ts` | `/`, `/dashboard/*` 진입 전 세션 갱신·로그인 리다이렉트 (Next 16 의 middleware) |
| `instrumentation.ts`, `instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts` | Sentry 초기화 |
| `next.config.ts` | 앱 버전 주입, 보안 헤더, DSN 이 있을 때만 Sentry 빌드 래핑 |
| `playwright.config.ts`, `playwright.production.config.ts` | e2e·운영 빌드 스모크 설정 |
| `vercel.json` | `framework: nextjs`, `regions: ["icn1"]`, 매일 청구 작업(`crons`) |
| `.env.example` | 환경 변수 목록. 비밀 값은 비어 있다 |
| `CLAUDE.md` | 작업 규칙 요약. 경로 별칭 `@/*` → `src/*` 는 `tsconfig.json` 에 있다 |

## 관련 문서

- [환경과 배포](environments.md) — 환경 변수 전체, 운영·개발 구분
- [결제](billing.md) — 구독, 청구, 환불
- [테스트](testing.md) — 테스트 계층과 작성법
- [운영 대응](runbook.md) — 로그인·연결·결제 문제 대응
- [아키텍처](architecture.md), [프론트 규칙](frontend.md), [DB](database.md), [기능별 가이드](features.md)
- [docs/dev-environment.md](../dev-environment.md) — 개발 서버·Supabase 개발 프로젝트 구축 런북
- [docs/redesign-2026-12.md](../redesign-2026-12.md) — UI 스펙
