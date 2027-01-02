# 아키텍처

[← 위키 홈](README.md)

전체를 그림으로 먼저 보려면 [서비스 한눈에](overview.md)가 빠르다. 여기서는 요청이 들어와 화면이 그려지고 데이터가 저장되기까지의 큰 그림이다. 코드를 처음 열기 전, 또는 "이건 어느 층에서 고쳐야 하나" 싶을 때 읽는다.

## 한눈에

| 층 | 위치 | 하는 일 |
| --- | --- | --- |
| Proxy | `proxy.ts` | `/`, `/dashboard/*` 진입 전 세션 확인·리다이렉트 (Next 16 proxy, 기본 Node.js 런타임) |
| 라우트 | `app/` | URL ↔ 화면 연결. 대부분 얇은 진입점 |
| 대시보드 셸 | `app/dashboard/layout.tsx` | 인증 게이트, 데이터 저장소 초기화, PC 셸 또는 `MobileApp` 선택 |
| 화면 | `src/screens/` | 실제 UI. PC 화면과 모바일 화면(`src/screens/mobile/`) |
| 공용 UI | `src/components/` | `ui/`(Button 등), `Modal`, `Shell`, `Brand`, `Icon`, `SearchOverlay`, `billing/` |
| 데이터 | `src/data/` | DataSource(mock·Supabase) → store → 도메인 훅 |
| 전역 UI 상태 | `src/store/` | Zustand: 모달·검색·데이터 모드·환경설정 |
| 서버 코드 | `app/api/`, `app/auth/callback/`, `src/lib/billing/`, `src/lib/payments/`, `src/lib/auth/` | 자동결제, 청구 작업, 포트원 웹훅, 인증 콜백, 비밀번호 재설정 |

## 요청 흐름

**① `proxy.ts` 가 먼저 거른다**

```mermaid
flowchart LR
  R["브라우저 요청"] --> P{{"proxy.ts"}}
  P -- "/ 이고 로그인됨" --> D["/dashboard 로 이동"]
  P -- "/dashboard 이고 비로그인" --> L["/login 으로 이동"]
  P -- "그 밖" --> A["app/ 라우트"]
```

**② 대시보드는 레이아웃이 무엇을 그릴지 정한다**

```mermaid
flowchart LR
  A["dashboard/layout.tsx"] --> B{{"상태는?"}}
  B -- "확인·준비 중" --> S["LoadingScreen"]
  B -- "guest + live" --> L["/login 으로 이동"]
  B -- "좁은 창 · 가로로 돌린 폰<br/>또는 forceMobile" --> M["MobileApp<br/>URL 로 탭 결정"]
  B -- "넓은 화면" --> PC["AppFrame + Sidebar<br/>+ page.tsx"]
```

<details>
<summary>단계별 설명</summary>

1. **`proxy.ts`** — `config.matcher` 가 `/` 와 `/dashboard/*` 만 고르므로 `/login`, `/tools/*`, `/api/*` 는 거치지 않는다. 앱 안에서 메뉴를 옮기거나 미리 받는 요청(`rsc` 헤더)도 뺀다. 매번 Supabase 를 기다리면 메뉴가 늦게 바뀌고, 화면 파일에는 개인 정보가 없다.
   - Supabase env(`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`)가 없으면 모두 통과시킨다.
   - `/` 에 `code`·`token_hash`·`error`·`error_code` 쿼리가 붙어 오면 `/auth/callback` 으로 넘긴다(Supabase 가 사이트 루트로 돌려보낸 경우).
   - `/` 는 세션 쿠키(`sb-…-auth-token`)가 있을 때만 `getUser()` 를 부른다. 쿠키 없는 랜딩 방문은 Supabase 왕복이 없다.
   - 토큰이 갱신되면 갱신 쿠키를 리다이렉트 응답에도 옮겨 싣는다(`redirectTo`).
2. **`app/dashboard/layout.tsx`**(클라이언트 컴포넌트) — 다음 순서로 진행한다.
   - `useAuth()` 상태가 `unknown` 이면 `LoadingScreen`.
   - `configureDataSource({ mode, userId })` → `retryDataSource()` 로 저장소를 연다. 실패하면 "데이터를 불러오지 못했어요" + 다시 시도.
   - `guest` + `live` 모드면 `authLoginUrl()` 로 `/login?next=…` 이동. `mock` 모드는 비로그인으로 통과한다.
   - `useIsMobileScreen()`(`src/lib/useMediaQuery.ts` 의 `MOBILE_QUERY`) 또는 환경설정 `forceMobile` 이면 `MobileApp`, 아니면 `AppFrame` + `Sidebar` + `children`.
   - 두 경우 모두 `LedgerProvider` 로 감싸고 `key={sourceKey}`(`mode:userId:revision`)를 줘서 계정·모드가 바뀌면 통째로 다시 마운트한다.
   - PC 에서만 `DashboardDialogs`(거래·일정 모달), `SearchOverlay`(⌘K)를 붙인다.

