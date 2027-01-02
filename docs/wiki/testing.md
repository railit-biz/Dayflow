# 테스트

[← 위키 홈](README.md)

Dayflow 의 테스트 여섯 묶음(단위·서버·DB·데모 e2e·로그인과 결제 e2e·운영 빌드 스모크)이 어디 있고, 어떻게 돌리고, 새 테스트를 어떤 패턴으로 쓰는지 정리했다. 코드를 고친 뒤 무엇을 돌려야 할지 모를 때 읽는다.

## 한눈에

| 묶음 | 위치 | 러너 | 명령 | 서버 |
| --- | --- | --- | --- | --- |
| 단위 | `tests/*.test.ts` | `node:test` + `tsx` | `pnpm test` (앞 절반) | 없음 |
| 서버 | `tests/server/*.test.ts` | `node:test` + `tsx`, `--conditions react-server` | `pnpm test` (뒤 절반) | 없음. 라우트 핸들러를 직접 부른다 |
| DB | `tests/db/*.test.sql` | `psql`, 임시 Postgres | `pnpm test:db` | 임시 Postgres. 끝나면 지운다 |
| 데모 e2e | `e2e/*.spec.ts` | Playwright (`playwright/test`), Chromium | `pnpm test:e2e` | `next dev`, `127.0.0.1:3210`, 데모 모드 |
| 로그인·저장·결제 e2e | `e2e/live/*.spec.ts` | Playwright, Chromium (PC·모바일) | [아래](#4-로그인저장결제-e2e-e2elive) | 운영 빌드 `localhost:3212` + 가짜 Supabase·포트원 `127.0.0.1:3213` |
| 운영 빌드 스모크 | `tests/production/*.spec.ts` | Playwright, Chromium | `pnpm test:production` | `next start`, `localhost:3211`, 직전 빌드 |

- 실제 Supabase 계정·결제로 하는 검증은 자동화돼 있지 않다. [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md) 로 사람이 확인한다.
- `pnpm verify` 에는 `pnpm test` 가 들어 있지만 DB 테스트와 Playwright 세 묶음은 없다. Playwright 는 CI 가 따로 돌리고(아래 [CI](#ci)), **DB 테스트는 CI 에도 없어** 마이그레이션을 고치면 직접 돌린다.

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

`server-only` 를 쓰는 모듈: `src/lib/supabase/admin.ts`, `src/lib/payments/plan-sync.ts`, `src/lib/auth/recovery-session.ts`, 그리고 `src/lib/billing/` 의 `service.ts`·`server.ts`·`store.ts`·`gateway.ts`·`reconcile.ts`·`webhook.ts`·`card-change.ts`·`history-store.ts`·`portone.ts`·`portone-webhook.ts`(`setup.ts` 도 `portone.ts` 를 불러와 같다). (같은 폴더의 `cycle.ts`·`messages.ts`·`history.ts`·`refund.ts`·`client.ts` 는 아니다.)

```mermaid
flowchart TD
  A{{"무엇을 확인하나?"}}
  A -- "화면을 눌러 보는 흐름" --> L{{"로그인·새로고침 뒤 저장<br/>·결제가 필요한가?"}}
  L -- "아니오" --> E["e2e/"]
  L -- "예" --> EL["e2e/live/"]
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
node --conditions react-server --import tsx --test tests/server/billing.test.ts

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
| 결제 흐름 | `tests/server/billing-refund.test.ts`, `tests/server/billing-overlap.test.ts` | `tests/server/billing-fake.ts` 의 `setup()` 이 메모리 저장소와 가짜 결제사로 `createBillingService()` 를 만든다. 시각도 주입해 며칠 뒤의 청구를 바로 확인한다 |
| 포트원 웹훅 | `tests/server/portone-webhook.test.ts` | `createPortoneWebhookHandler({ secret, reconcile, now })` 에 가짜 함수를 넣고, 직접 만든 서명으로 요청을 보낸다 |
| 포트원 | `tests/server/portone.test.ts`, `tests/server/portone-webhook.test.ts` | `createPortoneClient({ …, fetch })` 에 가짜 `fetch` 를 넣는다. 웹훅은 직접 만든 서명으로 요청을 보낸다 |
| Supabase 를 부르는 서버 함수 | `tests/server/plan-sync.test.ts` | `t.mock.method(globalThis, "fetch", …)` 로 PostgREST 응답을 흉내 낸다 |
| 상태가 여럿인 컴포넌트 | `tests/txns-tabs.test.ts`, `tests/subs-screen.test.ts` | [아래](#상태별-렌더-테스트). `render()` 로 그려 역할과 이름을 확인한다 |
| CSS·디자인 토큰 | `tests/ui-styles.test.ts`, `tests/ui-contrast.test.ts` | 파일을 읽어 `postcss`·`typescript` 로 정적 검사한다 |

지킬 것

- 가짜 주소는 `.invalid` 도메인을 쓴다. 실제 키·프로젝트 주소를 넣지 않는다.
- 전역(`process.env`, `fetch`, `TZ`)을 바꾸면 되돌린다. `t.mock` 은 테스트가 끝나면 자동으로 복원된다.
- 새 파일은 `tests/` 또는 `tests/server/` 바로 아래에 둔다. 스크립트의 글롭이 하위 폴더를 보지 않는다.

### 상태별 렌더 테스트

`tests/support/render.ts` 의 `render()` 는 컴포넌트를 `react-dom/server` 로 그린 뒤 역할과 이름으로 찾게 해 준다. 빈 목록·불러오는 중·실패·Pro 잠김·초과처럼 상태마다 다른 화면을 저장소와 브라우저 없이 확인한다. props 만 받는 컴포넌트에 쓴다([나누는 방법](frontend.md#화면을-나누는-방법)).

```ts
import { render } from "./support/render"; // 컴포넌트보다 먼저. CSS 와 server-only 를 빈 모듈로 바꾼다
import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { Notice } from "@/components/ui";

test("알림은 준 역할로 읽힌다", () => {
  const view = render(createElement(Notice, { role: "status", children: "저장했어요" }));
  assert.equal(view.get("status").text, "저장했어요");
  assert.equal(view.all("button").length, 0);
});
```

| 메서드 | 하는 일 |
| --- | --- |
| `get(role, name?)` | 하나만 있어야 한다. 없거나 여럿이면 실패한다 |
| `all(role, name?)` | 화면 순서대로 모두. `aria-hidden`·`hidden`·`inert` 는 뺀다 |
| `field(label)` | 라벨로 입력칸을 찾는다(비밀번호 포함) |
| `description(item)` | `aria-describedby` 로 이은 도움말·오류 |
| `text`, `html` | 전체 글자, 원래 HTML |

- 이름은 문자열이면 정확히, 정규식이면 일부만 맞아도 된다. 클래스 이름과 `data-testid` 로 찾지 않는다.
- `tests/*.test.ts` 만 실행되므로 JSX 대신 `createElement` 를 쓴다.
- effect 와 클릭은 실행되지 않는다. 누르는 흐름은 e2e 로 확인한다.
- 역할 계산은 자주 쓰는 태그만 지원한다. 브라우저의 접근성 트리와 완전히 같지는 않다(`tests/render-support.test.ts`).

### 테스트용 가짜 구현

| 가짜 | 위치 | 쓰임 |
| --- | --- | --- |
| `createMockSource({ seed })` | `src/data/source/mock.ts` | 메모리 `DataSource`. `seed: true` 면 데모 시드로 채운다. 데모 모드와 키 없는 `pnpm dev` 도 이것을 쓴다 |
| `createStore()` | `src/data/store.ts` | 불변 스냅샷 store. `tests/repository-store.test.ts` |
| `createMockAuthSession(() => storage)` | `src/lib/auth/mock-session.ts` | localStorage 대신 저장소를 돌려주는 함수를 주입해 모의 로그인 |
| `createDataSourceController(factory, startupTimeoutMs)` | `src/data/source/index.ts` | live 소스 팩토리와 초기화 제한 시간(기본 30초)을 주입 |
| `tests/server/billing-fake.ts` | `tests/server/` | 결제 저장소·결제사·시각을 흉내 낸다 |
| `SEED_TODAY`, `seedDay()` | `src/data/seed-clock.ts` | 시드 날짜는 모듈을 불러온 날 기준이라 실행일마다 바뀐다. 단위 테스트는 기준일을 인자로 받는 함수로 단언한다(예: `getRelativeDateLabel(value, today)`) |

### 결제 테스트

| 파일 | 확인하는 것 |
| --- | --- |
| `tests/billing-cycle.test.ts` | 상태 전이, 결제일(말일·윤년) 계산 |
| `tests/billing-messages.test.ts`, `tests/billing-status.test.ts` | 화면 문구와 상태별 버튼 |
| `tests/billing-refund-quote.test.ts` | 환불 금액 계산 |
| `tests/server/billing.test.ts` | 가입·체험·청구·해지·재가입의 기본 흐름 |
| `tests/server/billing-scenarios.test.ts` | 카드 거절, 시간 초과, 중복 청구, 만료, 청구 작업 인증 |
| `tests/server/billing-overlap.test.ts` | 겹친 실행이 기록과 구독을 어긋나게 하지 않는지 |
| `tests/server/billing-cancel-reserve.test.ts` | 결과를 모르는 동안의 해지 예약 |
| `tests/server/billing-plan-off.test.ts` | 플랜을 내리다 끊긴 뒤 이어서 내리기 |
| `tests/server/billing-grace.test.ts` | 유예가 지난 뒤 Pro 종료, 멈췄다 다시 돈 청구 작업 |
| `tests/server/billing-registration.test.ts` | 가입 주소의 `ticket`. 해지한 뒤 다시 열어도 되살아나지 않는지 |
| `tests/server/billing-refund-sweep.test.ts` | 놓친 환불 마무리, 청구 직전 환불 확인 |
| `tests/server/billing-card.test.ts` | 결제 수단 변경 |
| `tests/server/billing-refund.test.ts`, `tests/server/billing-refund-command.test.ts` | 취소 반영, 운영자 환불 명령 |
| `tests/server/billing-history.test.ts`, `tests/server/billing-prepare.test.ts` | 결제 내역 API, 결제 준비 요청 검사 |
| `tests/server/portone.test.ts` | 포트원 청구·조회·취소의 응답 분류, 빌링키 확인, 결과를 모를 때, 키가 모자랄 때, 예전 토스 구독을 청구하지 않는지 |
| `tests/server/portone-webhook.test.ts` | 포트원 웹훅 서명·발송 시각·응답 |
| `tests/portone-window.test.ts`, `tests/server/portone-return.test.ts` | 카카오페이 등록창과 돌아온 주소 처리 |
| `tests/server/plan-sync.test.ts`, `tests/checkout-return.test.ts` | 늦은 플랜 변경 무시, 결제 뒤 플랜 다시 읽기 |

실제 포트원·Supabase 에는 붙지 않는다. `e2e/live/` 도 가짜 포트원을 쓰므로, 테스트 채널로 직접 확인해야 한다([배포 순서](billing.md#배포-순서) 7번).

## 2. DB 테스트: `pnpm test:db`

```sh
pnpm test:db            # 모두
pnpm test:db ledger     # 이름에 ledger 가 들어간 것만
```

```mermaid
flowchart LR
  A["임시 Postgres 시작"] --> B["supabase-stub.sql<br/>역할·auth 흉내"] --> C["0000_base.sql"] --> D["마이그레이션 전부<br/>번호 순서대로"] --> E["테스트마다<br/>새 DB 로 복제해 실행"] --> F["모두 삭제"]
```

- 원격 DB 에 연결하지 않는다. Postgres 15 이상의 **서버**(`initdb`·`postgres`)와 `psql` 이 필요하다. macOS 의 `libpq` 만으로는 돌지 않는다.
- 새 마이그레이션이 처음부터 순서대로 적용되는지도 여기서 확인된다.

| 파일 | 확인하는 것 |
| --- | --- |
| `tests/db/ledger-rules.test.sql` | `0021`: 무료 한도를 넘은 반복 거래의 멈춤과 재개, 말일 보정, 중복 방지 |
| `tests/db/billing-refunds.test.sql` | `0020`: 환불 기록의 권한·제약·중복 반영 |
| `tests/db/billing-plan-off.test.sql` | `0022`: 더 늦은 플랜 변경을 덮지 않는지 |
| `tests/db/billing-cancel-request.test.sql` | `0023`: 예약을 빠뜨린 결과 반영을 제약이 막는지 |
| `tests/db/google-calendar.test.sql` | `0026`: 갱신 토큰을 서버만 읽고 쓰는지, 탈퇴하면 지워지는지 |
| `tests/db/profiles-no-delete.test.sql` | `0027`: 사용자가 자기 `profiles` 행을 지우지 못하는지, 이름 변경과 탈퇴는 되는지 |
| `tests/db/note-shares.test.sql` | `0025`: 공유한 메모만 주소로 읽히는지, 남의 메모를 공유하지 못하는지, 끄거나 지우면 닫히는지 |
| `tests/db/text-size-limits.test.sql` | `0024`: 한도까지는 저장되고 넘으면 막히는지, 사용자가 쓰는 글자 열에 빠진 제한이 없는지 |

새 파일은 `tests/db/<이름>.test.sql` 로 둔다. `do $$ … assert … $$` 로 단언하고, 실패하면 `psql` 이 멈춘다.

## 3. 브라우저 e2e: `pnpm test:e2e`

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

- 서버 환경이 `pnpm dev:demo` 와 같아서 `mock` 모드, 데모 시드로 돈다. 로그인·새로고침 뒤 저장·결제는 `e2e/live/` 가 다룬다(이 설정은 `live/**` 를 건너뛴다).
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

## 4. 로그인·저장·결제 e2e: `e2e/live/`

```sh
pnpm exec playwright test --config e2e/live/playwright.config.ts
```

데모 저장소로는 볼 수 없는 흐름을 운영 빌드로 확인한다. Supabase 와 포트원 자리에 메모리 가짜 서버를 세워서 비밀 값이 필요 없고 바깥으로 요청하지 않는다.

```mermaid
flowchart LR
  B["Chromium<br/>PC · 390px"] --> A["운영 빌드<br/>localhost:3212"]
  B --> F["가짜 서버 :3213<br/>Auth · DB · 포트원"]
  A --> F
  A -. "그 밖의 바깥 요청" .-> X["테스트 실패"]
```

| 파일 | 확인하는 것 |
| --- | --- |
| `e2e/live/auth.spec.ts` | 틀린 비밀번호 안내, 새로고침 뒤 로그인 유지, 로그아웃(요청 실패 포함), 메일 링크 확인 화면 |
| `e2e/live/widgets.pc.spec.ts` | Pro 계정의 홈 위젯 편집: 끌기·화살표·숨기기·좌우 바꾸기가 홈과 새로고침 뒤에 반영되는지 |
| `e2e/live/records.pc.spec.ts`, `e2e/live/records.mobile.spec.ts` | 거래·일정·메모·구독의 추가·수정·삭제가 새로고침 뒤에도 남는지 |
| `e2e/live/share.spec.ts` | 메모 공유를 켜고 끄기, 로그인하지 않은 사람의 읽기 전용 화면, 본문의 스크립트를 버리는지 |
| `e2e/live/google-calendar.spec.ts` | 가짜 구글로 연결·취소·일부 허용, 일정 표시, 장애, 권한 해제 뒤 다시 연결, 끊기 |
| `e2e/live/billing.spec.ts` | 가짜 카카오페이 결제창으로 등록 취소, 체험 시작, 결제 수단 변경, 첫 결제 내역, 해지 |

- 가짜 서버는 `e2e/live/support/` 에 있다. 앱이 새 표·열·API 를 쓰면 "흉내 내지 않은 요청"으로 실패하므로 여기도 고친다.
- 내 행만 보이는 것까지만 흉내 낸다. 실제 RLS 정책과 한도 트리거는 돌지 않는다. `pnpm test:db` 와 수동 점검표가 맡는다.
- `.next` 를 가짜 주소로 다시 빌드한다. 돌린 뒤의 빌드를 배포나 `pnpm start` 에 쓰지 않는다.

## 5. 운영 빌드 스모크: `pnpm test:production`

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

`.github/workflows/verify.yml` 은 모든 브랜치의 `push`, `pull_request`, 수동 실행(`workflow_dispatch`)에서 돈다. 세 작업은 서로 독립이다. 같은 브랜치에 새로 푸시하면 이전 실행을 취소한다.

```mermaid
flowchart LR
  PR["푸시 · PR<br/>수동 실행"] --> V["verify 작업"]
  PR --> B["browser 작업"]
  PR --> L["live 작업"]
  V --> V1["typecheck → lint<br/>→ test → build"] --> V2["test:production"]
  B --> B1["test:e2e"] --> B2["스크린샷·실패 자료 업로드"]
  L --> L1["e2e/live 를<br/>세 번 반복"] --> L2["실패 자료 업로드"]
```

| 작업 | 단계 | 환경 |
| --- | --- | --- |
| `verify` | `pnpm install --frozen-lockfile` → `pnpm verify` → Chromium 설치 → `pnpm test:production` | Node 22. `NEXT_PUBLIC_SUPABASE_URL=https://dayflow.invalid`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=public-ci-placeholder` |
| `browser` | 설치 → Chromium 설치 → `pnpm test:e2e` (`DAYFLOW_CAPTURE_UI=1`) | 아티팩트 `dashboard-previews`(라이트·다크 스크린샷, 항상), `playwright-failures`(`test-results/`, 실패 시). 보관 7일 |
| `live` | 설치 → Chromium 설치 → `e2e/live` 설정으로 Playwright (`--repeat-each=3`) | 비밀 값 없음. 아티팩트 `live-failures`(실패 시). 보관 7일 |

- `pnpm-lock.yaml` 이 `package.json` 과 맞지 않으면 `--frozen-lockfile` 에서 실패한다. 의존성을 바꾸면 lock 파일도 함께 커밋한다.
- `.github/workflows/supabase-health.yml` 은 테스트가 아니라 예약 실행되는 가용성 점검이다. [운영 대응](runbook.md)을 본다.

## 무엇을 고치면 무엇을 돌리나

| 고친 곳 | 돌릴 것 |
| --- | --- |
| `src/lib/*`, `src/data/*` 의 로직 | `pnpm test` |
| `src/lib/billing/*`, `src/lib/payments/*`, `app/api/*` | `pnpm test` ([결제 테스트](#결제-테스트)) + `e2e/live/billing.spec.ts` |
| 저장·수정·삭제 흐름, 로그인 화면 | `e2e/live/` |
| `src/screens/mobile/overlayHistory.ts`, 시트·뒤로가기 | `tests/mobile-overlay-history.test.ts`, `e2e/mobile-flows.spec.ts` |
| `src/lib/event-parse.ts` | `tests/event-parse.test.ts`, `tests/events.test.ts`, `tests/quick-event.test.ts` |
| `src/lib/budget-status.ts`, `src/lib/day-label.ts` | `tests/budget-status.test.ts`, `tests/home-budget.test.ts`, `tests/day-label.test.ts` |
| `src/components/ui/*`, 셸 | `tests/ui-components.test.ts`, `tests/shell.test.ts` |
| `next.config.ts` 의 보안 헤더 | `tests/next-config.test.ts` |
| `supabase/functions/delete-account/*` | `tests/delete-account-auth.test.ts` (판정 함수만). 함수 자체는 배포한 뒤 테스트 계정으로 확인 |
| `src/lib/sentry-privacy.ts`, `src/lib/report-data-load.ts` | `tests/sentry-privacy.test.ts`, `tests/data-load-report.test.ts` |
| `supabase/migrations/*` | `pnpm test:db` |
| `proxy.ts`, `src/lib/auth/*`, `app/auth/callback/route.ts`, 랜딩 | `tests/auth-flow.test.ts`, `tests/recovery-sdk.test.ts`, `tests/password-policy.test.ts` + `pnpm test:production` |
| 화면·문구·`*.module.css` | `pnpm test` (`ui-styles`·`ui-contrast` 포함) + 관련 `e2e/*.spec.ts` |
| 스키마·`src/data/source/db.types.ts`·`src/data/source/mappers/*` | `pnpm test` + [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md) 해당 항목 |
| 커밋 직전 | `pnpm verify` |

## 관련 문서

- [시작하기](getting-started.md) — 설치, 명령 모음, 커밋 전 게이트
- [아키텍처](architecture.md) — 데이터 소스·저장소 구조
- [결제](billing.md) — 테스트가 지키는 결제 규칙
- [기능별 가이드](features.md), [프론트 규칙](frontend.md), [DB](database.md)
- [운영 대응](runbook.md)
- [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md) — 실환경 수동 검증
- [supabase/checks/README.md](../../supabase/checks/README.md) — 배포 전 DB 구조 확인
