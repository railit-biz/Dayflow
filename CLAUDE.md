# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Stack snapshot (2026-12-29)

**Next.js 16 (App Router, Turbopack 기본) + React 19 + TypeScript + Supabase (`@supabase/ssr`) + TanStack Query + Zustand + CSS Modules.** 메모 에디터는 TipTap(+tiptap-markdown), tools 페이지는 react-easy-crop / pdf-lib. 결제는 포트원 V2 + 카카오페이 정기결제다(예전 토스 구독·결제 기록은 DB 에 남아 있어 구분만 한다). 배포는 같은 저장소에 연결한 Vercel 프로젝트 두 개 (`vercel.json`, region icn1) — `main` 푸시가 운영 배포(`https://www.dayflow.cloud`), `develop` 푸시가 개발 서버 배포(`https://dev.dayflow.cloud`), 그 외 브랜치는 Preview. Supabase 도 운영·개발 프로젝트가 따로다. 설정·흐름은 **`docs/dev-environment.md`**.

UI 는 2026-12 "Paper 2.0" 리디자인 기준이다. 토큰·공용 컴포넌트·화면별 규칙은 **`docs/redesign-2026-12.md` 가 단일 스펙**이다.

**개발 위키는 `docs/wiki/README.md`** 에서 시작한다(서비스 한눈에(`overview.md`)·시작하기·아키텍처·기능별 가이드·프론트 규칙·DB·환경과 배포·테스트·운영 대응). 이 파일은 지켜야 할 규칙의 요약이고, 설명·코드 위치는 위키에 있다. 코드를 바꿔 위키 내용이 달라지면 같은 커밋에서 위키도 고친다.

## Commands

> 패키지 매니저는 **pnpm 10** (corepack 으로 활성화). `package.json` 의 `packageManager` 필드가 진실. npm/yarn 사용 금지.

- `pnpm dev` — Next.js dev server (기본 포트 3000). `NODE_OPTIONS=--max-http-header-size=32768` (Supabase 대용량 auth 쿠키 대비).
- `pnpm build` — `next build`. Type errors fail the build.
- `pnpm start` — production 서버.
- `pnpm typecheck` — `tsc --noEmit`.
- `pnpm lint` — `eslint . --ext .js,.jsx,.ts,.tsx --max-warnings 0`.
- `pnpm verify` — typecheck + lint + test + build 일괄 실행. **커밋 전 게이트로 이걸 돌릴 것.** (스크립트가 `pnpm` 을 직접 부르므로 `corepack enable` 로 pnpm 이 PATH 에 있어야 한다.)
- `pnpm test:db` — 임시 Postgres 에 마이그레이션 전부 적용 + `tests/db/*.test.sql`. Postgres 서버(`initdb`·`postgres`)와 `psql` 필요. 원격 DB 에 붙지 않는다.
- `pnpm billing:refund` — Pro 환불. 기본은 미리 보기, `--execute` 를 적어야 실제로 취소한다. 사용자가 시킬 때만 실행한다.

- `pnpm test` — Node 내장 테스트 러너와 tsx로 회귀 테스트를 실행한다.
- 로그인·저장·결제 화면 테스트는 `pnpm exec playwright test --config e2e/live/playwright.config.ts` (가짜 Supabase·포트원, `.next` 를 다시 빌드). CI 는 푸시마다 verify·e2e·live 를 돌린다.
- `pnpm dev:demo` — 로컬 설정 파일을 유지하면서 Supabase 연결 없이 데모 데이터로 개발 서버를 띄운다.

Path alias `@/*` → `src/*`. `app/`, `proxy.ts` 는 레포 루트에 위치.

## Environment

`.env` (`.env.example` 참고):