</details>

## 라우트 트리 (`app/`)

```
app/
├ layout.tsx               루트. 글꼴(next/font), styles.css, Providers
├ page.tsx                 랜딩. LandingPage(서버) + LandingRedirect(로그인·mock 이면 /dashboard)
├ global-error.tsx         루트 오류 경계
├ (auth)/
│  ├ layout.tsx            본문 영역(main)
│  ├ AuthSkeleton.tsx      JS 를 받기 전 로고와 폼 뼈대
│  ├ login/ signup/ forgot/ page.tsx(제목) → *Client.tsx(PC·모바일 화면을 hydration 뒤 고른다)
│  ├ reset-password/       서버에서 getRecoverySession() 확인 → ResetPasswordClient
│  ├ onboarding/           /dashboard 로 redirect (화면 없음)
│  └ _actions.ts           Server Action 모음. 현재 import 하는 곳이 없다
├ auth/callback/route.ts   Supabase 인증 콜백(GET)
├ api/
│  ├ billing/
│  │  ├ route.ts           구독 상태(GET)
│  │  ├ prepare/ confirm/  가입: 결제창 준비(POST) · 결제창에서 돌아오는 주소(GET)
│  │  ├ card/prepare/ card/confirm/   결제 수단 변경
│  │  ├ cancel/            해지(POST)
│  │  └ payments/          결제 내역(GET)
│  ├ google-calendar/        구글 캘린더 상태·연결(connect→callback)·일정(events)·끊기
│  ├ cron/billing/route.ts   매일 청구 작업(GET, CRON_SECRET)
│  └ webhooks/portone/   결제사 웹훅(POST, 서명 검증)
├ dashboard/
│  ├ layout.tsx            인증 게이트 + 저장소 초기화 + PC/모바일 분기
│  ├ error.tsx             화면 오류 경계 (Sentry 보고)
│  ├ page.tsx              홈 → HomeClient.tsx
│  ├ txns/ calendar/ memo/ subs/ settings/   page.tsx 가 제목을 정하고 *Client.tsx 를 다시 내보낸다
│  │                       txns 는 ?tab= 으로 탭을 나눈다(src/screens/txns/txnTabs.ts)
│  ├ ledger/               /dashboard/txns 로 redirect
│  ├ salary/ loan/         계산기. 위와 같은 구조
│  ├ DashboardTitle.tsx    모바일 메뉴·테마처럼 쿼리로만 바뀌는 화면의 탭 제목
│  ├ cash/                 loan 과 같은 LoanCalcPage (옛 경로, 사이드바는 loan 으로 표시)
│  └ DashboardTweaks.tsx   개발용 Tweaks 패널
├ terms/ privacy/          이용약관·개인정보처리방침. 운영자 정보는 src/lib/legal.ts
├ tools/                   로그인 없는 공개 도구. layout.tsx(틀 고르기) + PublicBar·MemberEffects + crop/ pdf/
├ m/[token]/               로그인 없이 읽는 공유 메모
├ guide/[token]/           비밀 링크로 여는 서비스 문서. 원본은 docs/wiki/overview.md
├ manifest.ts robots.ts sitemap.ts
└ icon.tsx apple-icon.tsx icons/*/route.tsx _brand-icon.tsx   아이콘 생성
```

이미지 도구의 틀은 `toolShellState()`(`src/screens/tools/toolShell.ts`)가 고른다. 서버 HTML 과 비로그인 방문자는 공개 머리줄, 로그인했거나 데모면 PC 는 사이드바, 모바일은 뒤로 버튼이다. 틀이 바뀌어도 `AppFrame` 이 본문을 같은 자리에 두어 편집 중인 이미지가 남는다.

경로 ↔ 사이드바 키 변환은 `src/lib/nav.ts` 의 `pathToNavKey`·`navKeyToHref` 한 곳에 있다. 옛 경로 별칭(`ledger` → `txns`, `cash` → `loan`)은 같은 파일의 `PATH_ALIASES` 이고 `pathToNavKey` 가 쓴다.

## 화면 (`src/screens/`)과 PC·모바일 공유

| 폴더 | 내용 |
| --- | --- |
| `legal/` | 약관·처리방침 공용 틀(`LegalPage`) |
| `shared-memo/` | 공유 메모 읽기 화면(`SharedMemoPage`) |
| `guide/` | 비밀 링크 문서(`GuidePage`) |
| `landing/` | 랜딩(`LandingPage` 는 서버 컴포넌트), `InteractiveDemo`, `LandingRedirect` |
| `auth/` | `PcLogin`/`MobileLogin` 처럼 PC·모바일 틀 + 함께 쓰는 내용 `LoginForm`·`SignupForm`·`RecoveryRequest`·`RecoveryReset`, 훅 `useAuthForms`, `authRoute` |
| `home/` | PC 홈(`HomePage`) 카드들과 배치(`HomeGrid`), 위젯 편집, 타이머(`timers/`) |
| `txns/`, `ledger/` | PC 거래(`TxnsPage`)의 다섯 탭(`TxnList`·`TxnsAnalysis`·`tabs/`), 가져오기(`TransactionImport`), 거래 모달(`TxnModal`). 탭 주소와 폼·예산 훅은 모바일 거래 탭도 쓴다 |
| `calendar/` | `CalendarPage` → `CalendarView`, `EventModal` |
| `memo/` | `MemoPage`, `MemoEditor`(TipTap) |
| `subs/` | `SubsPage` → `SubsView`, `SubFormModal` |
| `settings/` | `SettingsPage` + `sections/*`(섹션 9개) |
| `salary/`, `loan/`, `tools/` | 계산기, 이미지 자르기·PDF |
| `mobile/` | `MobileApp`, `tabs/`(홈·거래·캘린더·메모·메뉴), `sheets/`(바텀시트), `screens/`(구독·프로필·테마·메모 상세), `shared/` |

