# Dayflow

가계부 · 캘린더 · 메모 · 구독 관리를 한곳에 모은 개인 생산성 웹 앱.
홈에서 이번 달 남은 예산, 다가오는 결제·일정, 최근 거래, 할 일을 한눈에 보고,
이미지 자르기·PDF 만들기 같은 무료 도구도 쓸 수 있다. 운영: https://www.dayflow.cloud

**처음이라면 [서비스 한눈에](./docs/wiki/overview.md)를 먼저 본다.** 화면·시스템·데이터·결제·배포를 그림으로 설명한다. **개발은 [개발 위키](./docs/wiki/README.md)에서 시작한다.** 이 파일은 실행·결제·배포에 꼭 필요한 것만 모았다.

## 기술 스택

- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript**
- **Supabase** (`@supabase/ssr`) — 인증(이메일, Google OAuth/PKCE) + DB(RLS)
- **포트원 V2 + 카카오페이 정기결제** — Pro 구독
- **TanStack Query** (플랜·결제 조회) + **Zustand** (클라 상태·환경설정)
- **CSS Modules** + 글로벌 토큰(`src/styles/styles.css`)
- **TipTap** (메모 에디터), **react-easy-crop / pdf-lib** (이미지 도구)
- 배포: **Vercel** (`vercel.json`, region `icn1`)

```mermaid
flowchart LR
  B["브라우저"] --> V["Vercel<br/>Next.js"]
  B --> S[("Supabase<br/>인증 · DB")]
  V --> S
  B -- "카카오페이 결제창" --> T["포트원 · 카카오페이"]
  V -- "청구 · 조회 · 취소" --> T
  T -- "웹훅" --> V
  C["Vercel Cron<br/>매일 10시"] -- "청구 작업" --> V
```

## 빠른 시작

Node 22 와 **pnpm 10**(corepack 으로 활성화)을 쓴다. npm/yarn 은 쓰지 않는다.

```bash
corepack enable
pnpm install
pnpm dev:demo          # http://localhost:3000/dashboard
```

`pnpm dev:demo` 는 키 없이 시드 데이터로 띄운다. 입력한 데이터는 새로고침하면 사라진다. 실제 로그인과 저장까지 쓰려면 `.env.example` 을 `.env` 로 복사해 **개발** Supabase 값을 넣고 `pnpm dev` 를 실행한다. 포트는 3000 만 쓴다. 자세한 내용은 [시작하기](./docs/wiki/getting-started.md).

## 스크립트