- 필수: `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`. (`VITE_SUPABASE_*` 는 `src/lib/supabase/index.ts` 만 읽는 레거시 fallback. 새 코드에서 쓰지 않는다.)
- 결제: `PORTONE_STORE_ID` / `PORTONE_CHANNEL_KEY` / `PORTONE_API_SECRET` / `PORTONE_WEBHOOK_SECRET` (모두 서버 전용, 일부만 있으면 결제를 닫음), 테스트 채널용 `PORTONE_TEST=1`, `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` (클라 노출 금지). 비우면 `/api/billing/*` 은 501, 웹훅은 503.
- 구글 캘린더: `GOOGLE_CALENDAR_CLIENT_ID` / `GOOGLE_CALENDAR_CLIENT_SECRET` / `GOOGLE_CALENDAR_TOKEN_KEY` (서버 전용). 하나라도 비면 API 501, 화면은 "준비중".
- 선택: `NEXT_PUBLIC_SITE_URL` (비우면 운영 Production 배포는 `https://www.dayflow.cloud`, 개발 환경은 Vercel 배포 URL → `http://localhost:3000`. `src/lib/site-url.ts`), `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_*`, `NEXT_PUBLIC_APP_VERSION`.
- `NEXT_PUBLIC_APP_ENV` — `production | development`. 개발 Vercel 프로젝트(Production·Preview)에만 `development`, 운영 프로젝트와 로컬은 비운다(로컬 `next dev` 는 자동 `development`). 개발 서버도 `develop` 이 그 프로젝트의 Production 브랜치라 **`VERCEL_ENV` 가 `production` 이다 — 운영·개발 분기에 `VERCEL_ENV` 를 쓰지 말고 `src/lib/app-env.ts` 의 `isProductionAppEnv()` 를 쓴다.** development 면 robots·sitemap 차단 + noindex, 탭 제목 `[개발] `, Sentry environment `development`. 빌드 시 고정되므로 바꾸면 재배포.
- `NEXT_PUBLIC_SHOW_TWEAKS=1` — production 빌드에서도 Tweaks 패널(데모 데이터 전환)을 띄운다. QA·미리보기 빌드용.

로컬에서는 **개발** Supabase 프로젝트 값과 결제사 테스트 키만 쓴다. `.env` 에 운영 값이 남아 있을 수 있으니, 스크립트를 돌리기 전에 `.env.local`(우선 적용)이 개발 값인지 확인한다. dev 서버는 3000 포트로만 — 다른 포트는 Redirect URLs 에 없어 로그인 후 Site URL 로 튕긴다.

브랜치 흐름: `feature/…` → `develop`(dev.dayflow.cloud 확인) → `main`(운영). 핫픽스는 `main` 에서 `hotfix/sangheon/<이름>` → `main` → `main` 을 `develop` 에 병합.

시드 데이터로 화면을 확인할 때는 `pnpm dev:demo`를 쓴다. 일반 `pnpm dev`에서 Supabase 키가 비어 있으면 모의 로그인 후 빈 임시 저장소를 사용한다. 실 연동 중 초기화가 실패하면 재시도 화면을 표시한다.

## Architecture

### 라우트 (Next App Router)