```mermaid
flowchart TD
  URL["같은 URL<br/>/dashboard/txns"] --> LAY{{"dashboard/layout.tsx<br/>모바일 화면인가?"}}
  LAY -- "아니오" --> PC["page.tsx → TxnsClient → TxnsPage"]
  LAY -- "예" --> MO["MobileApp → 거래 탭"]
  PC --> MODAL["TxnModal<br/>(useModalStore)"]
  MO --> SHEET["바텀시트<br/>(useMobileSheets)"]
  MODAL --> SHARED["공유 코드<br/>useTxnForm · useFormAction · 도메인 훅"]
  SHEET --> SHARED
  SHARED --> STORE["같은 저장소 스냅샷"]
```

**PC 화면 연결**: `app/dashboard/<이름>/page.tsx` → `<이름>Client.tsx`("use client") → `src/screens/<이름>/<이름>Page.tsx`. Client 파일은 `useModalStore().openTxn` 같은 전역 동작을 화면 props 로 넘기는 일만 한다. 화면 안에서는 계산(순수 함수)·상태와 저장(`use*.ts`)·그리기(props 만 받는 컴포넌트)를 나눈다([화면을 나누는 방법](frontend.md#화면을-나누는-방법)).

**모바일은 라우트를 따로 두지 않는다.** 탭을 누르면 `history.pushState` 로 주소만 바꾸고 서버에서 받지 않는다. 창을 넓혀 PC 로 바뀌면 레이아웃이 지금 주소의 화면을 받아 온다. 대시보드 레이아웃이 `children` 대신 `MobileApp` 을 그리고, `useMobileNavigation` → `mobileLocation()`(`src/screens/mobile/navigation.ts`)이 같은 URL 을 탭·스택 화면으로 해석한다. 예: `/dashboard/txns` → 거래 탭, `/dashboard/settings` → 프로필, `/dashboard/settings?tab=appearance` → 테마. 거래 탭 안의 보기는 PC 와 같은 `?tab=` 을 `useLedgerView()`(`src/screens/mobile/tabs/ledger/useLedgerView.ts`)가 읽는다. 칩으로 바꾸면 방문 기록을 쌓지 않고 주소만 바꾸며, "예산 보기"·"확인하기" 링크는 기록을 쌓아 뒤로가기로 돌아온다.

**모바일 판정**은 `MOBILE_QUERY` 하나다. 폭 768px 이하이거나, 가로로 돌린 터치 폰(기기의 짧은 변 500px 이하)이다. 그래서 폰을 돌려도 입력하던 화면이 PC 화면으로 바뀌지 않는다. 대시보드와 인증 화면이 같이 쓰고, 인증 뼈대의 CSS(`app/(auth)/AuthSkeleton.module.css`)에 같은 조건이 한 번 더 있다(`tests/screen-mode.test.ts` 가 대조).

**모바일 뒤로가기**: 시트와 새 메모는 주소가 없어서, 열릴 때 같은 주소의 방문 기록을 하나 넣는다(`src/screens/mobile/overlayHistory.ts`).

```mermaid
flowchart TD
  A["뒤로가기"] --> B{{"시트나 새 메모가<br/>열려 있나?"}}
  B -- "아니오" --> C["이전 화면으로"]
  B -- "예" --> D{{"저장 중이거나<br/>닫기를 취소했나?"}}
  D -- "예" --> E["열린 채로 둠"]
  D -- "아니오" --> F["그 창만 닫힘"]
```

PC 와 모바일이 함께 쓰는 코드:

- 데이터: 모든 도메인 훅과 store 스냅샷(같은 저장소를 구독한다).
- 폼 로직: `src/hooks/useTxnForm.ts`(`TxnModalForm` 과 모바일 `TxnForm`), `src/hooks/useFormAction.ts`(모달·시트 저장 상태). 예산·반복 거래·저축 목표·자동 분류 폼은 `src/screens/txns/` 의 `useRuleForm`·`useGoalForm`·`useCategoryForm`.
- 컴포넌트: `MemoEditor`(모바일 `MemoDetail`), `DailyLogCard`·`PinnedInfoCard`(모바일 홈), `TransactionImport`·`LedgerNotices`(모바일 거래 탭), `DeleteAccountModal`(모바일 프로필), `src/components/billing/`(구독 상태·결제 내역·주기 선택·무료와 Pro 비교표), `src/components/TxnTypeSelector.tsx`, `src/components/ResizableSticky.tsx`.
- 계산기: 모바일 메뉴에서 `SalaryCalcPage`·`LoanCalcPage` 를 띄운다. `onBack` 을 주면 PC 머리 대신 뒤로 버튼이 있는 머리줄을 그린다.

진입 동작은 다르다. PC 는 `useModalStore` 로 `TxnModal`·`EventModal` 을, 모바일은 `useMobileSheets()`(`src/screens/mobile/sheets/MobileSheets.tsx`)로 시트를 연다.

## 클라이언트 데이터 레이어

```mermaid
flowchart TD
  IDX["source/index.ts<br/>configureDataSource"] --> SRC["mock.ts 또는 supabase.ts<br/>Repository 묶음"]
  SRC --> ST["store.ts<br/>불변 스냅샷"]
  ST --> Q["useRepositoryQuery.ts<br/>useSyncExternalStore"]
  Q --> H["도메인 훅<br/>useTransactions 등"]
  H --> C["화면"]
  C -- "upsert / remove" --> RA["repositoryActions.ts"]
  RA --> SRC
```

<details>
<summary>파일별 역할</summary>

| 파일 | 역할 |
| --- | --- |
| `src/data/source/types.ts` | `Repository<T>` 계약: `store`, `init()`, `upsert(item)`, `remove(id)`. `DataSource` 는 8개 저장소 묶음 |
| `src/data/source/index.ts` | `createDataSourceController()`. 모드·사용자별로 소스를 만들고 30초 안에 모든 `init()` 을 끝낸다. 계정이 바뀌면 진행 중 요청을 abort |
| `src/data/source/mock.ts` | 메모리 저장소. `mock` 모드는 시드, Supabase 키 없는 개발 환경의 `live` 는 빈 저장소 |
| `src/data/source/supabase.ts` | 테이블별 저장소. `select` → 매퍼 `toDomain()`(`src/data/source/mappers/`) → `store.setAll` |
| `src/data/store.ts` | `createStore()`. 변경마다 새 배열을 publish 한다 |
| `src/data/useRepositoryQuery.ts` | store 를 구독하고 `{ data, status, error, isLoading, upsert, remove }` 를 돌려준다 |
| `src/data/repositoryActions.ts` | 같은 id 의 쓰기를 순서대로 실행. `optimistic` 이면 먼저 store 를 바꾸고 실패 시 되돌린다. 저장소가 교체됐으면 `Data repository was superseded` 로 실패 |
| `src/data/<도메인>.ts` | 시드, 순수 셀렉터, 훅. 예: `useTransactions(filter)` 는 필터한 `data` 와 전체 `all` 을 함께 준다 |

</details>

- DB 의 글자 크기 제한(`0024`)에 걸리면 `src/data/source/save-error.ts` 가 어느 칸이 긴지 담은 `SaveLimitError` 로 바꿔 던진다. 화면은 `saveFailure(오류, 기본 문구)` 로 이 이유를 보여 주고, 다른 오류는 기본 문구를 쓴다(`src/hooks/useFormAction.ts`, `src/screens/mobile/shared/Toast.tsx` 등).
- 낙관적 갱신은 `useTransactions`·`useEvents`·`useChecklist` 만 켠다(`{ optimistic: true }`). 기존 행 수정·삭제에만 적용된다.
- 대시보드가 초기 조회를 마친 뒤 화면을 마운트하므로 화면마다 목록 캐시를 따로 만들지 않는다.
- DataSource 를 거치지 않는 테이블(`profiles`, `ledger_rules`, `category_rules`, `savings_goals`, 결제 테이블 `billing_*`)과 테이블별 매핑은 [DB](database.md#앱이-행을-다루는-방법)에 정리돼 있다. `ledger_rules` 는 `src/data/LedgerProvider.tsx`, `category_rules` 는 `src/data/useCategoryRules.ts`, `savings_goals` 는 `src/data/useSavingsGoals.ts` 가 Supabase 를 직접 부르고, 데모 모드에서는 메모리에 둔다. 이 계열은 DataSource 의 저장소 스냅샷 밖에 있어 `useSyncExternalStore` 구독을 받지 않는다.

### 자주 깨는 데이터 규칙

어겨도 오류 없이 데이터만 조용히 어긋나는 규칙이다. 첫 번째는 mock 에서는 멀쩡하고 Supabase 에서만 드러난다.

| 규칙 | 코드 근거 | 어기면 |
| --- | --- | --- |
| 새 항목에 `id` 를 넣지 않는다. 만든 직후 열어야 하면 `const saved = await upsert(draft)` 의 `saved.id` 를 쓴다 | 매퍼 `toRow()` 는 `typeof input.id === "string"` 일 때만 `id` 를 싣는다(`src/data/source/mappers/*.ts`). mock 은 받은 id 를 그대로 쓰고, 없을 때만 `Date.now()-카운터` 문자열을 만든다. 예외: 하루 기록은 날짜가 id 라 `useDailyLog` 가 날짜를 보내고, 거래 가져오기(`importMany`)는 되돌리기용 UUID 를 클라이언트가 만든다 | `id: Date.now()`(숫자)는 Supabase 에서 버려지고 새 uuid 가 생긴다. 화면이 들고 있는 id 와 저장된 행이 달라진다 |
| 수정은 `upsert({ ...기존, ...변경 })` 로 전체를 보낸다 | `toRow()` 가 빠진 필드를 기본값으로 채운다. 예: `src/data/source/mappers/memos.ts` 는 `title: input.title ?? null` | `upsert({ id, starred: true })` 가 제목·본문을 지운다 |
| 저장·삭제는 훅의 `upsert`·`remove` 로 끝낸다 | 목록형 도메인 훅은 `RepositoryQueryView` 의 `upsert`·`remove` 를 돌려준다. `useDailyLog` 만 `setOneLine`·`setMood` 를 주고 안에서 `upsert` 를 부른다 | `onClose` 만 부르면 입력이 사라진다 |
| DB 에 없는 상태·필드를 UI 에 두지 않는다 | `SubStatus` 는 `"active" \| "paused"`(`src/types.ts`), 매퍼는 `active` boolean 하나로 저장. 거래 `pay` 는 `accounts(name)` 조인으로 읽기만 하고 `toRow()` 는 계좌를 쓰지 않는다. 구독 색은 분류를 따른다(`src/screens/subs/useSubForm.ts` 가 `color: undefined` 로 저장) | 화면에서는 바뀐 것처럼 보이다 새로고침하면 사라진다 |

## 인증

Google 로그인 한 번의 흐름이다. 가입 확인·재설정 메일도 같은 콜백으로 돌아온다.

```mermaid
sequenceDiagram
  actor U as 사용자
  participant B as 로그인 화면
  participant S as Supabase Auth
  participant G as Google
  participant C as /auth/callback
  U->>B: Google 로 로그인
  B->>S: 로그인 요청<br/>(돌아올 주소 = 현재 사이트)
  S->>G: 계정 선택
  G-->>S: 인증 결과
  alt 복귀 주소가 Redirect URLs 에 있음
    S-->>C: code 를 붙여 이동
    C->>S: code 를 세션으로 교환
    alt 성공
      C-->>U: next 경로(기본 /dashboard)로 이동
    else 실패
      C-->>U: /login?error=사유
    end
  else 없음
    S-->>U: Site URL 로 이동<br/>(다른 사이트로 튕김)
  end
```

<details>
<summary>인증 코드 위치</summary>

| 위치 | 역할 |
| --- | --- |
| `proxy.ts` | 서버 쪽 1차 보호(위 요청 흐름) |
| `app/dashboard/layout.tsx` | 클라이언트 게이트. `guest` + `live` 면 `/login?next=…` |
| `src/data/auth.ts` | `useAuth()`. `status`: `"unknown"`(세션 확인 전) · `"authed"` · `"guest"`. 로그인·가입·Google OAuth·재설정 메일·탈퇴(Edge Function `delete-account`)·이름 변경 |
| `src/lib/auth/flow.ts` | 경로 상수와 `safeNextPath()`(내부 경로만 허용, open redirect 방지), `authLoginUrl()`, `authCallbackUrl()`, `completeAuthCallback()` |
| `src/lib/auth/errors.ts` | Supabase 오류 → 한국어 문구(`authErrorMessage`) |
| `app/auth/callback/route.ts` | `code`(PKCE)·`token_hash` 교환 후 `next` 로 이동. `token_hash` 링크는 `/auth/confirm` 에서 "계속하기"를 눌러야(POST) 교환한다. 실패하면 `/login` 또는 `/forgot` 에 `?error=` 사유 코드 |
| `src/lib/auth/recovery.ts`, `src/lib/auth/recovery-actions.ts`, `src/lib/auth/recovery-session.ts` | 비밀번호 재설정. 요청한 브라우저를 서명 쿠키로 확인하고, `/reset-password` 전용 10분짜리 쿠키를 발급한다. 서명 키는 `DAYFLOW_PASSWORD_RECOVERY_SECRET`, 없으면 `SUPABASE_SERVICE_ROLE_KEY` |
| `src/lib/auth/dark-script.ts` | 인증 화면을 바로 열 때 첫 화면 전에 다크 모드를 붙이는 인라인 스크립트. `app/layout.tsx` 가 넣는다 |
| `src/lib/auth/mock-session.ts` | Supabase 키가 없을 때 쓰는 모의 로그인(localStorage `dayflow.auth.mock`) |

</details>

- 로그인 화면은 클라이언트 `useAuth()` 를 쓴다. `app/(auth)/_actions.ts` 의 Server Action 은 남아 있지만 연결된 곳이 없다.
- 새 비밀번호는 **8자 이상**이다(`src/lib/auth/flow.ts` 의 `MIN_PASSWORD_LENGTH`). 가입·재설정·설정의 비밀번호 변경이 같은 값을 쓴다. 로그인과 재인증에는 길이를 검사하지 않아 예전에 만든 짧은 비밀번호로도 들어올 수 있다(`tests/password-policy.test.ts`).
- 증상별 대응(콜백 오류 코드, Redirect URLs)은 [운영 대응](runbook.md#로그인인증).

## 서버 쪽 코드

| 종류 | 파일 |
| --- | --- |
| Route Handler | `app/auth/callback/route.ts`(GET), `app/api/billing/` 아래 7개, `app/api/google-calendar/` 아래 4개, `app/api/cron/billing/route.ts`(GET), `app/api/webhooks/portone/route.ts`(POST). `app/api/` 는 모두 `runtime = "nodejs"` |
| 서버 컴포넌트 | `app/(auth)/reset-password/page.tsx`, `app/tools/crop/page.tsx`·`app/tools/pdf/page.tsx`(metadata·JSON-LD), `src/screens/landing/LandingPage.tsx` |
| Server Action | `src/lib/auth/recovery-actions.ts`(`"use server"`) |
| `server-only` 모듈 | `src/lib/supabase/admin.ts`, `src/lib/payments/plan-sync.ts`, `src/lib/auth/recovery-session.ts`, `src/lib/billing/` 의 `service`·`server`·`store`·`gateway`·`portone`·`reconcile`·`webhook`·`portone-webhook`·`card-change`·`history-store` |
| `src/server/` | `src/server/keys.ts`(TanStack Query 키 `queryKeys` 의 `userPlan`·`billing`·`payments`) 하나뿐이다. 클라이언트도 import 한다 |

Supabase 클라이언트는 넷이다. 용도를 섞지 않는다.

| 모듈 | 만드는 것 | 쓰는 곳 |
| --- | --- | --- |
| `src/lib/supabase/index.ts` | 브라우저 싱글턴 `supabase`(env 없거나 서버면 `null`), `isSupabaseConfigured` | 데이터 소스, `useAuth`, 환경설정 동기화, `LedgerProvider` |
| `src/lib/supabase/client.ts` | `createClient()` 브라우저 클라이언트 | `src/data/plan/useUserPlan.ts` |
| `src/lib/supabase/server.ts` | `createClient()` 쿠키 세션 서버 클라이언트 | 콜백, 결제 라우트의 로그인 확인, 재설정 |
| `src/lib/supabase/admin.ts` | `getAdminClient()` service role. RLS 를 우회한다 | `src/lib/billing/server.ts`, `src/lib/payments/plan-sync.ts`, `src/lib/google-calendar/server.ts`, `app/api/billing/payments/route.ts` 만 |

## 플랜과 결제

결제는 포트원의 카카오페이 정기결제만 쓴다. 결제가 바꾸는 것은 `profiles.plan` 하나이고, 앱의 나머지는 이 값만 본다. 청구·해지·환불의 자세한 흐름은 [결제](billing.md)에 있다.

```mermaid
flowchart LR
  A["가입 · 청구 작업<br/>해지 · 환불"] --> B[("billing_subscriptions<br/>구독 상태")]
  B --> C["setUserPlan"]
  C --> D[("profiles.plan<br/>free 또는 pro")]
  D --> E["useUserPlan<br/>화면의 기능 잠금"]
  D --> F["DB 한도 트리거"]
```

- `profiles.plan` 은 `free | pro`(`src/data/plan/types.ts`). 일반 사용자 요청의 변경은 `supabase/migrations/0013_protect_profile_plan.sql` 트리거가 되돌린다.
- `setUserPlan()`(`src/lib/payments/plan-sync.ts`)은 `plan_updated_at` 보다 늦거나 같은 변경만 반영한다. 늦게 도착한 옛 변경이 새 플랜을 덮지 않는다.
- 결제창에서 돌아온 화면은 `UpgradeReturnWatcher` 가 플랜을 여러 번 다시 읽는다(`src/lib/payments/checkout-return.ts`).
- 응답 코드별 원인은 [운영 대응](runbook.md#결제플랜).

### 플랜으로 막힌 기능

| 기능 | 무료 | Pro | 클라이언트 | DB |
| --- | --- | --- | --- | --- |
| 스티커 메모 | 3장 | 12장 | `useStickyNotes()` 가 새 스티커만 막는다(`src/data/plan/sticky-limit.ts` 의 `STICKY_LIMIT`) | `supabase/migrations/0015_sticky_plan_limits.sql` AFTER INSERT 트리거 |
| 반복 거래 / 분류별 예산 | 종류별 3개 | 제한 없음 | `src/lib/ledger-rules.ts` 의 `FREE_RULES` 로 `src/data/LedgerProvider.tsx` 가 추가를 막고, 목록은 `budgetRows()`·`repeatRows()` 가 앞 3개만 활성으로 돌려준다 | `supabase/migrations/0016_ledger_rules.sql` 의 `check_ledger_quota` 트리거. `post_due_ledger_rules()` 는 무료면 앞 3개만 기록하고 나머지는 멈춰 둔다(`supabase/migrations/0021_ledger_rules_limit.sql`) |
| 자동 분류 | 먼저 등록한 5개만 적용 | 모두 적용 | `src/lib/ledger-automation.ts` 의 `FREE_CATEGORIES`, `src/data/useCategoryRules.ts` | `supabase/migrations/0017_category_rules.sql` 의 `check_category_rule_limit` 트리거 |
| 저축 목표 | 1개 | 제한 없음 | `src/lib/savings.ts` 의 `FREE_GOALS`, `src/data/useSavingsGoals.ts` | `supabase/migrations/0018_savings_goals.sql` 의 `check_savings_limit` 트리거 |
| 분류별 지출 비교·절약 가능액 | 안내 문구만 | 표시 | PC `src/screens/txns/TxnsAnalysis.tsx`(`SpendingComparison` 또는 `DeepAnalysisCard`), 모바일 `src/screens/mobile/tabs/ledger/AnalysisView.tsx`(`DeepAnalysis` 또는 `ProTeaser`) | 없음 (클라 전용) |
| 정기결제 후보의 결제일·연간 예상액 | 후보만 | 함께 표시 | PC `src/screens/txns/tabs/CandidateCard.tsx`, 모바일 `src/screens/mobile/tabs/ledger/CandidateList.tsx` | 없음 (클라 전용) |
| 홈 위젯 편집 | 기본 배치 | 순서·숨김 저장 | `src/screens/home/useHomeLayout.ts`, `src/lib/home-widgets.ts` | 없음 (`profiles.preferences` 에 저장) |
| 연간 분석 | 안내 문구 | 표시 | PC `src/screens/txns/TxnsAnalysis.tsx`(`AnnualReport`), 모바일 `src/screens/mobile/tabs/ledger/DeepAnalysis.tsx` | 없음 |

- 클라이언트는 `live` 모드 + `useUserPlan().isPro` + 조회 오류 없음일 때만 Pro 로 본다. 데모(mock)는 항상 무료 한도다.
- 한도를 바꿀 때는 클라이언트 상수와 마이그레이션 트리거를 함께 고친다. 둘 중 하나만 바꾸면 화면과 저장 결과가 어긋난다.

## 상태 관리 — 무엇을 어디에 두나

| 상태 | 도구 | 위치 |
| --- | --- | --- |
| 사용자 기록(거래·일정·메모 등) | DataSource store | `src/data/` 도메인 훅 |
| 플랜 | TanStack Query (`queryKeys.userPlan`, 5분 신선) | `src/data/plan/useUserPlan.ts` |
| 구글 일정 | TanStack Query (`queryKeys.googleCalendar`·`googleEvents`, 5분 신선) | `src/data/useGoogleCalendar.ts` |
| 구독 상태·결제 내역 | TanStack Query (`queryKeys.billing`·`queryKeys.payments`, 1분 신선) | `src/data/plan/useUserPlan.ts`, `src/components/billing/usePaymentHistory.ts` |
| 데이터 모드 `live \| mock` | Zustand, 저장 안 함 | `src/store/dataMode.ts` |
| PC 거래·일정 모달 | Zustand `openTxn` / `openEvent` / `close` | `src/store/modal.ts` |
| ⌘K 검색 열림 | Zustand | `src/store/search.ts` |
| 환경설정(다크·포인트 컬러·월급일 등) | Zustand persist(localStorage `dayflow.preferences`) | `src/store/preferences.ts`, 훅은 `usePreferences()`(`src/data/preferences.ts`) |

- TanStack Query 는 플랜과 결제 조회에만 쓴다. 기본값은 `src/lib/query-client.ts`(staleTime 30초, retry 1, 창 포커스 재조회 끔), Provider 는 `src/lib/providers.tsx`. 계정·모드가 바뀌면 레이아웃이 `queryClient.clear()` 를 부른다.
- 환경설정은 `device`·`guest`·`accounts[userId]` 로 나눠 저장한다. `authed`·`forceMobile`·`authPreview` 는 기기에만 남고, 나머지는 `usePreferencesSync()` 가 600ms 디바운스로 `profiles.preferences` 와 합쳐 저장한다. 데모 모드에서는 계정 설정에 쓰지 않는다.
- 다크 모드(`body.dark`)와 포인트 컬러(`document.documentElement` 의 `--yellow`)는 `src/hooks/useBodyTheme.ts` 가 적용하고, 화면을 떠날 때 되돌린다. 대시보드 레이아웃과 로그인한 이미지 도구가 쓴다.

## 기능 플래그

`src/lib/feature-flags.ts` 의 `IMAGE_TOOLS_PUBLIC`(현재 `true`) 하나다. 이미지 도구(`/tools/crop`, `/tools/pdf`)를 사이드바(`src/components/Sidebar.tsx`), 검색(`src/components/SearchOverlay/searchEntries.ts`), 모바일 메뉴(`src/screens/mobile/tabs/Menu.tsx`), 랜딩(`src/screens/landing/links.ts`), `app/sitemap.ts`, 도구 페이지 JSON-LD 에 노출할지 정한다. 라우트는 플래그와 상관없이 살아 있다. 빌드 env 로 켜는 스위치(`NEXT_PUBLIC_SHOW_TWEAKS`, `NEXT_PUBLIC_DAYFLOW_DEMO`)는 [환경과 배포](environments.md).

## Tweaks 패널과 데모 모드

- **Tweaks**: `app/dashboard/DashboardTweaks.tsx` 가 `src/components/TweaksPanel.tsx` 로 그린다. 다크·포인트 컬러, 달력 표시, 모바일 강제, 데이터 모드(데모/실데이터), 로그아웃. `NODE_ENV !== "production"` 이거나 `NEXT_PUBLIC_SHOW_TWEAKS === "1"` 일 때만 마운트한다.
- **데모(mock) 모드**로 들어가는 길은 둘이다. `pnpm dev:demo`(`src/store/dataMode.ts` 가 `mock` 으로 시작) 또는 Tweaks 의 데이터 모드 전환.
- mock 모드에서는 비로그인으로 대시보드에 들어가고, `LandingRedirect` 가 `/` 를 `/dashboard` 로 보낸다. 상단 `DemoBanner` 의 "시작하기"는 `live` 로 바꾼다(비로그인이면 곧 `/login`).
- 모드는 저장하지 않아 새로고침하면 처음 값으로 돌아간다. 시드는 `src/data/<도메인>.ts` 의 `*_SEEDS` 와 `src/data/seed-clock.ts`(오늘 기준 날짜).

## 어디를 고치면 되나

| 하고 싶은 일 | 시작할 곳 |
| --- | --- |
| 보호 경로 추가·리다이렉트 조건 변경 | `proxy.ts` 의 `matcher`·`PROTECTED_PREFIX`, `app/dashboard/layout.tsx` 인증 게이트 |
| 새 대시보드 메뉴 | `app/dashboard/<이름>/`, `src/lib/nav.ts` 의 `NAV_KEYS`, `src/components/Sidebar.tsx` 의 `NAV_GROUPS`, 모바일은 `src/screens/mobile/navigation.ts` |
| 새 도메인 데이터(테이블) | `src/data/source/types.ts` 의 `DataSource` → `src/data/source/mock.ts`·`src/data/source/supabase.ts`·`src/data/source/mappers/` → `src/data/<도메인>.ts` 훅. 스키마는 [DB](database.md#마이그레이션-추가하기) |
| 로그인 후 도착지·콜백 오류 처리 | `src/lib/auth/flow.ts` |
| 플랜 한도 | `src/data/plan/sticky-limit.ts`, `src/lib/ledger-rules.ts`, `src/lib/ledger-automation.ts`, `src/lib/savings.ts` + 새 마이그레이션. 비교표(`src/components/billing/planFeatures.ts`)는 이 상수를 읽는다 |
| 거래의 탭 | `src/screens/txns/txnTabs.ts`(공용), PC `src/screens/txns/TxnsPage.tsx`, 모바일 `src/screens/mobile/tabs/Ledger.tsx` |
| 예산 상태 기준(85%·초과) | `src/lib/budget-status.ts` |
| 결제 상태·날짜 규칙 | `src/lib/billing/cycle.ts`, 청구 흐름은 `src/lib/billing/service.ts` ([결제](billing.md)) |
| 가격·체험 기간 | `src/lib/payments/pricing.ts`. 기존 구독자의 다음 청구에도 바로 적용된다 |
| 웹훅 처리 | `src/lib/billing/portone-webhook.ts`, 취소 반영은 `src/lib/billing/reconcile.ts` |
| 환경설정 항목 추가 | `src/types.ts` 의 `Tweaks`, `src/data/lookups.ts` 의 `TWEAK_DEFAULTS` |

## 관련 문서

- [프론트 규칙](frontend.md) — 스타일·공용 컴포넌트·폼·접근성 규칙
- [기능별 가이드](features.md) — 화면·기능 단위 설명
- [결제](billing.md) — 구독, 청구, 환불, 웹훅
- [DB](database.md) — 테이블, RLS, 트리거, 마이그레이션
- [환경과 배포](environments.md) — env 변수, 운영·개발 구분
- [운영 대응](runbook.md) — 로그인·데이터·결제 장애 대응
- [테스트](testing.md), [시작하기](getting-started.md)
- [docs/redesign-2026-12.md](../redesign-2026-12.md) — UI 스펙
- [docs/schema-alignment.md](../schema-alignment.md) — 도메인 타입 ↔ 컬럼 매핑