| 명령 | 설명 |
| --- | --- |
| `pnpm dev:demo` | 로그인 없이 시드 데이터로 실행. 로컬 .env 파일은 유지 |
| `pnpm dev` | 개발 서버 (포트 3000) |
| `pnpm build` / `pnpm start` | 프로덕션 빌드(타입 오류 시 실패) / 서버 |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint (`--max-warnings 0`) |
| `pnpm test` | 단위 테스트와 서버 전용(결제) 테스트 |
| `pnpm verify` | typecheck + lint + test + build 일괄 — **커밋 전 게이트** |
| `pnpm test:db` | 임시 Postgres 에 마이그레이션을 모두 적용하고 `tests/db/*.test.sql` 실행. Postgres 15 이상의 서버(`initdb`·`postgres`)와 `psql` 이 필요하고 원격 DB 에는 연결하지 않는다 |
| `pnpm test:e2e` | 데모 서버와 Chromium 으로 화면 동작 검사. 로그인·저장·결제 흐름은 [e2e/live](./docs/wiki/testing.md#4-로그인저장결제-e2e-e2elive) |
| `pnpm test:production` | 직전 운영 빌드의 랜딩과 비로그인 리다이렉트 검사 |
| `pnpm billing:refund` | Pro 결제 환불. 기본은 미리 보기([아래](#환불)) |

`pnpm verify` 의 빌드는 Google Fonts 에 접속하므로 인터넷이 필요하다. 테스트를 고르고 쓰는 법은 [테스트](./docs/wiki/testing.md)에 있다.

## 기능

| 기능 | 알아 둘 것 | 무료 | Pro |
| --- | --- | --- | --- |
| 거래 빠른 기록 | `어제 커피 4,500` 처럼 한 줄로 적는다 | O | O |
| 은행 거래 가져오기 | TXT·CSV·TSV 나 붙여넣기, 한 번에 1MB·500건 | O | O |
| 오늘의 예산 | 급여에서 지출과 예정 구독료를 빼고 다음 급여일까지 나눈다 | O | O |
| 반복 거래 · 분류별 예산 | 대시보드를 열 때 밀린 달까지 기록한다 | 종류별 3개 | 제한 없음 |
| 자동 분류 | 상대방·거래명이 정확히 같을 때만 적용한다 | 5개 | 제한 없음 |
| 저축 목표 | 모은 금액은 직접 고친다 | 1개 | 제한 없음 |
| 스티커 메모 | 크기는 PC 180~480 × 140~420px, 모바일은 높이만 | 3장 | 12장 |
| 연간 분석 · 분류별 전월 비교 · 홈 위젯 편집 | | — | O |
| 구독 결제 알림 | 결제 3일 전부터 홈에 표시. 푸시·이메일은 없다 | O | O |

무료로 돌아가도 기록과 설정은 지우지 않는다. 기능별 규칙과 코드 위치는 [기능별 가이드](./docs/wiki/features.md), 한도가 걸린 곳은 [아키텍처](./docs/wiki/architecture.md)에 있다.

## 환경 변수

목록과 설명은 [`.env.example`](./.env.example), 운영·개발 프로젝트별 값은 [운영 · 개발 환경](./docs/dev-environment.md#26-환경-변수)에 있다.

- 로컬 `.env` 에는 개발 Supabase 값과 포트원 **테스트** 채널 값만 넣는다. 운영 키는 두지 않는다.
- Supabase 키가 비어 있으면 모의 로그인과 빈 임시 저장소로 동작한다.
- 결제·Sentry 값은 비워도 앱이 뜬다. 결제 API 는 501, 웹훅은 503 으로 답한다.
- `NEXT_PUBLIC_*` 는 빌드할 때 고정된다. 값을 바꾸면 다시 배포한다. 비밀 값에는 이 접두어를 붙이지 않는다.

## 결제 (카카오페이 정기결제)

월 3,900원, 연 39,000원이고 처음 한 번 7일 무료 체험이 있다. 가격과 체험 기간의 원본은 [`src/lib/payments/pricing.ts`](./src/lib/payments/pricing.ts)이며 **화면에 보이는 값이자 실제 청구 금액**이다. 바꾸면 기존 구독자의 다음 청구부터 적용되므로 먼저 알려야 한다.

정기 청구는 결제사에 예약하지 않는다. 우리 서버가 매일 결제일이 된 구독을 찾아 청구한다.

```mermaid
sequenceDiagram
  actor U as 사용자
  participant A as Dayflow
  participant T as 포트원 · 카카오페이
  participant D as DB
  U->>A: 체험 시작 (POST /api/billing/prepare)
  A-->>U: 결제창 값과 돌아올 주소
  U->>T: 결제창에서 카카오페이 등록
  T-->>A: /api/billing/confirm 으로 복귀
  A->>T: 본인이 발급한 빌링키인지 확인
  A->>D: 빌링키 저장, 플랜 Pro
  Note over A,D: 체험이 끝난 뒤 매일 10시 청구 작업
  A->>D: 청구할 구독 선점
  A->>T: 빌링키로 승인
  A->>D: 결제 기록, 다음 결제일
```

| 경로 | 하는 일 |
| --- | --- |
| `GET /api/billing` · `/api/billing/payments` | 구독 상태 · 결제 내역 |
| `POST /api/billing/prepare` → `GET /api/billing/confirm` | 카카오페이 등록과 가입. 체험을 이미 썼으면 바로 청구한다 |
| `POST /api/billing/card/prepare` → `GET /api/billing/card/confirm` | 구독과 결제일은 두고 결제 수단만 바꾼다 |
| `POST /api/billing/cancel` | 해지. 빌링키를 지우고 남은 기간까지 Pro 를 유지한다 |
| `GET /api/cron/billing` | 매일 01:00 UTC(한국 10시) 청구·만료. `CRON_SECRET` 으로 보호 |
| `POST /api/webhooks/portone` | 포트원에서 취소된 결제를 반영하고, 결과를 모르던 청구를 마무리 |

- 청구가 3번 연달아 실패하거나 결제일 뒤 4일이 지나도록 결제되지 않으면 무료로 바뀐다. 그 전까지는 하루에 한 번 다시 시도하고 Pro 를 유지한다.
- 정기 청구 직전에 지난 결제가 환불됐는지 포트원에 확인한다. 확인하지 못하면 청구를 미룬다.
- 결과를 모르는 청구는 다시 보내지 않고 다음 실행에서 조회로 확인한다. 새 주문으로 두 번 청구하지 않는다.
- 결제 테이블(`billing_*`)과 `profiles.plan` 은 서버(service role)만 바꾼다.

### 결제 켜기

콘솔에서 할 일과 예전 토스 구독을 확인하는 방법은 [포트원 설정](./docs/wiki/billing.md#포트원-설정)에 있다.

1. DB 에 마이그레이션을 모두 적용하고 [release.sql](./supabase/checks/README.md) 로 확인한다. 코드보다 먼저 적용해야 한다.
2. 포트원 콘솔에서 카카오페이 채널을 만들고 `PORTONE_STORE_ID`, `PORTONE_CHANNEL_KEY`, `PORTONE_API_SECRET` 에 넣는다. 개발은 테스트 채널과 `PORTONE_TEST=1`, 운영은 정기결제 계약 뒤의 실연동 채널이다.
3. `SUPABASE_SERVICE_ROLE_KEY` 와 `CRON_SECRET`(`openssl rand -hex 32`)을 넣는다.
4. 콘솔의 결제알림(Webhook) 관리에 `https://<도메인>/api/webhooks/portone` 을 버전 `2024-04-25` 로 등록하고, 웹훅 시크릿을 `PORTONE_WEBHOOK_SECRET` 에 넣는다. API 시크릿과 다른 값이다. 포트원 키 네 개 중 일부만 있으면 결제를 닫는다.
5. 다시 배포하고 [수동 점검표](./docs/supabase-e2e-checklist.md)의 결제 절을 확인한다.

### 웹훅

```mermaid
flowchart LR
  A["포트원 웹훅"] --> B{"서명과 발송 시각<br/>(5분 이내)이 맞나?"}
  B -- "아니오" --> X["401"]
  B -- "예" --> C["주문번호만 꺼내<br/>포트원에 다시 조회"]
  C --> D{"취소됐나?"}
  D -- "예" --> E["환불 기록<br/>전액이면 Pro 종료"]
  D -- "아니오" --> F["결과를 모르던 청구면 마무리<br/>아니면 바꾸지 않음"]
  C -- "조회·저장 실패" --> R["503<br/>포트원이 다시 보낸다"]
```

본문의 금액과 상태는 믿지 않는다. `BillingKey.Deleted` 는 로그만 남긴다. 정기 청구의 결과는 보통 웹훅이 아니라 청구 작업이 바로 반영한다.

로컬에서 서명까지 확인하려면 `.env` 에 테스트 채널의 포트원 키 네 개와 서비스 역할 키를 넣고 `pnpm dev` 를 띄운 뒤 셸에도 `PORTONE_WEBHOOK_SECRET` 을 두고 실행한다.

```bash
BODY='{"type":"Transaction.Cancelled","timestamp":"2026-12-29T01:00:00.000Z","data":{"paymentId":"test-order-0001"}}'
ID=test-1
TIME=$(date +%s)
KEY=$(printf '%s' "${PORTONE_WEBHOOK_SECRET#whsec_}" | base64 -d | od -An -tx1 | tr -d ' \n')
SIG=$(printf '%s.%s.%s' "$ID" "$TIME" "$BODY" | openssl dgst -sha256 -mac HMAC -macopt "hexkey:$KEY" -binary | base64)
curl -i -X POST http://localhost:3000/api/webhooks/portone \
  -H "Content-Type: application/json" \
  -H "webhook-id: $ID" -H "webhook-timestamp: $TIME" -H "webhook-signature: v1,$SIG" -d "$BODY"
# 200 {"received":true,"result":"unknown_order"}  우리 DB 에 없는 주문이라 아무것도 바꾸지 않는다
# 401 서명 불일치·시각 차이 5분 초과 · 400 잘못된 본문 · 503 포트원 키가 없거나 조회·저장 실패
```

### 환불

운영자가 터미널에서 한다. 기본은 조회와 계산만 하고, `--execute` 를 적어야 포트원에 취소를 요청하고 DB 에 쓴다.

```bash
pnpm billing:refund --help
pnpm billing:refund <주문번호> --env <환경 파일> --unused            # 미리 보기: 쓰지 않았으면 전액
pnpm billing:refund <주문번호> --env <환경 파일> --used --end-pro    # 미리 보기: 이용한 날만큼 빼고 Pro 종료
pnpm billing:refund <주문번호> --env <환경 파일> --sync              # 포트원에서 이미 취소한 결제를 DB 에 반영
```

- 키는 `--env` 로 적은 파일에서만 읽는다. 라이브 키면 `--live` 도 적어야 한다. 처음 나오는 "대상" 줄로 어느 DB 와 키인지 확인한다. 운영 키 파일은 저장소 밖에 두고 끝나면 지운다.
- 결제한 지 7일이 지났으면 금액과 사유(`--amount`, `--reason`)를 직접 적어야 한다.
- 전액을 환불하면 Pro 도 끝난다.

## 배포

`railit-biz/Dayflow` 저장소에 railit 팀의 Vercel 프로젝트 두 개가 연결돼 있다.

| | 운영 | 개발 |
| --- | --- | --- |
| Vercel 프로젝트 | `dayflow` | `dayflow-dev` |
| 브랜치 | `main` | `develop` |
| 주소 | https://www.dayflow.cloud | https://dev.dayflow.cloud |
| Supabase | 운영 프로젝트 | 개발 프로젝트 (로컬 `.env` 도 여기) |
| 포트원 채널 | 실연동 | 테스트 (`PORTONE_TEST=1`) |
| `NEXT_PUBLIC_APP_ENV` | 비움 | `development` |

```mermaid
flowchart LR
  F["feature/이름/기능"] --> D["develop<br/>개발 서버"]
  D -- "확인 뒤" --> M["main<br/>운영"]
  H["hotfix/이름/기능"] --> M
  M -. "핫픽스 뒤 병합" .-> D
```

- 그 외 브랜치는 Preview 배포다. 푸시와 PR 마다 [verify.yml](./.github/workflows/verify.yml) 이 `pnpm verify` 와 브라우저 테스트를 돌린다.
- 스키마 변경은 개발 Supabase 에 먼저, 운영은 `main` 병합 **전에** 적용한다. 자동으로 적용되지 않는다. 순서는 [DB](./docs/wiki/database.md).
- 개발 서버도 `VERCEL_ENV` 가 `production` 이라 운영·개발 구분은 `NEXT_PUBLIC_APP_ENV` 로 한다.
- 환경을 처음부터 다시 만드는 절차는 [운영 · 개발 환경](./docs/dev-environment.md).

### 운영 전 Supabase 설정

코드에 없는 설정이라 Supabase 대시보드에서 직접 맞춘다. 개발 프로젝트의 값은 [운영 · 개발 환경](./docs/dev-environment.md#22-auth-url-설정)에 있다.

- **Auth → URL Configuration**: Site URL 은 `https://www.dayflow.cloud`, Redirect URLs 에 `https://www.dayflow.cloud/**`. 목록에 없는 주소로는 돌아오지 못하고 Site URL 로 떨어진다. 이때 붙어 온 인증 코드는 `proxy.ts` 가 `/auth/callback` 으로 넘긴다.
- **Auth → SMTP**: 기본 메일러는 시간당 몇 통만 보낸다. 가입 확인·비밀번호 재설정을 쓰려면 SMTP 를 연결한다.
- **Auth → Email Templates** (권장): 링크를 `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`(재설정), `…&type=signup`(가입 확인)으로 바꾸면 메일을 다른 브라우저에서 열어도 동작한다. 이 형식의 링크는 `/auth/confirm` 에서 "계속하기"를 눌러야 로그인된다.
- **비밀번호 최소 길이**: 앱은 8자다(`MIN_PASSWORD_LENGTH`). Supabase 설정도 8자로 맞춘다.
- **현재 비밀번호 확인**: 비밀번호를 바꿀 때 현재 비밀번호를 요구하는 설정(`security_update_password_require_current_password`)을 켠다. 꺼져 있으면 화면에서만 확인해, 훔친 세션으로 비밀번호를 바꿀 수 있다. 개발 프로젝트에서 켜고 비밀번호 변경과 메일 재설정이 모두 되는지 본 뒤 운영에서 켠다.
- **비밀번호 재설정 서명 키**: Vercel 에 `DAYFLOW_PASSWORD_RECOVERY_SECRET` 을 넣는다. 재설정 화면은 링크를 연 뒤 10분 동안만 쓸 수 있다.
- **Edge Function**: 탈퇴용 [delete-account](./supabase/functions/delete-account/README.md) 를 배포한다.
- **마이그레이션**: 결제를 열기 전에 모두 적용한다. `0013` 이 없으면 사용자가 자기 플랜을 직접 바꿀 수 있다.

## 폴더 구조

```
app/                  라우트 (랜딩 · (auth) · auth/callback · api · dashboard · tools · terms · privacy)
├ api/billing/        구독 상태 · 가입 · 결제 수단 변경 · 해지 · 결제 내역
├ api/cron/billing/   매일 청구 작업
└ api/webhooks/portone/  포트원 웹훅
proxy.ts              / 와 /dashboard/* 진입 가드
src/
├ screens/            라우트별 화면 (PC · mobile/)
├ components/         공용 컴포넌트 (ui/ · billing/ · 모달 · 셸)
├ data/               도메인 훅과 저장소
├ lib/                날짜 · 금액 · 인증 · 결제(billing/) · supabase 클라이언트
├ hooks/ store/       공용 훅 · Zustand
├ server/             TanStack Query 캐시 키
└ styles/             글로벌 CSS (토큰 · 랜딩)
scripts/              환불 스크립트 · DB 테스트 실행기
supabase/             migrations · bootstrap · checks · functions
tests/ e2e/           단위 · 서버 · DB · 브라우저 테스트
docs/                 위키와 설계 문서
```

데이터 흐름은 `DataSource (mock | supabase) → 저장소 → useXxx() → 화면` 이다. 구조 전체는 [아키텍처](./docs/wiki/architecture.md)에 있다.

## 화면을 추가할 때 재사용할 코드

| 작업 | 시작 위치 | 확인할 동작 |
| --- | --- | --- |
| 버튼·필드·빈 상태 | [components/ui](./src/components/ui) | 기존 크기와 변형을 먼저 확인한다. 아이콘만 있는 버튼에는 접근 가능한 이름을 준다. |
| 모달·검색 | [Modal](./src/components/Modal.tsx), [useDialog](./src/hooks/useDialog.ts) | Tab 이동과 Esc 닫기, 닫은 뒤 포커스 복귀를 확인한다. |
| PC·모바일 통합 검색 | [useRecordSearch](./src/hooks/useRecordSearch.ts), [recordSearch](./src/data/recordSearch.ts) | 검색어의 앞뒤 공백을 제거하고 소문자로 넘긴다. 더 보기 개수와 화면별 바로가기는 표시 컴포넌트에서 관리한다. |
| 내 보드 연속 편집 | [useQueuedPatch](./src/hooks/useQueuedPatch.ts) | 같은 항목에 대한 변경을 순서대로 저장한다. 항목이 바뀌면 ID를 기준으로 컴포넌트를 다시 마운트한다. |
| 모바일 화면 전환 | [useMobileNavigation](./src/screens/mobile/useMobileNavigation.ts), [MobileSheets](./src/screens/mobile/sheets/MobileSheets.tsx) | 직접 연 링크와 앱 안에서 이동한 뒤의 뒤로가기를 구분한다. 시트는 퇴장 애니메이션이 끝날 때까지 편집 대상을 유지한다. |
| 저장·삭제 버튼 | [useFormAction](./src/hooks/useFormAction.ts) | 요청 중 중복 제출을 막고 실패 시 입력과 오류를 남긴다. |
| 메모·스티커 자동저장 | [createSaveQueue](./src/lib/saveQueue.ts) | 레코드마다 큐를 하나씩 둔다. 실패 후 같은 필드의 최신 입력이 우선한다. 화면을 전환할 때는 `flush()`의 성공 여부를 확인한다. |
| 모바일 입력 하단 버튼 | [SheetFormActions](./src/screens/mobile/sheets/SheetFormActions.tsx) | 저장 중 버튼 상태와 취소 동작을 확인한다. |
| 구독 결제일 | [subscription-billing](./src/lib/subscription-billing.ts) | 월 결제일이 없는 달은 건너뛴다. 연 결제일이 없는 해에는 해당 월 말일을 쓴다. |
| 파일 내보내기 | [exportData](./src/lib/exportData.ts), [download](./src/lib/download.ts) | 월별 거래와 설정 화면의 CSV 열 순서는 다르다. 텍스트 처리와 다운로드는 공용 함수를 쓴다. |
| 기록 저장·삭제 | [repositoryActions](./src/data/repositoryActions.ts) | 서버 응답을 저장소에 반영한다. 같은 ID는 순서대로 처리하며, 실패하면 해당 행만 복원한다. |
| 전체 기록 조회 | [readAll](./src/data/source/read-all.ts) | 조회 시 `count: "exact"`를 요청하고 마지막 정렬 기준으로 `id`를 추가한다. 서버의 페이지 제한보다 기록이 많을 때도 합계와 내보내기가 일치해야 한다. |
| 레코드 ID | [RecordId](./src/types.ts) | 숫자 시드와 문자열 UUID를 모두 지원한다. ID를 숫자로 변환하거나 생성 순서로 간주하지 않는다. |
| 거래 입력 | [useTxnForm](./src/hooks/useTxnForm.ts), [TxnTypeSelector](./src/components/TxnTypeSelector.tsx) | PC와 모바일에서 거래 유형을 바꾼 뒤 금액과 카테고리를 확인한다. |
| 계산기 금액·이미지 도구 | [WonInput](./src/components/WonInput.tsx), [ImageTools](./src/screens/tools/ImageTools.tsx) | 계산기에는 원 단위 숫자를 넘긴다. 이미지 선택·드롭·붙여넣기는 같은 진입점을 사용한다. |

## 문서

| 문서 | 내용 |
| --- | --- |
| [서비스 한눈에](./docs/wiki/overview.md) | 그림으로 보는 서비스 전체 |
| [개발 위키](./docs/wiki/README.md) | 시작하기 · 아키텍처 · 기능 · DB · 환경 · 테스트 · 운영 대응 |
| [CLAUDE.md](./CLAUDE.md) | 작업 규칙 요약 |
| [운영 · 개발 환경](./docs/dev-environment.md) | 두 환경의 구성, 환경 변수, 처음부터 다시 만드는 절차 |
| [Supabase 구조](./docs/supabase-plan.md) · [도메인 매핑](./docs/schema-alignment.md) | DB 가 하는 일과 필드 대응표 |
| [수동 점검표](./docs/supabase-e2e-checklist.md) · [배포 전 점검](./supabase/checks/README.md) | 배포 전에 확인할 것 |
| [UI 스펙](./docs/redesign-2026-12.md) | 토큰 · 공용 컴포넌트 · 화면별 규칙 |
| [수익화](./docs/monetization-plan.md) | 가격 · 무료와 Pro 의 경계 · 남은 일 |

## Supabase 가용성 점검

[Supabase health](.github/workflows/supabase-health.yml)는 매주 월·목 오전 11시 17분(한국 시간)에 공개 키로 `categories`에 HEAD 요청을 보낸다. 행 본문을 받거나 데이터를 변경하지 않는다. [무료 플랜의 7일간 활동 기준](https://supabase.com/docs/guides/deployment/going-into-prod)에 따른 일시정지 위험을 줄이려는 점검이며, 중단 방지나 자동 복구를 보장하지 않는다.

1. GitHub 저장소의 Settings → Secrets and variables → Actions에 `NEXT_PUBLIC_SUPABASE_URL`(https://프로젝트참조.supabase.co)과 `NEXT_PUBLIC_SUPABASE_ANON_KEY`(anon 또는 publishable 키)를 등록한다. 관리자 키는 사용하지 않는다. Vercel 환경 변수는 자동 공유되지 않는다.
2. 기본 브랜치에 반영한 뒤 Actions → Supabase health → Run workflow로 확인한다. 401·403이면 키와 기존 읽기 권한을 확인한다. 점검을 위해 RLS나 테이블 권한을 완화하지 않는다.
3. [GitHub 예약 실행](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)은 지연될 수 있다. 공개 저장소는 60일간 활동이 없으면 예약이 비활성화될 수 있다.