```
app/
├ layout.tsx           — 루트(html/body, fonts, Providers, 글로벌 CSS import)
├ page.tsx             — 랜딩 (로그인 사용자는 proxy 가 /dashboard 로 보냄. 데모 모드 전환만 클라에서 처리)
├ (auth)/
│  ├ login/ signup/ forgot/ reset-password/ page.tsx   (+ _actions.ts)
│  └ onboarding/page.tsx — /dashboard 로 redirect (온보딩 화면은 없앰)
├ auth/callback/route.ts — Supabase 콜백. code(PKCE)·token_hash 교환 → 내부 경로 next 로 redirect.
│                          token_hash 링크는 (auth)/auth/confirm 에서 버튼을 눌러야 교환한다.
│                          실패하면 사유 코드를 붙여 /forgot 또는 /login 으로.
├ api/
│  ├ billing/          — 구독 상태·가입(prepare→confirm)·결제 수단 변경(card/)·해지(cancel)·결제 내역(payments)
│  ├ google-calendar/  — 구글 캘린더 읽기 연동: 상태·연결·일정·끊기 (docs/wiki/google-calendar.md)
│  ├ cron/billing/     — 매일 청구·만료 (Vercel Cron, CRON_SECRET)
│  └ webhooks/portone/ — 승인·취소 반영 (서명 검증 + 결제사 재조회)
├ tools/ crop/ pdf/     — 로그인 없이 쓰는 무료 도구 (로그인하면 공개 머리줄 대신 사이드바)
├ m/[token]/            — 로그인 없이 읽는 공유 메모 (note_shares, 읽기 전용)
├ guide/[token]/        — 비밀 링크로 여는 서비스 문서 (docs/wiki/overview.md)
├ terms/ privacy/       — 약관·개인정보처리방침 (값은 src/lib/legal.ts)
├ dashboard/
│  ├ layout.tsx        — 인증 확인 → PC 셸(AppFrame+Sidebar) 또는 MobileApp. 모달·검색·Tweaks 마운트
│  ├ page.tsx          — 홈의 HomeClient 진입점
│  ├ txns/ calendar/ memo/ subs/ : page.tsx 에서 *Client.tsx 를 내보낸다
│  │                     거래는 PC·모바일 모두 ?tab= 으로 나뉜다 (analysis·budget·goals·auto, 없으면 내역)
│  ├ ledger/           — /dashboard/txns 로 redirect (가계부·거래내역 통합)
│  ├ settings/         — 단일 라우트, 9개 섹션을 탭으로 전환
│  └ salary/ loan/ — 계산기 (클라 전용). cash/ 는 loan 과 같은 화면(옛 경로)
├ manifest.ts robots.ts sitemap.ts icon.tsx apple-icon.tsx icons/*
└ (레포 루트) proxy.ts — `/` 와 `/dashboard/*` 만 대상
```

### 화면 구성 (`src/screens/`)

화면마다 **계산(순수 함수 `*.ts`) · 상태와 저장(훅 `use*.ts`) · 그리기(props 만 받는 `*.tsx`)** 로 나누고, `*Page`·탭 파일은 조립만 한다. 규칙은 아래 컨벤션.

- `landing/LandingPage.tsx`는 서버 컴포넌트다. 메뉴는 `LandingNav`, 체험 영역은 `InteractiveDemo`, 로그인·데모 이동은 `LandingRedirect`에서 처리한다. 나머지 구역은 `Features`·`Gallery`·`Faq`·`LandingFooter`, 예시 금액은 `sample.ts` 에만 둔다.
- `auth/` — `PcLogin`/`MobileLogin`, `PcSignup`/`MobileSignup`, `PcForgot`/`MobileForgot`(`mode="request" | "reset"`), 공유 내용 `LoginForm`·`SignupForm`·`SignupSent`·`RecoveryRequest`·`RecoveryReset`, 조각 `AuthParts`·`AuthField`·`PasswordField`·`GoogleStart`·`AgreeCheck`, 계산 `authForm.ts`, 훅 입구 `useAuthForms`, `authRoute`
- `home/` — `HomePage`(값 `useHomeData`, 배치 `useHomeLayout`), `HomeGrid`+`homeCells.ts`(줄 나누기), `BudgetHero`, `Upcoming`, `RecentTxns`, `Checklist`, `StickyNotes.tsx`의 `DeskBoard`, PC·모바일이 공유하는 `DailyLogCard.tsx`·`PinnedInfoCard.tsx` 및 `BoardPanel.tsx`, `MiniCalendar`, `FocusTimer`, `timers/*`. 위젯 편집은 PC `WidgetEditor`(상단 버튼 + 모달), 모바일 `HomeWidgets`
- `txns/` — `TxnsPage`(상태는 `useTxnsPage`), 탭 정의와 주소 `txnTabs.ts`. 내역 `TxnList`·`TxnDetail`, 분석 `TxnsAnalysis`, 나머지 탭 `tabs/{BudgetTab,GoalsTab,AutoTab}`, 가져오기 `TransactionImport`+`Import*`
- `ledger/` — `TxnModal` = `TxnModalQuick`(한 줄) + `TxnModalForm`
- `calendar/` — `CalendarPage` → `CalendarView`(`MonthCard`·`DayCard`), `EventModal` = `EventQuick` + `EventForm`
  - 두 모달 모두 "한 줄 입력 + 폼 하나(추가·수정 공용)" 구조. 폼 뼈대는 `src/components/ModalForm.module.css` 공용.
- `memo/` — `MemoPage`(선택·저장은 `useMemoPage`), `MemoFolders`, `MemoListPane`(목록), `MemoQuickSearch`(빠른 검색), `memoSearch.ts`(필터와 순위), `MemoEditor` → `RichTextEditor`(PC·모바일 공용, 저장은 `useMemoEditing`)
- `subs/` — `SubsPage` → `SubsView`(`SubsOverview`·`SubsTable`), 계산 `subsModel.ts`, `SubFormModal` → `SubFormDialog`(추가·수정 공용)
- `settings/` — `SettingsPage` + `SettingsNav` + `sections/*`. 섹션 목록은 `settingsSections.ts`. 저장 로직이 없는 항목은 `comingSoonItems.ts` 에 적고 `ComingSoonCard` 가 누를 수 없는 "준비중" 목록으로 보여 준다.
- `salary/`(계산 `salary.ts`), `loan/`(계산 `calculator.ts`), `tools/`(틀 판정 `toolShell.ts`)
- `mobile/` — `MobileApp`(탭 홈/거래/＋/캘린더/메모), 거래 탭의 다섯 보기 `tabs/ledger/*`(칩 `ChipNav`, 주소 `useLedgerView`), `useMobileNavigation`(경로·방문 기록), `sheets/MobileSheets`(시트 대상과 열림 상태), `tabs/*`, `sheets/*`(공용 `Sheet`·`useSheet`·`useSheetAction`), `screens/*`, `shared/*`. 내 메뉴에서 구독·테마·월급일·계산기(PC 화면 재사용)·프로필(계정 삭제 포함)로 들어간다.

공용: `src/components/ui/`(Button, IconButton, TextLink, Segmented, SegmentedNav, Chip, Switch, Checkbox, Field, Card, PageHeader, Notice, Amount, Badge, ProgressBar, StackedBar, RowList·Row, KeyValueList, Table, Avatar, Dot, Marker, DoneMark, EmptyState), `Shell.tsx`(AppFrame/Sidebar/Topbar/Loading 을 모아 내보냄), `Brand.tsx`, `Paper.tsx`, `ConfirmActions.tsx`, `Modal.tsx`, `ModalActions.tsx`, `Icon.tsx`, `SearchOverlay/`, `billing/`(PlanComparison·PlanPicker·BillingStatus·PaymentHistory).

### 데이터 레이어 (3-tier)

```
DataSource (mock | supabase) → Repository.store → useSyncExternalStore → useXxx() → component
```

- 대시보드 레이아웃에서 인증과 클라이언트 저장소 초기화를 마친 뒤 화면을 마운트한다. PC와 모바일이 같은 저장소 스냅샷을 구독한다.
- `src/server/keys.ts` 의 플랜 캐시 키는 플랜 조회와 결제 복귀 확인에서 공유한다.
- 클라: `src/data/` — `store.ts`(불변 스냅샷 store), `source/{types,mock,supabase,index}.ts`, `source/mappers/*`(row ↔ 도메인), `useRepositoryQuery.ts`, 도메인 훅 파일들.
- 도메인 훅은 `upsert` / `remove` 를 돌려준다. **폼·모달의 저장·삭제 버튼은 반드시 이 둘로 끝나야 한다** (`onClose` 만 부르면 입력이 사라진다). 예외: `useDailyLog` 는 `setOneLine`·`setMood` 를 돌려주고 날짜를 id 로 쓴다.
- `ledger_rules`·`category_rules`·`savings_goals` 는 DataSource 를 거치지 않고 `LedgerProvider`·`useCategoryRules`·`useSavingsGoals` 가 Supabase 를 직접 부른다(데모는 메모리).

**데이터 규칙 (어기면 실데이터에서만 깨진다):**

- **새 항목을 만들 때 `id` 를 보내지 않는다.** id 는 저장소가 정한다(Supabase 는 uuid, mock 은 `Date.now()` 기반 문자열). `id: Date.now()` 로 만들면 저장된 행과 id 가 달라진다. 만든 직후 그 항목을 열어야 하면 `const saved = await upsert(draft)` 의 `saved.id` 를 쓴다.
- 수정은 `upsert({ ...기존, ...변경 })`.
- DB 에 없는 상태·필드를 UI 에 두지 않는다. 예: 구독 상태는 `active | paused` 뿐(해지 = 삭제), 구독 색은 카테고리를 따라감, 거래의 결제수단은 저장되지 않아 화면에도 없음. 구독 합계는 어디서나 `monthlyTotal()`(연 결제 ÷ 12) 하나를 쓴다.
- 구독 결제일: `day` 는 일(1~31). 연 결제의 결제 월은 `next`("MM.DD")에 담는다. 표기는 `formatBillingRule(sub)`, 카테고리는 `SUB_CATEGORY_OPTIONS` (`src/data/subscriptions.ts`).
- `googleUrl` 이 있는 일정은 구글에서 읽은 것이다. 저장하거나 수정창에 넘기지 않고 그 주소를 연다.
- 반복 일정은 `src/lib/event-occurrences.ts` 로 펼쳐서 그린다. 월급일은 `src/lib/payday.ts` + `inferPayday`.

### 인증 / 보호

- `proxy.ts` — `/dashboard/*` 진입 전 세션 갱신 + 미인증 시 `/login?next=...`. `/` 는 세션 쿠키가 있는 요청만 검사해 로그인 사용자를 `/dashboard` 로 보낸다(쿠키 없으면 Supabase 호출 없이 통과). env 미설정 시 통과.
- 클라: `useAuth()` — status `'unknown' | 'authed' | 'guest'`.
- Google OAuth·가입 확인 메일·비밀번호 재설정 메일 모두 `/auth/callback` 으로 돌아온다. 재설정은 `next=/reset-password`.
- 탈퇴 함수 `delete-account` 는 비밀번호 계정이면 5분 안의 재확인을 서버에서도 본다. 함수 배포는 수동이다.
- `next` 는 내부 경로만 허용(`src/lib/auth/flow.ts`). Supabase 오류 메시지는 `src/lib/auth/errors.ts` 에서 한국어로 바꾼다.
- Supabase 대시보드의 Site URL / Redirect URLs 에 없는 주소로는 돌아오지 못한다(Site URL 로 떨어짐).

### 플랜 · 결제

- `profiles.plan` (`free | pro`) 은 결제 서버(service_role, `src/lib/payments/plan-sync.ts`)만 바꾼다. `0013_protect_profile_plan.sql` 트리거가 일반 사용자 요청의 변경을 막는다.
- Pro 한도는 클라 상수와 DB 트리거 **두 곳**에 있다. 스티커(무료 3·Pro 12, 0015), 반복 거래·예산(종류별 무료 3, 0016), 자동 분류(무료 5, 0017), 저축 목표(무료 1, 0018). 연간 분석·분류별 지출 비교·홈 위젯 편집 등은 클라에서만 Pro 로 연다. 전체 표는 `docs/wiki/architecture.md` "플랜으로 막힌 기능". 한도를 바꿀 때는 상수와 새 마이그레이션을 함께 낸다.
- 판매 문구에 없는 기능을 적지 않는다.
- `src/lib/payments/pricing.ts` 는 표시 가격이자 실제 청구 금액이다. 바꾸면 기존 구독자의 다음 청구에 바로 적용된다.
- 결제 흐름은 `src/lib/billing/` (상태 `cycle.ts`, 청구 `service.ts`, 환불 반영 `reconcile.ts`). 결과를 모르는 청구를 새 주문으로 다시 보내지 않는다. 정기 청구 직전에 지난 결제의 환불 여부를 확인하고, 결제일 뒤 4일(`GRACE_MS`)이 지나면 Pro 를 끝낸다. 고치면 `tests/server/billing-*.test.ts` 를 돌린다. 설명은 `docs/wiki/billing.md`.

### Tweaks / 데모

- `usePreferences()` (Zustand persist + `profiles.preferences` 동기화) — 다크모드 / 액센트 컬러 / 월급일 / 홈 위젯 배치 등 환경설정.
- 다크 모드는 `body.dark`, 액센트는 CSS 변수 `--yellow`(`--highlight`) 를 런타임에 바꾼다. 대시보드와 로그인한 이미지 도구가 `useBodyTheme` 를 함께 쓴다.
- `<TweaksPanel>` 은 개발용. dev 빌드와 `NEXT_PUBLIC_SHOW_TWEAKS=1` 빌드에서만 마운트.
- `useDataModeStore` — `live | mock`. persist 안 함.

## 스타일

- 토큰은 `src/styles/styles.css` 에 정의: `--paper/--surface/--sunken/--line/--line-strong/--ink/--ink-2/--ink-3/--on-ink/--highlight/--on-highlight/--income/--alert`, 글자 `--text-hero…--text-xs`, 모서리 `--radius-sm/md/lg/pill`, 간격 `--space-1…7`. 옛 이름(`--bg`, `--card`, `--ink-mute`, `--red` …)은 별칭으로 남아 있다.
- 글꼴: Pretendard(패키지의 조각 CSS + `app/fonts.module.css`, `--font-sans`). 글꼴을 통째로 preload 하지 않는다. Gaegu(`--hand`)는 로고(`Brand`)에만(스티커 메모도 본문 글꼴). 숫자는 `tabular-nums`. 실제 고정폭은 `--code`.
- 공용 디자인 토큰은 `styles.css`에서 관리한다. 글로벌 CSS 는 `styles.css` 와 `src/components/Modal.css` 둘뿐이고, 랜딩까지 모든 화면이 CSS 모듈을 쓴다.
- 라이트 화면 안의 어두운 구역은 `data-theme="dark"` 를 붙인다. 일정 색은 `eventColor(event)`(`src/lib/categories.ts`)로 고른다.
- **새 글로벌 클래스 금지.** 컴포넌트 옆 `*.module.css` 를 쓴다. 새 CSS 에 hex 를 직접 쓰지 않고 토큰을 쓴다.
- 화면 머리는 `PageHeader`, 버튼·칩·세그먼트·입력은 `src/components/ui` 를 쓴다. 아이콘은 `Icon`. UI 에 이모지를 아이콘처럼 쓰지 않는다.

## 컨벤션

- 모든 UI 카피는 한국어, **해요체**(`-요`). 기존 문구 톤에 맞춘다.
- 실제로 동작하지 않는 것을 화면에 두지 않는다: 빈 핸들러 버튼, 가짜 수치·후기, 저장 안 되는 입력 금지. 아직 없으면 빼거나 "준비중" 으로 비활성 표시.
- TypeScript: `@ts-nocheck` 추가 금지. 정 필요하면 `@ts-expect-error` + 사유. 신규 코드는 `any` 없이 실 타입.
- **화면은 셋으로 나눈다.** 계산은 순수 함수(`*.ts`), 상태·저장은 훅(`use*.ts`), 그리기는 props 만 받는 컴포넌트. 그리는 컴포넌트에서 저장소 훅·`useAuth`·`fetch` 를 부르지 않고, 오늘 날짜는 인자나 props 로 받는다. PC·모바일이 같은 내용이면 계산과 훅을 함께 쓴다. 두세 줄짜리를 억지로 쪼개지 않는다.
- 상태가 여럿인 컴포넌트(빈 목록·불러오는 중·실패·Pro 잠김·초과)는 `tests/support/render.ts` 의 `render()` 로 상태별 문구와 역할을 확인한다. 컴포넌트보다 먼저 import 하고 역할·이름으로 찾는다. 누르는 흐름은 e2e.
- 예산 상태는 `budgetUsage()`(`src/lib/budget-status.ts`) 하나로 정한다. 85%부터 "거의 다 썼어요", 쓴 돈이 예산 이상이면 "초과". 화면에서 85나 100과 직접 비교하지 않는다. 목록의 짧은 날짜는 `src/lib/day-label.ts`.
- 거래 탭의 이름과 주소는 PC·모바일이 `src/screens/txns/txnTabs.ts` 를 함께 쓴다. 다른 화면에서 이을 때는 `txnTabHref()` 로 만든다.
- 라우트 page.tsx 는 가능한 RSC. 인터랙션 leaf 만 `'use client'`.
- 첫 렌더에서 `window` 를 읽어 분기하지 않는다(hydration 오류). `useMediaQuery` 는 hydration 뒤에 실제 값을 준다. PC·모바일 판정은 `useIsMobileScreen()`(`MOBILE_QUERY`)만 쓴다.
- 새 페이지는 `page.tsx` 에서 `metadata.title` 을 정한다. 대시보드 이름은 `src/lib/page-title.ts`.
- 모바일 시트·새 메모의 뒤로가기는 `useOverlayHistory` 가 한 곳에서 처리한다. 시트에서 `history` 를 직접 만지지 않는다.
- **a11y (jsx-a11y, `--max-warnings 0`)**: 클릭 가능한 요소는 진짜 `<button>` / `<a href>`. 전환이 어려운 div/span 은 `eslint-disable-next-line <규칙> -- <사유>` 로 예외와 사유를 적는다(예: `src/screens/loan/LoanSchedule.tsx`). 모달은 `Modal`(role="dialog") 을 쓴다. `no-autofocus` 는 off — 모달 첫 입력 포커스는 허용.

## Commit message convention

- 작업 단위마다 검증 결과를 확인하고 관련 파일만 묶어 로컬 커밋한다. 푸시와 배포는 별도 요청이 있을 때 진행한다.
- **본문은 한국어.** Conventional Commits 접두사(`feat:`, `fix:`, `chore:`, `refactor:`, `docs:` 등)는 영어. 예: `fix(subs): 구독 수정·삭제가 저장되지 않던 문제 수정`.
- `Co-Authored-By` / `🤖 Generated with` 풋터 추가 안 함 (전역 룰).

## 도메인 ↔ DB 스키마

- **`supabase/migrations/*.sql`** — 스키마 변경은 새 파일로 추가(현재 0003~0027). 원격 적용은 수동(Supabase CLI 또는 SQL Editor. 개발 프로젝트는 CLI 이력이 없어 `db push` 대신 SQL Editor·psql) — 개발 프로젝트에 먼저, 운영은 `main` 배포 전에. 적용 후 `supabase/checks/release.sql` 로 확인.
- `supabase/bootstrap/` — 빈 Supabase 프로젝트(개발 환경 등)용. `0000_base.sql`(0003 이전 객체 재구성) → migrations 전부 순서대로. 운영에는 실행하지 않는다. 절차는 `supabase/bootstrap/README.md`.
- 사용자가 쓰는 글자 열에는 `<표>_<열>_size` 상한을 둔다(0024). `src/data/source/db.types.ts` 는 0027 까지 손으로 맞춰 둔 것이다. 스키마를 바꾸면 같은 커밋에서 함께 고친다. `ledger_rules` 처럼 앱 타입으로 좁혀 손으로 쓴 항목이 있어 `supabase gen types` 로 통째로 바꾸면 그 부분을 되살려야 한다.
- `docs/schema-alignment.md` — 도메인 타입 vs 컬럼 매핑.
- `docs/wiki/database.md` — 테이블 지도·마이그레이션 목록·트리거·RPC·RLS 규칙. 권한 구조·결제 상태·설계 결정은 `docs/supabase-plan.md`.
- `docs/supabase-e2e-checklist.md` — Supabase·결제 수동 점검표.
- `docs/redesign-2026-12.md` — UI 스펙(토큰·공용 컴포넌트·화면별 규칙·진행 상황).
- `docs/monetization-plan.md` — 가격·무료와 Pro 의 경계·남은 일.
